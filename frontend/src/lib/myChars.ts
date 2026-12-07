import type { Relic } from './scoring';
import type { SlotKey, TargetKey } from './stats';
import { load, save } from './storage';

export interface SavedCharacter {
  charId: string;
  level?: number;
  eidolon?: number;
  lightCone?: string;
  relics: Partial<Record<SlotKey, Relic>>;
  stats: Partial<Record<TargetKey, number>>;
  source: 'manual' | 'uid';
  uid?: string;
  updatedAt: number;
}

export const getMyChars = () => load<Record<string, SavedCharacter>>('myChars', {});
export const saveMyChar = (c: SavedCharacter) => {
  const all = getMyChars();
  all[c.charId] = { ...c, updatedAt: Date.now() };
  save('myChars', all);
};
export const deleteMyChar = (id: string) => {
  const all = getMyChars();
  delete all[id];
  save('myChars', all);
};

/** Backup: exporta tudo que está salvo no navegador */
export function exportAll(): string {
  const keys = ['myChars', 'customRecs', 'settings'];
  const out: Record<string, unknown> = { app: 'honkairelics', exportedAt: new Date().toISOString() };
  keys.forEach((k) => (out[k] = load(k, null)));
  return JSON.stringify(out, null, 2);
}

export function importAll(json: string) {
  const d = JSON.parse(json);
  if (d.app !== 'honkairelics') throw new Error('Arquivo não é um backup do Honkai Relics');
  (['myChars', 'customRecs', 'settings'] as const).forEach((k) => d[k] && save(k, d[k]));
}
