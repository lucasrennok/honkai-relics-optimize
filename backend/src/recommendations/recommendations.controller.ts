import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Mesmo arquivo usado pelo frontend: shared/recommendations.json
const FILE = join(__dirname, '..', '..', '..', 'shared', 'recommendations.json');

@Controller('api/recommendations')
export class RecommendationsController {
  private read() {
    return JSON.parse(readFileSync(FILE, 'utf8')) as { characters: Record<string, unknown> };
  }

  @Get()
  all() {
    return this.read();
  }

  @Get(':charId')
  one(@Param('charId') charId: string) {
    const rec = this.read().characters[charId];
    if (!rec) throw new NotFoundException('Sem recomendação curada para este personagem');
    return rec;
  }
}
