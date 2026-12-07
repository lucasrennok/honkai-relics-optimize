import type { Lang, Localized } from './i18n';

// Definições de atributos de relíquias (Honkai: Star Rail).
// Valores de substatus 5★ vêm de relic_sub_affixes.json (StarRailRes): base + step * step_num = rolagem máxima.

export type SlotKey = 'head' | 'hands' | 'body' | 'feet' | 'sphere' | 'rope';

export const SLOTS: { key: SlotKey; planar: boolean }[] = [
  { key: 'head', planar: false },
  { key: 'hands', planar: false },
  { key: 'body', planar: false },
  { key: 'feet', planar: false },
  { key: 'sphere', planar: true },
  { key: 'rope', planar: true },
];

export const VARIABLE_SLOTS: SlotKey[] = ['body', 'feet', 'sphere', 'rope'];

export interface StatDef {
  key: string;
  label: Localized;
  percent: boolean;
  /** rolagem máxima de substatus 5★ (na unidade exibida: % já multiplicado por 100) */
  subMax?: number;
  subMin?: number;
}

const s = (key: string, pt: string, en: string, percent: boolean, subMin?: number, subMax?: number): StatDef => ({
  key, label: { pt, en }, percent, subMin, subMax,
});

export const STATS: Record<string, StatDef> = Object.fromEntries(
  [
    s('HPDelta', 'PV', 'HP', false, 33.87, 42.34),
    s('AttackDelta', 'ATQ', 'ATK', false, 16.94, 21.17),
    s('DefenceDelta', 'DEF', 'DEF', false, 16.94, 21.17),
    s('HPAddedRatio', 'PV%', 'HP%', true, 3.456, 4.32),
    s('AttackAddedRatio', 'ATQ%', 'ATK%', true, 3.456, 4.32),
    s('DefenceAddedRatio', 'DEF%', 'DEF%', true, 4.32, 5.4),
    s('SpeedDelta', 'VEL', 'SPD', false, 2, 2.6),
    s('CriticalChanceBase', 'Chance de CRIT', 'CRIT Rate', true, 2.592, 3.24),
    s('CriticalDamageBase', 'Dano CRIT', 'CRIT DMG', true, 5.184, 6.48),
    s('StatusProbabilityBase', 'Acerto de Efeito', 'Effect Hit Rate', true, 3.456, 4.32),
    s('StatusResistanceBase', 'RES a Efeito', 'Effect RES', true, 3.456, 4.32),
    s('BreakDamageAddedRatioBase', 'Efeito de Quebra', 'Break Effect', true, 5.184, 6.48),
    s('HealRatioBase', 'Bônus de Cura', 'Outgoing Healing', true),
    s('SPRatioBase', 'Regen. de Energia', 'Energy Regen', true),
    s('PhysicalAddedRatio', 'Dano Físico', 'Physical DMG', true),
    s('FireAddedRatio', 'Dano de Fogo', 'Fire DMG', true),
    s('IceAddedRatio', 'Dano de Gelo', 'Ice DMG', true),
    s('ThunderAddedRatio', 'Dano de Raio', 'Lightning DMG', true),
    s('WindAddedRatio', 'Dano de Vento', 'Wind DMG', true),
    s('QuantumAddedRatio', 'Dano Quântico', 'Quantum DMG', true),
    s('ImaginaryAddedRatio', 'Dano Imaginário', 'Imaginary DMG', true),
  ].map((d) => [d.key, d]),
);

export const SUB_STATS = [
  'HPDelta', 'AttackDelta', 'DefenceDelta', 'HPAddedRatio', 'AttackAddedRatio', 'DefenceAddedRatio',
  'SpeedDelta', 'CriticalChanceBase', 'CriticalDamageBase', 'StatusProbabilityBase', 'StatusResistanceBase',
  'BreakDamageAddedRatioBase',
];

export const ELEMENT_DMG: Record<string, string> = {
  Physical: 'PhysicalAddedRatio', Fire: 'FireAddedRatio', Ice: 'IceAddedRatio', Thunder: 'ThunderAddedRatio',
  Wind: 'WindAddedRatio', Quantum: 'QuantumAddedRatio', Imaginary: 'ImaginaryAddedRatio',
};

export const MAIN_STATS: Record<SlotKey, string[]> = {
  head: ['HPDelta'],
  hands: ['AttackDelta'],
  body: ['HPAddedRatio', 'AttackAddedRatio', 'DefenceAddedRatio', 'CriticalChanceBase', 'CriticalDamageBase', 'HealRatioBase', 'StatusProbabilityBase'],
  feet: ['HPAddedRatio', 'AttackAddedRatio', 'DefenceAddedRatio', 'SpeedDelta'],
  sphere: ['HPAddedRatio', 'AttackAddedRatio', 'DefenceAddedRatio', ...Object.values(ELEMENT_DMG)],
  rope: ['HPAddedRatio', 'AttackAddedRatio', 'DefenceAddedRatio', 'BreakDamageAddedRatioBase', 'SPRatioBase'],
};

/** Atributos finais usados nas metas de end game */
export type TargetKey =
  | 'hp' | 'atk' | 'defense' | 'spd' | 'crit_rate' | 'crit_dmg'
  | 'break_effect' | 'effect_hit' | 'effect_res' | 'err' | 'heal';

/** cada meta usa o rótulo do atributo equivalente */
export const TARGETS: { key: TargetKey; stat: string; percent: boolean }[] = [
  { key: 'hp', stat: 'HPDelta', percent: false },
  { key: 'atk', stat: 'AttackDelta', percent: false },
  { key: 'defense', stat: 'DefenceDelta', percent: false },
  { key: 'spd', stat: 'SpeedDelta', percent: false },
  { key: 'crit_rate', stat: 'CriticalChanceBase', percent: true },
  { key: 'crit_dmg', stat: 'CriticalDamageBase', percent: true },
  { key: 'break_effect', stat: 'BreakDamageAddedRatioBase', percent: true },
  { key: 'effect_hit', stat: 'StatusProbabilityBase', percent: true },
  { key: 'effect_res', stat: 'StatusResistanceBase', percent: true },
  { key: 'err', stat: 'SPRatioBase', percent: true },
  { key: 'heal', stat: 'HealRatioBase', percent: true },
];

export const statLabel = (k: string, lang: Lang = 'pt') => STATS[k]?.label[lang] ?? k;

export function fmtStat(k: string, v: number) {
  const d = STATS[k];
  if (!d) return String(v);
  return d.percent ? `${v.toFixed(1)}%` : k === 'SpeedDelta' ? v.toFixed(1) : Math.round(v).toString();
}

/** Relíquia 5★ +15: 5 melhorias no total, cada substatus vai de 1 a 6 rolagens. */
export const UPGRADES = 5;

/** Rolagens mínimas para chegar no valor (cada rolagem vale no máximo subMax). */
export function rollsOf(key: string, value: number) {
  const max = STATS[key]?.subMax;
  if (!max || value <= 0) return 1;
  return Math.max(1, Math.ceil(value / max - 1e-6));
}

/** Melhorias gastas (rolagens além da primeira de cada substatus). */
export const rollsUsed = (subs: { key: string; value: number }[]) =>
  subs.reduce((acc, s) => acc + rollsOf(s.key, s.value) - 1, 0);

/** Valor máximo de um substatus com `upgrades` melhorias disponíveis. */
export function maxSubValue(key: string, upgrades: number) {
  const max = STATS[key]?.subMax ?? 0;
  return Math.round(max * (1 + Math.min(UPGRADES, upgrades)) * 100) / 100;
}
