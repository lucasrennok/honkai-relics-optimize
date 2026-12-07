import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TtlCache } from '../cache';

@Injectable()
export class ProfileService {
  private cache = new TtlCache<unknown>(1000 * 60 * 5); // 5 min: evita bater na API toda hora

  /** Busca a vitrine do jogador na API do Mihomo (resolve o problema de CORS do navegador). */
  async getProfile(uid: string, lang = 'en') {
    if (!/^\d{9,10}$/.test(uid)) throw new BadRequestException('UID inválida');
    const key = `${uid}:${lang}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const r = await fetch(`https://api.mihomo.me/sr_info_parsed/${uid}?lang=${encodeURIComponent(lang)}`, {
      headers: { 'User-Agent': 'honkairelics/1.0' },
    });
    if (r.status === 404 || r.status === 400) throw new NotFoundException('UID não encontrada ou vitrine privada');
    if (!r.ok) throw new BadGatewayException(`Mihomo respondeu ${r.status}`);
    const json = await r.json();
    this.cache.set(key, json);
    return json;
  }
}
