import type { Recommendation } from './recommendations';
import { STATS, SUB_STATS, type SlotKey } from './stats';

export interface SubStat { key: string; value: number }
export interface Relic {
  setId: string;
  slot: SlotKey;
  main: string;
  subs: SubStat[];
}

const FLAT_OF: Record<string, string> = { HPDelta: 'HPAddedRatio', AttackDelta: 'AttackAddedRatio', DefenceDelta: 'DefenceAddedRatio' };

/** Peso efetivo de um substatus para o personagem (flat vale ~40% do percentual). */
export function weight(rec: Recommendation, key: string): number {
  if (FLAT_OF[key]) return rec.subs[key] ?? (rec.subs[FLAT_OF[key]] ?? 0) * 0.4;
  return rec.subs[key] ?? 0;
}

/** Quantas "rolagens máximas" o substatus representa. */
export const rollsOf = (s: SubStat) => {
  const max = STATS[s.key]?.subMax;
  return max ? s.value / max : 0;
};

export function subScore(rec: Recommendation, relic: Relic) {
  const rolls = relic.subs.reduce((acc, s) => acc + weight(rec, s.key) * rollsOf(s), 0);
  // relíquia perfeita +15: 4 subs com os melhores pesos (sem o principal) e as 5 melhorias no melhor deles
  const ws = SUB_STATS.filter((k) => k !== relic.main).map((k) => weight(rec, k)).sort((a, b) => b - a);
  const perfect = ws[0] * 6 + ws[1] + ws[2] + ws[3] || 1;
  return { rolls, perfect, pct: Math.min(100, (rolls / perfect) * 100) };
}

export function mainMatch(rec: Recommendation, relic: Relic): number {
  if (relic.slot === 'head' || relic.slot === 'hands') return 1;
  const opts = rec.main[relic.slot] ?? [];
  const i = opts.indexOf(relic.main);
  return i === 0 ? 1 : i > 0 ? 0.9 : 0;
}

export function setMatch(rec: Recommendation, setId: string, planar: boolean): number {
  if (planar) {
    const i = rec.ornaments.indexOf(setId);
    return i === 0 ? 1 : i > 0 ? 0.9 : 0;
  }
  let best = 0;
  rec.relics.forEach((opt, i) => {
    if (!opt.includes(setId)) return;
    const v = opt.length === 1 ? (i === 0 ? 1 : 0.9) : 0.8;
    best = Math.max(best, v);
  });
  return best;
}

export function grade(pct: number) {
  if (pct >= 80) return 'S';
  if (pct >= 65) return 'A';
  if (pct >= 50) return 'B';
  if (pct >= 35) return 'C';
  return 'D';
}

export interface Fit {
  sub: number;
  main: number;
  set: number;
  total: number;
}

/** Nota final (0-100) de quão boa a relíquia é para o personagem. */
export function relicFit(rec: Recommendation, relic: Relic, planar: boolean, hasRecSets: boolean): Fit {
  const sub = subScore(rec, relic).pct;
  const main = mainMatch(rec, relic);
  const set = hasRecSets ? setMatch(rec, relic.setId, planar) : 0.1; // sem sets definidos: quase neutro, abaixo de qualquer acerto
  const total = sub * (main > 0 ? main : 0.2) * (0.55 + 0.45 * set);
  return { sub, main, set, total };
}

export type Verdict = { kind: 'generalista' | 'versatil' | 'especifica' | 'fraca'; label: string; text: string };

export function classify(goodCount: number, topName?: string): Verdict {
  if (goodCount >= 6) return { kind: 'generalista', label: 'Generalista', text: `Serve bem para ${goodCount} personagens.` };
  if (goodCount >= 2) return { kind: 'versatil', label: 'Versátil', text: `Boa para ${goodCount} personagens.` };
  if (goodCount === 1) return { kind: 'especifica', label: 'Específica', text: `Feita sob medida para ${topName}.` };
  return { kind: 'fraca', label: 'Fraca', text: 'Nenhum personagem aproveita bem. Boa candidata a virar EXP.' };
}
