import { getSettings, load, save } from './storage';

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

export interface GameData {
  characters: Character[];
  relicSets: RelicSet[];
  fetchedAt: number;
  origin: 'github' | 'api';
}

export const PATHS: Record<string, string> = {
  Warrior: 'Destruição', Rogue: 'Caça', Mage: 'Erudição', Shaman: 'Harmonia', Warlock: 'Inexistência',
  Knight: 'Preservação', Priest: 'Abundância', Memory: 'Lembrança', Elation: 'Euforia',
};
export const PATH_ICON: Record<string, string> = {
  Warrior: 'Destruction', Rogue: 'Hunt', Mage: 'Erudition', Shaman: 'Harmony', Warlock: 'Nihility',
  Knight: 'Preservation', Priest: 'Abundance', Memory: 'Remembrance', Elation: 'Elation',
};
export const ELEMENTS: Record<string, { label: string; color: string }> = {
  Physical: { label: 'Físico', color: '#d9d9d9' },
  Fire: { label: 'Fogo', color: '#f84f36' },
  Ice: { label: 'Gelo', color: '#47c7fd' },
  Thunder: { label: 'Raio', color: '#b19cff' },
  Wind: { label: 'Vento', color: '#00e08c' },
  Quantum: { label: 'Quântico', color: '#7b84ff' },
  Imaginary: { label: 'Imaginário', color: '#f4d258' },
};

const TTL = 1000 * 60 * 60 * 12; // 12h de cache

type RawMap = Record<string, any>;

async function getJson(url: string): Promise<any> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.json();
}

function build(charsLang: RawMap, charsEn: RawMap, setsLang: RawMap, setsEn: RawMap, origin: GameData['origin']): GameData {
  const characters: Character[] = Object.values(charsEn)
    .filter((c: any) => !(c.id.startsWith('80') && Number(c.id) % 2 === 0)) // um Desbravador por caminho
    .map((c: any) => {
      const loc = charsLang[c.id] ?? c;
      const isTb = String(c.name).includes('{NICKNAME}');
      const tbName = `Desbravador(a) • ${PATHS[c.path] ?? c.path}`;
      return {
        id: c.id,
        name: isTb ? tbName : loc.name,
        nameEn: isTb ? `Trailblazer ${c.path}` : c.name,
        rarity: c.rarity,
        path: c.path,
        element: c.element,
        icon: c.icon,
        preview: c.preview,
        portrait: c.portrait,
      };
    })
    .sort((a, b) => {
      const tb = (c: Character) => (c.id.startsWith('80') ? 1 : 0); // Desbravador por último
      return tb(a) - tb(b) || Number(b.id) - Number(a.id);
    });

  const relicSets: RelicSet[] = Object.values(setsEn).map((s: any) => {
    const loc = setsLang[s.id] ?? s;
    return {
      id: s.id,
      name: loc.name,
      nameEn: s.name,
      desc: loc.desc ?? s.desc ?? [],
      icon: s.icon,
      planar: Number(s.id) >= 300,
    };
  });
  return { characters, relicSets, fetchedAt: Date.now(), origin };
}

async function fromGithub(lang: string): Promise<GameData> {
  const base = `${RES_BASE}index_new/`;
  const [cl, ce, sl, se] = await Promise.all([
    getJson(`${base}${lang}/characters.json`),
    lang === 'en' ? Promise.resolve(null) : getJson(`${base}en/characters.json`),
    getJson(`${base}${lang}/relic_sets.json`),
    lang === 'en' ? Promise.resolve(null) : getJson(`${base}en/relic_sets.json`),
  ]);
  return build(cl, ce ?? cl, sl, se ?? sl, 'github');
}

async function fromApi(apiUrl: string, lang: string): Promise<GameData> {
  const d = await getJson(`${apiUrl.replace(/\/$/, '')}/api/game-data?lang=${lang}`);
  return build(d.characters, d.charactersEn, d.relicSets, d.relicSetsEn, 'api');
}

export async function loadGameData(force = false): Promise<GameData> {
  const { apiUrl, lang } = getSettings();
  const key = `gamedata.${lang}`;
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
