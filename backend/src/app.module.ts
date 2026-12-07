import { Controller, Get, Module } from '@nestjs/common';
import { BuildsModule } from './builds/builds.module';
import { GameDataModule } from './game-data/game-data.module';
import { ProfileModule } from './profile/profile.module';
import { RecommendationsController } from './recommendations/recommendations.controller';

@Controller('api/health')
class HealthController {
  @Get()
  health() {
    return { ok: true, time: new Date().toISOString() };
  }
}

@Module({
  imports: [GameDataModule, ProfileModule, BuildsModule],
  controllers: [HealthController, RecommendationsController],
})
export class AppModule {}
