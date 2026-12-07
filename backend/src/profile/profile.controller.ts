import { Controller, Get, Param, Query } from '@nestjs/common';
import { ProfileService } from './profile.service';

@Controller('api/profile')
export class ProfileController {
  constructor(private readonly service: ProfileService) {}

  @Get(':uid')
  get(@Param('uid') uid: string, @Query('lang') lang?: string) {
    return this.service.getProfile(uid, lang);
  }
}
