// Importa a vitrine (showcase) do jogador pela UID usando a API pública do Mihomo.
// Se o navegador bloquear (CORS), usa o backend Nest como proxy, caso configurado.
import type { SavedCharacter } from './myChars';
import type { Relic } from './scoring';
import { SLOTS, STATS, type TargetKey } from './stats';
import { getSettings } from './storage';

const FIELD_TO_TARGET: Record<string, TargetKey> = {
  hp: 'hp', atk: 'atk', def: 'defense', spd: 'spd', crit_rate: 'crit_rate', crit_dmg: 'crit_dmg',
  break_dmg: 'break_effect', effect_hit: 'effect_hit', effect_res: 'effect_res', sp_rate: 'err', heal_rate: 'heal',
};

export interface ImportResult {
  player: { nickname: string; level: number; uid: string };
  characters: SavedCharacter[];
}

async function fetchRaw(uid: string): Promise<any> {
  const { apiUrl } = getSettings();
  const urls = [
    ...(apiUrl ? [`${apiUrl.replace(/\/$/, '')}/api/profile/${uid}`] : []),
    `https://api.mihomo.me/sr_info_parsed/${uid}?lang=en`,
  ];
  let lastErr: unknown;
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    `Não foi possível buscar a UID (${String(lastErr)}). Se o erro for de CORS, rode o backend Nest e configure a URL em Configurações.`,
  );
}

const toDisplay = (key: string, value: number, percent?: boolean) =>
  percent || (STATS[key]?.percent && value < 1.5) ? value * 100 : value;

export async function importByUid(uid: string): Promise<ImportResult> {
  if (!/^\d{9,10}$/.test(uid)) throw new Error('UID inválida (9 ou 10 dígitos).');
  const d = await fetchRaw(uid);
  const chars: SavedCharacter[] = (d.characters ?? []).map((c: any) => {
    const relics: SavedCharacter['relics'] = {};
    for (const r of c.relics ?? []) {
      // o último dígito do id da relíquia indica a peça: 1 cabeça … 6 corda
      const part = Number(r.type) || Number(String(r.id).slice(-1));
      const slot = SLOTS[part - 1]?.key;
      if (!slot) continue;
      const relic: Relic = {
        setId: String(r.set_id),
        slot,
        main: r.main_affix?.type,
        subs: (r.sub_affix ?? []).map((s: any) => ({ key: s.type, value: toDisplay(s.type, s.value, s.percent) })),
      };
      relics[slot] = relic;
    }
    const stats: SavedCharacter['stats'] = {};
    for (const a of [...(c.attributes ?? []), ...(c.additions ?? [])]) {
      const t = FIELD_TO_TARGET[a.field];
      if (!t) continue;
      const v = a.percent ? a.value * 100 : a.value;
      stats[t] = (stats[t] ?? 0) + v;
    }
    stats.err = 100 + (stats.err ?? 0);
    return {
      charId: String(c.id),
      level: c.level,
      eidolon: c.rank,
      lightCone: c.light_cone?.name,
      relics,
      stats,
      source: 'uid',
      uid,
      updatedAt: Date.now(),
    } satisfies SavedCharacter;
  });
  return { player: { nickname: d.player?.nickname ?? '?', level: d.player?.level ?? 0, uid }, characters: chars };
}
