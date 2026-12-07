// Recomendações de build em camadas, da mais confiável para a mais básica:
//   1. editada pelo usuário (localStorage)
//   2. builds manuais conferidas no Prydwen.gg (shared/recommendations.json com "ref": "prydwen")
//   3. uso real no endgame (MocStats, por LvlUrArti: shared/mocstats.json, regenerado pelo workflow)
//   4. builds do Fribbels HSR Optimizer (shared/builds.json, regenerado todo dia pelo GitHub Actions,
//      ou ao vivo pelo backend Nest em /api/builds)
//   5. pesos ao vivo do StarRailScore (raw.githubusercontent.com, cobre personagens novos)
//   6. builds manuais (shared/recommendations.json: sets de suportes, metas de end game e observações)
//   7. estimativa genérica pelo Caminho
import curatedJson from '@shared/recommendations.json';
import bundledBuilds from '@shared/builds.json';
import mocJson from '@shared/mocstats.json';
import type { Character } from './gameData';
import type { Localized } from './i18n';
import { ELEMENT_DMG, type SlotKey, type TargetKey } from './stats';
import { load, save } from './storage';

export interface Recommendation {
  /** chave de função (role.*) ou texto livre */
  role: string;
  /** cada opção: [id] = 4 peças, [id, id] = 2+2 */
  relics: string[][];
  ornaments: string[];
  main: Partial<Record<SlotKey, string[]>>;
  /** peso de 0 a 1 para cada substatus */
  subs: Record<string, number>;
  targets: Partial<Record<TargetKey, number>>;
  notes?: Localized | string;
  priority?: string[];
  lightCone?: string | null;
  teammates?: string[];
  targetsEstimated?: boolean;
  /** metas vindas da média de quem limpou o endgame (MocStats) */
  targetsFromUsage?: boolean;
  /** % de uso no endgame de cada opção (mesma ordem de relics/ornaments) */
  usage?: { relics: (number | null)[]; ornaments: (number | null)[]; players: number; version: string | null };
  /** "prydwen" = build conferida manualmente no Prydwen.gg: tem prioridade sobre o Fribbels */
  ref?: 'prydwen';
  /** slug da página do personagem no Prydwen, quando difere do nome em inglês */
  prydwenSlug?: string;
  /** no JSON curado: campos que têm prioridade sobre o Fribbels (ex.: ["relics"]) */
  prefer?: ('relics' | 'ornaments' | 'main' | 'subs')[];
}

export type RecSource = 'custom' | 'prydwen' | 'moc' | 'live' | 'curated' | 'score' | 'generic';

interface LiveBuild {
  relics: string[][];
  ornaments: string[];
  main: Partial<Record<SlotKey, string[]>>;
  subs: Record<string, number>;
  priority: string[];
  lightCone: string | null;
  teammates: string[];
}

export interface BuildsFile {
  generatedAt: string;
  source: { name: string; url: string; commit?: { sha: string; date: string } | null };
  characters: Record<string, LiveBuild>;
}

interface MocBuild {
  players: number;
  relics: { sets: string[]; usage: number }[];
  ornaments: { id: string; usage: number }[];
  lightCones: { id: string; usage: number }[];
  main: Partial<Record<SlotKey, { stat: string; usage: number }[]>>;
  stats: Partial<Record<TargetKey, number>>;
}

const moc = mocJson as unknown as { version: string | null; generatedAt: string | null; characters: Record<string, MocBuild> };
export const mocInfo = { version: moc.version, date: moc.generatedAt, count: Object.keys(moc.characters ?? {}).length };

/** Das médias do MocStats, só as metas que importam para o personagem. */
function targetsFromMoc(m: MocBuild, subs: Record<string, number>, main: Partial<Record<SlotKey, string[]>>) {
  const t: Partial<Record<TargetKey, number>> = {};
  const s = m.stats;
  const round = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d;
  if (s.spd) t.spd = round(s.spd, 1);
  if (w(subs, CR) >= 0.5 || w(subs, CD) >= 0.5 || (main.body ?? [])[0] === CR || (main.body ?? [])[0] === CD) {
    if (s.crit_rate) t.crit_rate = round(Math.min(100, s.crit_rate), 1);
    if (s.crit_dmg) t.crit_dmg = round(s.crit_dmg, 1);
  }
  if ((w(subs, BE) >= 0.5 || (main.rope ?? [])[0] === BE) && s.break_effect) t.break_effect = round(s.break_effect, 1);
  if ((w(subs, EHR) >= 0.5 || (main.body ?? [])[0] === EHR) && s.effect_hit) t.effect_hit = round(s.effect_hit, 1);
  if (w(subs, RES) >= 0.5 && s.effect_res) t.effect_res = round(s.effect_res, 1);
  if ((main.rope ?? [])[0] === ERR && s.err) t.err = round(s.err, 1);
  if ((main.body ?? [])[0] === HEAL && s.heal) t.heal = round(s.heal, 1);
  // atributo de escala: o de maior peso entre PV%, ATQ% e DEF%
  const scale = ([[HP, 'hp'], [ATK, 'atk'], [DEF, 'defense']] as const)
    .map(([k, key]) => ({ key, weight: w(subs, k) }))
    .sort((a, b) => b.weight - a.weight)[0];
  if (scale.weight >= 0.5 && s[scale.key]) t[scale.key] = Math.round(s[scale.key]!);
  return t;
}

