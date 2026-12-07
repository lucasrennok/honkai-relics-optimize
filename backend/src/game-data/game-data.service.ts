import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { TtlCache } from '../cache';

const RES = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new';
const LANGS = new Set(['pt', 'en', 'es', 'cn', 'jp', 'kr', 'fr', 'de', 'ru']);

@Injectable()
export class GameDataService {
  private readonly log = new Logger(GameDataService.name);
  private cache = new TtlCache<unknown>(1000 * 60 * 60 * 6); // 6h

  private async get(lang: string, file: string) {
    const key = `${lang}/${file}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const r = await fetch(`${RES}/${key}.json`);
    if (!r.ok) throw new BadGatewayException(`StarRailRes respondeu ${r.status} para ${key}`);
    const json = await r.json();
    this.cache.set(key, json);
    return json;
  }

  /** Personagens e sets de relíquias no idioma pedido + inglês (para links e busca). */
  async getAll(lang = 'pt') {
    const l = LANGS.has(lang) ? lang : 'en';
    this.log.log(`game-data lang=${l}`);
    const [characters, charactersEn, relicSets, relicSetsEn, lightCones] = await Promise.all([
      this.get(l, 'characters'),
      this.get('en', 'characters'),
      this.get(l, 'relic_sets'),
      this.get('en', 'relic_sets'),
      this.get(l, 'light_cones'),
    ]);
    return { characters, charactersEn, relicSets, relicSetsEn, lightCones };
  }
}
