import { Controller, Get } from '@nestjs/common';
import { BuildsService } from './builds.service';

@Controller('api/builds')
export class BuildsController {
  constructor(private readonly service: BuildsService) {}

  /** Builds no mesmo formato de shared/builds.json */
  @Get()
  get() {
    return this.service.get();
  }
}
