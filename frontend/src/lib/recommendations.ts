import curatedJson from '@shared/recommendations.json';
import type { Character } from './gameData';
import { ELEMENT_DMG, type SlotKey, type TargetKey } from './stats';
import { load, save } from './storage';

export interface Recommendation {
  role: string;
  /** cada opção: [id] = 4 peças, [id, id] = 2+2 */
  relics: string[][];
  ornaments: string[];
  main: Partial<Record<SlotKey, string[]>>;
  /** peso de 0 a 1 para cada substatus */
  subs: Record<string, number>;
  targets: Partial<Record<TargetKey, number>>;
  notes?: string;
}

export type RecSource = 'custom' | 'curated' | 'generic';

const curated = (curatedJson as unknown as { characters: Record<string, Recommendation> }).characters;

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

/** Recomendação genérica por Caminho, usada quando não há uma curada. */
export function genericRec(c: Character): Recommendation {
  const el = ELEMENT_DMG[c.element];
  const dps = (spd = 0.5): Recommendation => ({
    role: 'DPS (genérico)',
    relics: [], ornaments: [],
    main: { body: [CR, CD], feet: [ATK, SPD], sphere: [el, ATK], rope: [ATK] },
    subs: { [CR]: 1, [CD]: 1, [ATK]: 0.75, [SPD]: spd },
    targets: { spd: 134, crit_rate: 70, crit_dmg: 140 },
  });
  switch (c.path) {
    case 'Shaman':
      return { role: 'Suporte (genérico)', relics: [], ornaments: [],
        main: { body: [HP, DEF], feet: [SPD], sphere: [HP, DEF], rope: [ERR] },
        subs: { [SPD]: 1, [HP]: 0.5, [DEF]: 0.5, [RES]: 0.5 }, targets: { spd: 134 } };
    case 'Warlock':
      return { role: 'Suporte Nihility (genérico)', relics: [], ornaments: [],
        main: { body: [EHR], feet: [SPD], sphere: [el, ATK], rope: [ERR, ATK] },
        subs: { [SPD]: 1, [EHR]: 1, [ATK]: 0.5, [RES]: 0.25 }, targets: { spd: 134, effect_hit: 67 } };
    case 'Knight':
      return { role: 'Sustain (genérico)', relics: [], ornaments: [],
        main: { body: [DEF], feet: [SPD], sphere: [DEF], rope: [ERR, DEF] },
        subs: { [DEF]: 1, [SPD]: 1, [RES]: 0.5, [HP]: 0.5 }, targets: { spd: 134, effect_res: 30 } };
    case 'Priest':
      return { role: 'Healer (genérico)', relics: [], ornaments: [],
        main: { body: [HEAL, HP], feet: [SPD], sphere: [HP], rope: [ERR] },
        subs: { [SPD]: 1, [HP]: 1, [ATK]: 0.5, [RES]: 0.5 }, targets: { spd: 134 } };
    case 'Memory':
      return { ...dps(0.75), role: 'Lembrança (genérico)' };
    case 'Elation':
      return { ...dps(0.75), role: 'Euforia (genérico)' };
    default:
      return dps();
  }
}

export function getRec(c: Character): { rec: Recommendation; source: RecSource } {
  const custom = getCustomRecs()[c.id];
  if (custom) return { rec: custom, source: 'custom' };
  if (curated[c.id]) return { rec: curated[c.id], source: 'curated' };
  return { rec: genericRec(c), source: 'generic' };
}

export const SOURCE_LABEL: Record<RecSource, string> = {
  custom: 'Editada por você',
  curated: 'Curada',
  generic: 'Genérica (pelo Caminho)',
};
