#!/usr/bin/env node
// Gera shared/mocstats.json a partir das estatísticas de uso do endgame do MocStats
// (https://github.com/LvlUrArti/MocStats, licença MIT; dados em
//  https://huggingface.co/datasets/LvlUrArti/MocDataProcessed). Crédito: LvlUrArti.
//
// Mostra o que jogadores que limparam Memória do Caos, Ficção Pura e Sombra Apocalíptica
// realmente usam: sets de relíquias, ornamentos, cones de luz, atributos principais e a
// média dos atributos finais.
//
// Uso:
//   node scripts/sync-mocstats.mjs                    (baixa a fase mais recente do Hugging Face)
//   node scripts/sync-mocstats.mjs --input builds.json --version 4.6.4
//   [--out shared/mocstats.json]
//
// Sem dependências: só Node 18+.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HF = 'https://huggingface.co';
const DATASET = 'LvlUrArti/MocDataProcessed';
const RES = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/en';

const MIN_PLAYERS = 30; // abaixo disso a amostra é pequena demais para confiar
const MIN_USAGE = 5; // % mínima para uma opção de set/ornamento/cone aparecer
const MIN_MAIN_USAGE = 10; // % mínima para um atributo principal aparecer
const MIN_CHARS = 20; // menos que isso indica dados quebrados: mantém o arquivo anterior

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const OUT = resolve(ROOT, arg('--out') ?? 'shared/mocstats.json');

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// slugs do MocStats que não batem direto com o nome em inglês do StarRailRes
const SLUG_OVERRIDES = {
  'march-7th': '1001',
  'march-7th-swordmaster': '1224',
  'tingyun-fugue': '1225',
  'march-7th-evernight': '1413',
  'blade-mortenax': '1507',
};

const PATH_EN = {
  Warrior: 'Destruction', Rogue: 'Hunt', Mage: 'Erudition', Shaman: 'Harmony', Warlock: 'Nihility',
  Knight: 'Preservation', Priest: 'Abundance', Memory: 'Remembrance', Elation: 'Elation',
};

const ELEMENT_DMG = {
  Physical: 'PhysicalAddedRatio', Fire: 'FireAddedRatio', Ice: 'IceAddedRatio', Lightning: 'ThunderAddedRatio',
  Wind: 'WindAddedRatio', Quantum: 'QuantumAddedRatio', Imaginary: 'ImaginaryAddedRatio',
};

/** Nome de atributo principal do MocStats → chave do site (HP/ATK/DEF no principal são sempre %) */
function mainKey(name) {
  const fixed = {
    HP: 'HPAddedRatio', ATK: 'AttackAddedRatio', DEF: 'DefenceAddedRatio', SPD: 'SpeedDelta',
    'CRIT Rate': 'CriticalChanceBase', 'CRIT DMG': 'CriticalDamageBase', 'Effect Hit Rate': 'StatusProbabilityBase',
    'Outgoing Healing Boost': 'HealRatioBase', 'Energy Regeneration Rate': 'SPRatioBase', 'Break Effect': 'BreakDamageAddedRatioBase',
  };
  if (fixed[name]) return fixed[name];
  const el = /^(\w+) DMG Boost$/.exec(name);
  return el ? ELEMENT_DMG[el[1]] ?? null : null;
}

const round1 = (n) => Math.round(Number(n) * 10) / 10;

