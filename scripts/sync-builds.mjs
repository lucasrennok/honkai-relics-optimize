#!/usr/bin/env node
// Gera shared/builds.json a partir das configs de personagens do Fribbels HSR Optimizer
// (https://github.com/fribbels/hsr-optimizer, licença MIT), atualizado a cada versão do jogo.
//
// Uso:
//   node scripts/sync-builds.mjs --local <pasta-do-hsr-optimizer> [--out shared/builds.json]
//   node scripts/sync-builds.mjs --remote [--out shared/builds.json]   (usa a API do GitHub)
//
// Sem dependências: só Node 18+.

import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'fribbels/hsr-optimizer';
const BRANCH = 'main';
const CHAR_DIR = 'src/lib/conditionals/character';
const SPREAD_FILE = 'src/lib/scoring/scoringConstants.ts';
const RES = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/en';

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const OUT = resolve(ROOT, arg('--out') ?? 'shared/builds.json');
const LOCAL = arg('--local');

// ---------- leitura dos arquivos (local ou remoto) ----------

async function listLocal(dir) {
  const out = [];
  for (const sub of await readdir(join(dir, CHAR_DIR), { withFileTypes: true })) {
    if (!sub.isDirectory()) continue;
    for (const f of await readdir(join(dir, CHAR_DIR, sub.name))) {
      if (f.endsWith('.ts') && !f.endsWith('.test.ts')) out.push(`${CHAR_DIR}/${sub.name}/${f}`);
    }
  }
  let commit = null;
  try {
    const [sha, date] = execFileSync('git', ['-C', dir, 'log', '-1', '--format=%H%n%cI'], { encoding: 'utf8' }).trim().split('\n');
    commit = { sha, date };
  } catch {
    /* pasta sem git: segue sem data do commit */
  }
  return { files: out, read: (p) => readFile(join(dir, p), 'utf8'), commit };
}

async function gh(path) {
  const headers = { 'User-Agent': 'honkairelics-sync', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { headers });
  if (!r.ok) throw new Error(`GitHub API ${r.status} em ${path}`);
  return r.json();
}

