// Definições de atributos de relíquias (Honkai: Star Rail).
// Valores de substatus 5★ vêm de relic_sub_affixes.json (StarRailRes): base + step * step_num = rolagem máxima.

export type SlotKey = 'head' | 'hands' | 'body' | 'feet' | 'sphere' | 'rope';

export const SLOTS: { key: SlotKey; label: string; planar: boolean }[] = [
  { key: 'head', label: 'Cabeça', planar: false },
  { key: 'hands', label: 'Mãos', planar: false },
  { key: 'body', label: 'Corpo', planar: false },
  { key: 'feet', label: 'Pés', planar: false },
  { key: 'sphere', label: 'Esfera Planar', planar: true },
  { key: 'rope', label: 'Corda de Ligação', planar: true },
];

export const VARIABLE_SLOTS: SlotKey[] = ['body', 'feet', 'sphere', 'rope'];

export interface StatDef {
  key: string;
  label: string;
  short: string;
  percent: boolean;
  /** rolagem máxima de substatus 5★ (na unidade exibida: % já multiplicado por 100) */
  subMax?: number;
  subMin?: number;
}

const s = (key: string, label: string, short: string, percent: boolean, subMin?: number, subMax?: number): StatDef => ({
  key, label, short, percent, subMin, subMax,
});

export const STATS: Record<string, StatDef> = Object.fromEntries(
  [
    s('HPDelta', 'PV', 'PV', false, 33.87, 42.34),
    s('AttackDelta', 'ATQ', 'ATQ', false, 16.94, 21.17),
    s('DefenceDelta', 'DEF', 'DEF', false, 16.94, 21.17),
    s('HPAddedRatio', 'PV%', 'PV%', true, 3.456, 4.32),
    s('AttackAddedRatio', 'ATQ%', 'ATQ%', true, 3.456, 4.32),
    s('DefenceAddedRatio', 'DEF%', 'DEF%', true, 4.32, 5.4),
    s('SpeedDelta', 'VEL', 'VEL', false, 2, 2.6),
    s('CriticalChanceBase', 'Chance de CRIT', 'TC', true, 2.592, 3.24),
    s('CriticalDamageBase', 'Dano CRIT', 'DC', true, 5.184, 6.48),
    s('StatusProbabilityBase', 'Acerto de Efeito', 'AE', true, 3.456, 4.32),
    s('StatusResistanceBase', 'RES a Efeito', 'RES', true, 3.456, 4.32),
    s('BreakDamageAddedRatioBase', 'Efeito de Quebra', 'EQ', true, 5.184, 6.48),
    s('HealRatioBase', 'Bônus de Cura', 'Cura', true),
    s('SPRatioBase', 'Regen. de Energia', 'ERR', true),
    s('PhysicalAddedRatio', 'Dano Físico', 'Físico', true),
    s('FireAddedRatio', 'Dano de Fogo', 'Fogo', true),
    s('IceAddedRatio', 'Dano de Gelo', 'Gelo', true),
    s('ThunderAddedRatio', 'Dano de Raio', 'Raio', true),
    s('WindAddedRatio', 'Dano de Vento', 'Vento', true),
    s('QuantumAddedRatio', 'Dano Quântico', 'Quântico', true),
    s('ImaginaryAddedRatio', 'Dano Imaginário', 'Imaginário', true),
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

export const TARGETS: { key: TargetKey; label: string; percent: boolean }[] = [
  { key: 'hp', label: 'PV', percent: false },
  { key: 'atk', label: 'ATQ', percent: false },
  { key: 'defense', label: 'DEF', percent: false },
  { key: 'spd', label: 'VEL', percent: false },
  { key: 'crit_rate', label: 'Chance de CRIT', percent: true },
  { key: 'crit_dmg', label: 'Dano CRIT', percent: true },
  { key: 'break_effect', label: 'Efeito de Quebra', percent: true },
  { key: 'effect_hit', label: 'Acerto de Efeito', percent: true },
  { key: 'effect_res', label: 'RES a Efeito', percent: true },
  { key: 'err', label: 'Regen. de Energia', percent: true },
  { key: 'heal', label: 'Bônus de Cura', percent: true },
];

export const statLabel = (k: string) => STATS[k]?.label ?? k;

export function fmtStat(k: string, v: number) {
  const d = STATS[k];
  if (!d) return String(v);
  return d.percent ? `${v.toFixed(1)}%` : k === 'SpeedDelta' ? v.toFixed(1) : Math.round(v).toString();
}
