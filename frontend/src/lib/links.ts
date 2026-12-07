import type { Character } from './gameData';

const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[•&.']/g, ' ').trim().replace(/\s+/g, '-');

/** Links externos para guias e ferramentas de Honkai: Star Rail */
export function characterLinks(c: Character, prydwenSlug?: string) {
  const en = c.nameEn;
  return [
    { label: 'Prydwen', url: `https://www.prydwen.gg/star-rail/characters/${prydwenSlug ?? slug(en)}` },
    { label: 'Mobalytics', url: `https://mobalytics.gg/hsr/characters/${slug(en)}` },
    { label: 'Fandom Wiki', url: `https://honkai-star-rail.fandom.com/wiki/${encodeURIComponent(en.replace(/ /g, '_'))}` },
    { label: 'HoYoLAB Wiki', url: `https://wiki.hoyolab.com/pc/hsr/search?keyword=${encodeURIComponent(en)}` },
    { label: 'Fribbels Optimizer', url: 'https://fribbels.github.io/hsr-optimizer' },
  ];
}

export const setLinks = (nameEn: string) => [
  { label: 'Fandom Wiki', url: `https://honkai-star-rail.fandom.com/wiki/${encodeURIComponent(nameEn.replace(/ /g, '_'))}` },
  { label: 'Prydwen (sets)', url: 'https://www.prydwen.gg/star-rail/guides/relic-sets' },
];
