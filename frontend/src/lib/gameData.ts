import type { Lang, Localized } from './i18n';
import { load, save } from './storage';

export const RES_BASE = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/';
export const img = (path?: string) => (path ? RES_BASE + path : '');

export interface Character {
  id: string;
  name: string;
  nameEn: string;
  rarity: number;
  path: string;
  element: string;
  icon: string;
  preview: string;
  portrait: string;
}

export interface RelicSet {
  id: string;
  name: string;
  nameEn: string;
  desc: string[];
  icon: string;
  planar: boolean;
}

export interface LightCone {
  id: string;
  name: string;
  rarity: number;
  path: string;
  icon: string;
}

export interface GameData {
  lang: Lang;
  characters: Character[];
  relicSets: RelicSet[];
  lightCones: LightCone[];
  fetchedAt: number;
  origin: 'github' | 'api';
}

export const PATHS: Record<string, Localized> = {
  Warrior: { pt: 'Destruição', en: 'Destruction' },
  Rogue: { pt: 'Caça', en: 'The Hunt' },
  Mage: { pt: 'Erudição', en: 'Erudition' },
  Shaman: { pt: 'Harmonia', en: 'Harmony' },
  Warlock: { pt: 'Inexistência', en: 'Nihility' },
  Knight: { pt: 'Preservação', en: 'Preservation' },
  Priest: { pt: 'Abundância', en: 'Abundance' },
  Memory: { pt: 'Lembrança', en: 'Remembrance' },
  Elation: { pt: 'Euforia', en: 'Elation' },
};
export const PATH_ICON: Record<string, string> = {
  Warrior: 'Destruction', Rogue: 'Hunt', Mage: 'Erudition', Shaman: 'Harmony', Warlock: 'Nihility',
  Knight: 'Preservation', Priest: 'Abundance', Memory: 'Remembrance', Elation: 'Elation',
};
export const ELEMENTS: Record<string, { label: Localized; color: string }> = {
  Physical: { label: { pt: 'Físico', en: 'Physical' }, color: '#d9d9d9' },
  Fire: { label: { pt: 'Fogo', en: 'Fire' }, color: '#f84f36' },
  Ice: { label: { pt: 'Gelo', en: 'Ice' }, color: '#47c7fd' },
  Thunder: { label: { pt: 'Raio', en: 'Lightning' }, color: '#b19cff' },
  Wind: { label: { pt: 'Vento', en: 'Wind' }, color: '#00e08c' },
  Quantum: { label: { pt: 'Quântico', en: 'Quantum' }, color: '#7b84ff' },
  Imaginary: { label: { pt: 'Imaginário', en: 'Imaginary' }, color: '#f4d258' },
};

const TTL = 1000 * 60 * 60 * 12; // 12h de cache

type RawMap = Record<string, any>;

async function getJson(url: string): Promise<any> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.json();
}

interface Raw {
  characters: RawMap; charactersEn: RawMap; relicSets: RawMap; relicSetsEn: RawMap; lightCones?: RawMap;
}

function build(raw: Raw, lang: Lang, origin: GameData['origin']): GameData {
  const tb = lang === 'pt' ? 'Desbravador(a)' : 'Trailblazer';
  const pathName = (p: string) => PATHS[p]?.[lang] ?? p;
  const characters: Character[] = Object.values(raw.charactersEn)
    .filter((c: any) => !(c.id.startsWith('80') && Number(c.id) % 2 === 0)) // um Desbravador por caminho
    .map((c: any) => {
      const loc = raw.characters[c.id] ?? c;
      const isTb = String(c.name).includes('{NICKNAME}');
      return {
        id: c.id,
        name: isTb ? `${tb} • ${pathName(c.path)}` : loc.name,
        nameEn: isTb ? `Trailblazer ${PATHS[c.path]?.en ?? c.path}` : c.name,
        rarity: c.rarity,
        path: c.path,
        element: c.element,
        icon: c.icon,
        preview: c.preview,
        portrait: c.portrait,
      };
    })
    .sort((a, b) => {
      const isTb = (c: Character) => (c.id.startsWith('80') ? 1 : 0); // Desbravador por último
      return isTb(a) - isTb(b) || Number(b.id) - Number(a.id);
    });

  const relicSets: RelicSet[] = Object.values(raw.relicSetsEn).map((s: any) => {
    const loc = raw.relicSets[s.id] ?? s;
    return { id: s.id, name: loc.name, nameEn: s.name, desc: loc.desc ?? s.desc ?? [], icon: s.icon, planar: Number(s.id) >= 300 };
  });

  const lightCones: LightCone[] = Object.values(raw.lightCones ?? {}).map((l: any) => ({
    id: l.id, name: l.name, rarity: l.rarity, path: l.path, icon: l.icon,
  }));
  return { lang, characters, relicSets, lightCones, fetchedAt: Date.now(), origin };
}

async function fromGithub(lang: Lang): Promise<GameData> {
  const base = `${RES_BASE}index_new/`;
  const [characters, charactersEn, relicSets, relicSetsEn, lightCones] = await Promise.all([
    getJson(`${base}${lang}/characters.json`),
    lang === 'en' ? null : getJson(`${base}en/characters.json`),
    getJson(`${base}${lang}/relic_sets.json`),
    lang === 'en' ? null : getJson(`${base}en/relic_sets.json`),
    getJson(`${base}${lang}/light_cones.json`).catch(() => ({})),
  ]);
  return build({
    characters, charactersEn: charactersEn ?? characters, relicSets, relicSetsEn: relicSetsEn ?? relicSets, lightCones,
  }, lang, 'github');
}

async function fromApi(apiUrl: string, lang: Lang): Promise<GameData> {
  const d = await getJson(`${apiUrl.replace(/\/$/, '')}/api/game-data?lang=${lang}`);
  return build(d, lang, 'api');
}

export async function loadGameData(lang: Lang, apiUrl: string, force = false): Promise<GameData> {
  const key = `gamedata.v2.${lang}`;
  const cached = load<GameData | null>(key, null);
  if (!force && cached && Date.now() - cached.fetchedAt < TTL) return cached;
  try {
    const data = await fromGithub(lang);
    save(key, data);
    return data;
  } catch (e) {
    if (apiUrl) {
      try {
        const data = await fromApi(apiUrl, lang);
        save(key, data);
        return data;
      } catch {
        /* cai para o cache */
      }
    }
    if (cached) return cached;
    throw e;
  }
}