async function listRemote() {
  const commit = await gh(`commits/${BRANCH}`);
  // desce na árvore até a pasta dos personagens (evita árvore recursiva gigante)
  let sha = commit.commit.tree.sha;
  for (const part of CHAR_DIR.split('/')) {
    const tree = await gh(`git/trees/${sha}`);
    const next = tree.tree.find((t) => t.path === part && t.type === 'tree');
    if (!next) throw new Error(`Pasta ${part} não encontrada no ${REPO}`);
    sha = next.sha;
  }
  const tree = await gh(`git/trees/${sha}?recursive=1`);
  const files = tree.tree
    .filter((t) => t.type === 'blob' && t.path.endsWith('.ts') && !t.path.endsWith('.test.ts'))
    .map((t) => `${CHAR_DIR}/${t.path}`);
  const read = async (p) => {
    const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit.sha}/${p}`);
    if (!r.ok) throw new Error(`raw ${r.status} em ${p}`);
    return r.text();
  };
  return { files, read, commit: { sha: commit.sha, date: commit.commit.committer.date } };
}

// ---------- parser ----------

/** Conteúdo entre o delimitador de abertura em `start` e o fechamento correspondente. */
function balanced(src, start) {
  const open = src[start];
  const close = { '[': ']', '{': '}', '(': ')' }[open];
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === open) depth++;
    else if (src[i] === close && --depth === 0) return src.slice(start + 1, i);
  }
  return '';
}

/** Bloco de uma chave, ex.: block(text, 'relicSets') → conteúdo de `relicSets: [ ... ]` */
function block(text, key) {
  const m = new RegExp(`\\b${key}:\\s*([\\[{])`).exec(text);
  return m ? balanced(text, m.index + m[0].length - 1) : null;
}

function fnBody(src, name) {
  const m = new RegExp(`const ${name} = \\(\\)[^=]*=>\\s*\\(`).exec(src);
  return m ? balanced(src, m.index + m[0].length - 1) : null;
}

const STAT = {
  ATK_P: 'AttackAddedRatio', ATK: 'AttackDelta', HP_P: 'HPAddedRatio', HP: 'HPDelta',
  DEF_P: 'DefenceAddedRatio', DEF: 'DefenceDelta', SPD: 'SpeedDelta', CR: 'CriticalChanceBase',
  CD: 'CriticalDamageBase', EHR: 'StatusProbabilityBase', RES: 'StatusResistanceBase',
  BE: 'BreakDamageAddedRatioBase', ERR: 'SPRatioBase', OHB: 'HealRatioBase',
  Physical_DMG: 'PhysicalAddedRatio', Fire_DMG: 'FireAddedRatio', Ice_DMG: 'IceAddedRatio',
  Lightning_DMG: 'ThunderAddedRatio', Wind_DMG: 'WindAddedRatio', Quantum_DMG: 'QuantumAddedRatio',
  Imaginary_DMG: 'ImaginaryAddedRatio',
};
const PART = { Body: 'body', Feet: 'feet', PlanarSphere: 'sphere', LinkRope: 'rope' };
const stats = (s) => [...(s ?? '').matchAll(/Stats\.(\w+)/g)].map((m) => STAT[m[1]]).filter(Boolean);

function parseParts(text) {
  if (!text) return {};
  const out = {};
  for (const m of text.matchAll(/\[Parts\.(\w+)\]:\s*\[/g)) {
    const slot = PART[m[1]];
    if (slot) out[slot] = [...new Set(stats(balanced(text, m.index + m[0].length - 1)))];
  }
  return out;
}

function parseWeights(text) {
  const out = {};
  for (const m of (text ?? '').matchAll(/\[Stats\.(\w+)\]:\s*([\d.]+)/g)) {
    if (STAT[m[1]]) out[STAT[m[1]]] = Number(m[2]);
  }
  return out;
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Listas genéricas do Fribbels (SPREAD_*), usadas quando o personagem não tem sets próprios (suportes). */
function parseSpreads(src) {
  const raw = {};
  for (const m of src.matchAll(/export const (SPREAD_\w+) = \[/g)) raw[m[1]] = balanced(src, m.index + m[0].length - 1);
  const resolveList = (name, seen = new Set()) => {
    if (seen.has(name) || !raw[name]) return [];
    seen.add(name);
    const body = raw[name];
    const out = [];
    const re = /\.\.\.(SPREAD_\w+)|\[\s*Sets\.(\w+),\s*Sets\.(\w+)\s*\]|Sets\.(\w+)/g;
    for (const m of body.matchAll(re)) {
      if (m[1]) out.push(...resolveList(m[1], seen));
      else if (m[2]) out.push([m[2], m[3]]);
      else out.push(m[4]);
    }
    return out;
  };
  return Object.fromEntries(Object.keys(raw).map((k) => [k, resolveList(k)]));
}

function parseCharacter(src) {
  const exp = /export const (\w+): CharacterConfig = \{\s*id: '(\w+)'/.exec(src);
  if (!exp) return null;
  const scoring = fnBody(src, 'scoring');
  // DPS usam `simulation`; suportes e sustains usam `supportSimulation`, `healSimulation` ou `shieldSimulation`
  const simName = /const (\w*[sS]imulation) = \(\)/.exec(src)?.[1];
  const sim = (simName && fnBody(src, simName)) ?? (scoring && block(scoring, 'simulation'));
  const relicSets = block(sim ?? '', 'relicSets');
  const ornamentSets = block(sim ?? '', 'ornamentSets');
  const teammates = block(sim ?? '', 'teammates');
  const lc = /defaultLightCone:\s*(\w+)\.id/.exec(src);
  return {
    exportName: exp[1],
    rawId: exp[2],
    id: exp[2].replace(/b\d+$/, ''),
    variant: /b\d+$/.test(exp[2]),
    // [Sets.A, Sets.A] = 4 peças; [Sets.A, Sets.B] = 2+2. Listas genéricas (...SPREAD_*) são ignoradas.
    relics: [...(relicSets ?? '').matchAll(/\[\s*Sets\.(\w+),\s*Sets\.(\w+)\s*\]/g)].map((m) => [m[1], m[2]]),
    ornaments: [...(ornamentSets ?? '').matchAll(/(?<!\.\.\.)Sets\.(\w+)/g)].map((m) => m[1]),
    relicSpreads: [...(relicSets ?? '').matchAll(/\.\.\.(SPREAD_\w+)/g)].map((m) => m[1]),
    ornamentSpreads: [...(ornamentSets ?? '').matchAll(/\.\.\.(SPREAD_\w+)/g)].map((m) => m[1]),
    main: parseParts(block(scoring ?? '', 'parts')),
    simMain: parseParts(block(sim ?? '', 'parts')),
    weights: parseWeights(block(scoring ?? '', 'stats')),
    priority: [...new Set(stats(block(sim ?? '', 'substats')))],
    teammates: [...(teammates ?? '').matchAll(/characterId:\s*(\w+)\.id/g)].map((m) => m[1]),
    lightCone: lc?.[1],
  };
}

// ---------- main ----------

async function main() {
  const src = LOCAL ? await listLocal(resolve(LOCAL)) : await listRemote();
  console.log(`Lendo ${src.files.length} arquivos de personagens…`);

  const [setsRes, lcRes] = await Promise.all([
    fetch(`${RES}/relic_sets.json`).then((r) => r.json()),
    fetch(`${RES}/light_cones.json`).then((r) => r.json()),
  ]);
  const setByKey = new Map(Object.values(setsRes).map((s) => [norm(s.name), s.id]));
  const lcByKey = new Map(Object.values(lcRes).map((l) => [norm(l.name), l.id]));

  const parsed = [];
  for (const f of src.files) {
    const p = parseCharacter(await src.read(f));
    if (p) parsed.push(p);
  }
  const idByExport = new Map(parsed.map((p) => [p.exportName, p.id]));
  let spreads = {};
  try {
    spreads = parseSpreads(await src.read(SPREAD_FILE));
  } catch (e) {
    console.warn(`Aviso: não consegui ler ${SPREAD_FILE} (${e.message})`);
  }

  // prefere a variante mais nova (ex.: 1212b1 é o Jingliu pós-rework)
  const byId = new Map();
  for (const p of parsed) {
    const cur = byId.get(p.id);
    if (!cur || (p.variant && !cur.variant)) byId.set(p.id, p);
  }

  const missing = new Set();
  const setId = (key) => {
    const id = setByKey.get(norm(key));
    if (!id) missing.add(key);
    return id;
  };

  const characters = {};
  for (const [id, p] of [...byId].sort(([a], [b]) => Number(a) - Number(b))) {
    // sem sets próprios (comum em suportes): usa as listas genéricas indicadas pelo Fribbels
    const relicPairs = p.relics.length ? p.relics : p.relicSpreads.flatMap((n) => spreads[n] ?? []).filter(Array.isArray);
    const ornKeys = p.ornaments.length ? p.ornaments : p.ornamentSpreads.flatMap((n) => spreads[n] ?? []).filter((x) => typeof x === 'string');
    const relics = relicPairs
      .map(([a, b]) => (a === b ? [setId(a)] : [setId(a), setId(b)]))
      .filter((o, i, all) => o.every(Boolean) && all.findIndex((x) => x.join() === o.join()) === i);
    const ornaments = [...new Set(ornKeys.map(setId).filter(Boolean))];
    // atributo principal: o do scoring; se a peça estiver vazia, completa com o da simulação
    const main = {};
    for (const slot of ['body', 'feet', 'sphere', 'rope']) {
      const list = p.main[slot]?.length ? p.main[slot] : p.simMain[slot] ?? [];
      if (list.length) main[slot] = list;
    }
    if (!Object.keys(p.weights).length && !relics.length) continue;
    characters[id] = {
      relics,
      ornaments,
      main,
      subs: p.weights,
      priority: p.priority,
      lightCone: p.lightCone ? lcByKey.get(norm(p.lightCone)) ?? null : null,
      teammates: [...new Set(p.teammates.map((t) => idByExport.get(t)).filter((t) => t && t !== id))],
    };
  }

  const out = {
    generatedAt: new Date().toISOString(),
    source: { name: 'Fribbels HSR Optimizer', url: `https://github.com/${REPO}`, license: 'MIT', commit: src.commit },
    characters,
  };
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(out, null, 1) + '\n');
  const withSets = Object.values(characters).filter((c) => c.relics.length).length;
  console.log(`OK: ${Object.keys(characters).length} personagens (${withSets} com sets) → ${OUT}`);
  if (missing.size) console.warn(`Aviso: sets sem correspondência no StarRailRes: ${[...missing].join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