/** Converte a lista do builds.json (MocStats) no formato do site. Função pura: sem rede e sem disco. */
export function convertMoc(entries, chars, sets, lcs) {
  const charByName = new Map();
  for (const c of Object.values(chars)) {
    if (c.id.startsWith('80') && Number(c.id) % 2 === 0) continue; // um Desbravador por caminho
    const name = String(c.name).includes('{NICKNAME}') ? `Trailblazer ${PATH_EN[c.path] ?? c.path}` : c.name;
    if (!charByName.has(norm(name))) charByName.set(norm(name), c.id);
  }
  const charId = (slug) => {
    if (SLUG_OVERRIDES[slug]) return SLUG_OVERRIDES[slug];
    const k = norm(slug);
    if (charByName.has(k)) return charByName.get(k);
    // "imbibitor-lunae" → "Dan Heng • Imbibitor Lunae", "topaz" → "Topaz & Numby"…
    const hits = [...charByName].filter(([n]) => n.includes(k) || k.includes(n));
    return hits.length === 1 ? hits[0][1] : null;
  };
  const setByName = new Map(Object.values(sets).map((s) => [norm(s.name), s.id]));
  const lcByName = new Map(Object.values(lcs).map((l) => [norm(l.name), l.id]));
  const missing = new Set();
  const setId = (name) => {
    const id = setByName.get(norm(name));
    if (!id) missing.add(name);
    return id;
  };

  const characters = {};
  const skipped = [];
  const unmatched = [];
  for (const e of entries) {
    if (e.special_role && e.special_role !== 'ALL') continue; // variantes DPS/S-DPS: usa a linha geral
    const id = charId(e.char);
    if (!id) {
      unmatched.push(e.char);
      continue;
    }
    const players = Math.max(
      Number(e.sample_size_players_moc) || 0,
      Number(e.sample_size_players_pf) || 0,
      Number(e.sample_size_players_as) || 0,
      Number(e.sample_size_players_aa) || 0,
    );
    if (players < MIN_PLAYERS) {
      skipped.push(`${e.char} (${players})`);
      continue;
    }

    const relics = [];
    for (let i = 1; i <= 10; i++) {
      const usage = Number(e[`artifacts_${i}_app`]) || 0;
      if (!e[`artifacts_${i}`] || usage < MIN_USAGE) continue;
      const parts = [e[`artifacts_${i}_1`], e[`artifacts_${i}_2`]].filter((p) => p && p !== 'Flex');
      if (!parts.length || [e[`artifacts_${i}_1`], e[`artifacts_${i}_2`]].includes('Flex')) continue; // "X + Flex" fica de fora
      const ids = parts.map(setId);
      if (ids.every(Boolean)) relics.push({ sets: ids, usage: round1(usage) });
    }

    const ornaments = [];
    for (let i = 1; i <= 5; i++) {
      const usage = Number(e[`planars_${i}_app`]) || 0;
      const id = e[`planars_${i}`] && usage >= MIN_USAGE ? setId(e[`planars_${i}`]) : null;
      if (id) ornaments.push({ id, usage: round1(usage) });
    }

    const lightCones = [];
    for (let i = 1; i <= 10 && lightCones.length < 3; i++) {
      const usage = Number(e[`weapons_${i}_app`]) || 0;
      const id = e[`weapons_${i}`] && usage >= MIN_USAGE ? lcByName.get(norm(e[`weapons_${i}`])) : null;
      if (id) lightCones.push({ id, usage: round1(usage) });
    }

    const main = {};
    for (const slot of ['body', 'feet', 'sphere', 'rope']) {
      const list = [];
      for (let i = 1; i <= 3; i++) {
        const usage = Number(e[`${slot}_stats_${i}_app`]) || 0;
        const key = e[`${slot}_stats_${i}`] ? mainKey(e[`${slot}_stats_${i}`]) : null;
        if (key && usage >= MIN_MAIN_USAGE) list.push({ stat: key, usage: round1(usage) });
      }
      if (list.length) main[slot] = list;
    }

    // média dos atributos finais de quem limpou o conteúdo
    const stats = {
      hp: Math.round(e.max_hp), atk: Math.round(e.atk), defense: Math.round(e.dfns), spd: round1(e.speed),
      crit_rate: round1(e.crate), crit_dmg: round1(e.cdmg), break_effect: round1(e.break_effect),
      effect_hit: round1(e.effect_rate), effect_res: round1(e.effect_res), err: round1(100 + Number(e.energy_regen || 0)),
      heal: round1(e.heal_boost),
    };

    characters[id] = { players, relics: relics.slice(0, 5), ornaments: ornaments.slice(0, 4), lightCones, main, stats };
  }
  return {
    characters: Object.fromEntries(Object.entries(characters).sort(([a], [b]) => Number(a) - Number(b))),
    skipped,
    unmatched,
    missingSets: [...missing],
  };
}

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'honkairelics-sync' } });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.json();
}

/** Pasta de versão mais recente do dataset (ex.: 4.6.4) */
async function latestVersion() {
  const tree = await getJson(`${HF}/api/datasets/${DATASET}/tree/main`);
  const versions = tree.filter((t) => t.type === 'directory' && /^\d+(\.\d+)+$/.test(t.path)).map((t) => t.path);
  const cmp = (a, b) => {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
    return 0;
  };
  return versions.sort(cmp).pop();
}

async function main() {
  let version = arg('--version');
  let entries;
  if (arg('--input')) {
    entries = JSON.parse(await readFile(resolve(arg('--input')), 'utf8'));
  } else {
    version = version ?? (await latestVersion());
    console.log(`Baixando MocStats ${version}…`);
    entries = await getJson(`${HF}/datasets/${DATASET}/resolve/main/${version}/builds.json`);
  }
  const [chars, sets, lcs] = await Promise.all(
    ['characters', 'relic_sets', 'light_cones'].map((f) => getJson(`${RES}/${f}.json`)),
  );
  const { characters, skipped, unmatched, missingSets } = convertMoc(entries, chars, sets, lcs);
  const out = {
    generatedAt: new Date().toISOString(),
    version: version ?? null,
    source: {
      name: 'MocStats',
      author: 'LvlUrArti',
      url: 'https://github.com/LvlUrArti/MocStats',
      data: `${HF}/datasets/${DATASET}`,
      license: 'MIT',
    },
    characters,
  };
  const total = Object.keys(characters).length;
  if (total < MIN_CHARS) {
    throw new Error(`Só ${total} personagens na fase ${version} (mínimo ${MIN_CHARS}): mantendo o ${OUT} anterior`);
  }
  // só reescreve quando os dados mudam, para o workflow não commitar todo dia só por causa da data
  const prev = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);
  if (prev?.version === out.version && JSON.stringify(prev?.characters) === JSON.stringify(characters)) {
    console.log(`Sem mudanças (fase ${version}, ${total} personagens)`);
    return;
  }
  await writeFile(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`OK: ${Object.keys(characters).length} personagens (fase ${version}) → ${OUT}`);
  if (skipped.length) console.log(`Amostra pequena (< ${MIN_PLAYERS} jogadores), fica com o Fribbels: ${skipped.join(', ')}`);
  if (unmatched.length) console.warn(`Aviso: personagens sem correspondência no StarRailRes: ${unmatched.join(', ')}`);
  if (missingSets.length) console.warn(`Aviso: sets sem correspondência: ${missingSets.join(', ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
