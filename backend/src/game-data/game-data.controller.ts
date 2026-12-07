import { Controller, Get, Query } from '@nestjs/common';
import { GameDataService } from './game-data.service';

@Controller('api/game-data')
export class GameDataController {
  constructor(private readonly service: GameDataService) {}

  @Get()
  getAll(@Query('lang') lang?: string) {
    return this.service.getAll(lang);
  }
}