type ScoreFile = Record<string, { main: Record<string, Record<string, number>>; weight: Record<string, number> }>;

const curated = (curatedJson as unknown as { characters: Record<string, Recommendation> }).characters;

let builds: BuildsFile = bundledBuilds as unknown as BuildsFile;
let buildsOrigin: 'api' | 'bundle' = 'bundle';
let scores: ScoreFile | null = null;

const SCORE_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailScore/master/score.json';
const TTL = 1000 * 60 * 60 * 12;

async function fetchJson<T>(url: string, ms = 6000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Carrega as fontes externas. Falhas não quebram o site: sempre sobra o JSON embutido. */
export async function loadBuildSources(apiUrl: string) {
  const tasks: Promise<unknown>[] = [];
  if (apiUrl) {
    tasks.push(
      fetchJson<BuildsFile>(`${apiUrl.replace(/\/$/, '')}/api/builds`)
        .then((b) => {
          if (b?.characters && Object.keys(b.characters).length) {
            builds = b;
            buildsOrigin = 'api';
          }
        })
        .catch(() => undefined),
    );
  }
  const cached = load<{ at: number; data: ScoreFile } | null>('starRailScore', null);
  if (cached && Date.now() - cached.at < TTL) scores = cached.data;
  else {
    tasks.push(
      fetchJson<ScoreFile>(SCORE_URL)
        .then((data) => {
          scores = data;
          save('starRailScore', { at: Date.now(), data });
        })
        .catch(() => {
          if (cached) scores = cached.data;
        }),
    );
  }
  await Promise.all(tasks);
  return buildsInfo();
}

export function buildsInfo() {
  const date = builds.source.commit?.date ?? builds.generatedAt;
  return {
    source: builds.source.name,
    url: builds.source.url,
    date,
    origin: buildsOrigin,
    count: Object.keys(builds.characters).length,
    hasScores: !!scores,
  };
}

export const getCustomRecs = () => load<Record<string, Recommendation>>('customRecs', {});
export const saveCustomRec = (id: string, rec: Recommendation | null) => {
  const all = getCustomRecs();
  if (rec) all[id] = rec;
  else delete all[id];
  save('customRecs', all);
};

const CR = 'CriticalChanceBase', CD = 'CriticalDamageBase', ATK = 'AttackAddedRatio', HP = 'HPAddedRatio';
const DEF = 'DefenceAddedRatio', SPD = 'SpeedDelta', EHR = 'StatusProbabilityBase', RES = 'StatusResistanceBase';
const BE = 'BreakDamageAddedRatioBase', ERR = 'SPRatioBase', HEAL = 'HealRatioBase';

export const ROLES = [
  'dps', 'dps_dot', 'dps_break', 'dps_fua', 'dps_counter', 'dps_aoe', 'dps_memo', 'dps_hp', 'dps_def',
  'support', 'support_atk', 'support_advance', 'support_break', 'support_nihility',
  'sustain_shield', 'sustain_heal', 'sustain_break', 'sustain_mitigation',
] as const;

/** Estimativa genérica pelo Caminho, usada quando nenhuma fonte cobre o personagem. */
export function genericRec(c: Character): Recommendation {
  const el = ELEMENT_DMG[c.element];
  const dps = (spd = 0.5): Recommendation => ({
    role: 'dps', relics: [], ornaments: [],
    main: { body: [CR, CD], feet: [ATK, SPD], sphere: [el, ATK], rope: [ATK] },
    subs: { [CR]: 1, [CD]: 1, [ATK]: 0.75, [SPD]: spd },
    targets: {},
  });
  switch (c.path) {
    case 'Shaman':
      return { role: 'support', relics: [], ornaments: [], targets: {},
        main: { body: [HP, DEF], feet: [SPD], sphere: [HP, DEF], rope: [ERR] },
        subs: { [SPD]: 1, [HP]: 0.5, [DEF]: 0.5, [RES]: 0.5 } };
    case 'Warlock':
      return { role: 'support_nihility', relics: [], ornaments: [], targets: {},
        main: { body: [EHR], feet: [SPD], sphere: [el, ATK], rope: [ERR, ATK] },
        subs: { [SPD]: 1, [EHR]: 1, [ATK]: 0.5, [RES]: 0.25 } };
    case 'Knight':
      return { role: 'sustain_shield', relics: [], ornaments: [], targets: {},
        main: { body: [DEF], feet: [SPD], sphere: [DEF], rope: [ERR, DEF] },
        subs: { [DEF]: 1, [SPD]: 1, [RES]: 0.5, [HP]: 0.5 } };
    case 'Priest':
      return { role: 'sustain_heal', relics: [], ornaments: [], targets: {},
        main: { body: [HEAL, HP], feet: [SPD], sphere: [HP], rope: [ERR] },
        subs: { [SPD]: 1, [HP]: 1, [ATK]: 0.5, [RES]: 0.5 } };
    case 'Memory':
      return { ...dps(0.75), role: 'dps_memo' };
    case 'Elation':
      return dps(0.75);
    default:
      return dps();
  }
}

const w = (subs: Record<string, number>, k: string) => subs[k] ?? 0;

function inferRole(c: Character, subs: Record<string, number>, main: Partial<Record<SlotKey, string[]>>): string {
  // corpo com Bônus de Cura indica healer, em qualquer Caminho
  if ((main.body ?? []).includes(HEAL)) return w(subs, BE) >= 0.75 ? 'sustain_break' : 'sustain_heal';
  const crit = w(subs, CR) >= 0.75 || w(subs, CD) >= 0.75;
  switch (c.path) {
    case 'Priest':
      return w(subs, BE) >= 0.75 ? 'sustain_break' : 'sustain_heal';
    case 'Knight':
      return crit ? 'dps_def' : 'sustain_shield';
    case 'Shaman':
      if (w(subs, BE) >= 0.75) return 'support_break';
      if (w(subs, CD) >= 0.75 && w(subs, CR) < 0.5) return 'support_advance';
      return w(subs, ATK) >= 0.75 ? 'support_atk' : 'support';
    case 'Warlock':
      if (w(subs, BE) >= 0.75) return 'support_break';
      if (crit) return 'dps';
      if (w(subs, ATK) >= 0.75) return 'dps_dot';
      return 'support_nihility';
    default:
      if (w(subs, BE) >= 0.75) return 'dps_break';
      if (!crit) {
        // sem Chance/Dano CRIT: provavelmente suporte ou sustain mesmo num Caminho de dano
        if (w(subs, DEF) >= 0.75) return 'sustain_shield';
        if (w(subs, HP) >= 0.75) return 'sustain_heal';
        if (w(subs, ATK) < 0.75) return 'support';
      }
      if (c.path === 'Memory') return 'dps_memo';
      if (w(subs, HP) >= 0.75 && w(subs, ATK) < 0.5) return 'dps_hp';
      return 'dps';
  }
}

/** Metas aproximadas pela função, para personagens sem metas curadas. */
function estimateTargets(role: string, subs: Record<string, number>): Partial<Record<TargetKey, number>> {
  const t: Partial<Record<TargetKey, number>> = {};
  if (w(subs, SPD) >= 0.5) t.spd = role === 'support_advance' ? 160 : role.includes('break') ? 145 : 134;
  if (w(subs, CR) >= 0.75) t.crit_rate = 70;
  if (w(subs, CD) >= 0.75) t.crit_dmg = role.startsWith('support') ? 200 : 150;
  if (w(subs, BE) >= 0.75) t.break_effect = role === 'dps_break' ? 250 : 180;
  if (w(subs, EHR) >= 0.75) t.effect_hit = 67;
  if (role === 'sustain_shield' && w(subs, RES) > 0) t.effect_res = 30;
  return t;
}

const SCORE_SLOT: Record<string, SlotKey> = { '3': 'body', '4': 'feet', '5': 'sphere', '6': 'rope' };

function mainFromScore(sc: ScoreFile[string] | undefined): Partial<Record<SlotKey, string[]>> {
  const out: Partial<Record<SlotKey, string[]>> = {};
  if (!sc) return out;
  for (const [n, slot] of Object.entries(SCORE_SLOT)) {
    const entries = Object.entries(sc.main?.[n] ?? {}).sort((a, b) => b[1] - a[1]);
    const good = entries.filter(([, v]) => v >= 0.75).map(([k]) => k);
    out[slot] = good.length ? good : entries.slice(0, 1).map(([k]) => k);
  }
  return out;
}

const hasWeights = (s?: Record<string, number>) => !!s && Object.values(s).some((v) => v > 0);

export function getRec(c: Character): { rec: Recommendation; source: RecSource } {
  const custom = getCustomRecs()[c.id];
  if (custom) return { rec: custom, source: 'custom' };

  const live = builds.characters[c.id];
  const cur = curated[c.id];
  const sc = scores?.[c.id];
  const mb = moc.characters?.[c.id];
  const gen = genericRec(c);
  // build manual conferida no Prydwen vale mais que as outras fontes em tudo que ela definir
  const pry = cur?.ref === 'prydwen' ? cur : undefined;

  const subs = hasWeights(pry?.subs) ? pry!.subs : hasWeights(live?.subs) ? live!.subs : hasWeights(sc?.weight) ? sc!.weight : cur?.subs ?? gen.subs;
  const scoreMain = mainFromScore(sc);
  const mocMain = (slot: SlotKey) => mb?.main?.[slot]?.map((x) => x.stat);
  const main: Partial<Record<SlotKey, string[]>> = {};
  for (const slot of ['body', 'feet', 'sphere', 'rope'] as SlotKey[]) {
    main[slot] = [pry?.main?.[slot], mocMain(slot), live?.main?.[slot], scoreMain[slot], cur?.main?.[slot], gen.main[slot]]
      .find((l) => l && l.length) ?? [];
  }

  // ordem dos sets: Prydwen (manual) → "prefer" → uso no endgame (MocStats) → Fribbels → manual
  const prefer = (f: 'relics' | 'ornaments') => (!!pry || !!cur?.prefer?.includes(f)) && !!cur?.[f]?.length;
  let relics: string[][];
  let relicUsage: (number | null)[] = [];
  if (prefer('relics')) relics = cur!.relics;
  else if (mb?.relics?.length) {
    relics = mb.relics.map((r) => r.sets);
    relicUsage = mb.relics.map((r) => r.usage);
  } else relics = live?.relics?.length ? live.relics : cur?.relics ?? [];
  let ornaments: string[];
  let ornUsage: (number | null)[] = [];
  if (prefer('ornaments')) ornaments = cur!.ornaments;
  else if (mb?.ornaments?.length) {
    ornaments = mb.ornaments.map((o) => o.id);
    ornUsage = mb.ornaments.map((o) => o.usage);
  } else ornaments = live?.ornaments?.length ? live.ornaments : cur?.ornaments ?? [];
  // quando a lista não veio do MocStats, ainda mostra a % de uso das opções que ele tiver
  const usageOf = (sets: string[]) => mb?.relics?.find((r) => r.sets.join() === sets.join())?.usage ?? null;
  if (!relicUsage.length && mb) relicUsage = relics.map(usageOf);
  if (!ornUsage.length && mb) ornUsage = ornaments.map((id) => mb.ornaments.find((o) => o.id === id)?.usage ?? null);

  const role = cur?.role ?? (live || sc || mb ? inferRole(c, subs, main) : gen.role);
  const curatedTargets = cur?.targets && Object.keys(cur.targets).length ? cur.targets : null;
  const mocTargets = mb ? targetsFromMoc(mb, subs, main) : null;
  const targets = pry && curatedTargets ? curatedTargets
    : mocTargets && Object.keys(mocTargets).length ? mocTargets
    : curatedTargets ?? estimateTargets(role, subs);

  const rec: Recommendation = {
    role,
    relics,
    ornaments,
    main,
    subs,
    targets,
    targetsEstimated: targets !== mocTargets && !curatedTargets,
    targetsFromUsage: targets === mocTargets,
    notes: cur?.notes,
    priority: pry?.priority ?? live?.priority,
    lightCone: pry?.lightCone ?? mb?.lightCones?.[0]?.id ?? live?.lightCone,
    teammates: live?.teammates,
    prydwenSlug: cur?.prydwenSlug,
    usage: mb ? { relics: relicUsage, ornaments: ornUsage, players: mb.players, version: moc.version } : undefined,
  };
  const source: RecSource = pry ? 'prydwen'
    : prefer('relics') ? 'curated'
    : mb?.relics?.length ? 'moc'
    : live?.relics?.length ? 'live'
    : cur ? 'curated'
    : live || sc ? 'score' : 'generic';
  return { rec, source };
}
