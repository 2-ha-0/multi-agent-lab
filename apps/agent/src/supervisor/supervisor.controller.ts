import { Body, Controller, Post } from '@nestjs/common';
import {
  supervisorRequestSchema,
  type SupervisorRequestDto,
  type SupervisorResponse,
} from '@multi-agent-lab/shared';
import { SupervisorService } from './supervisor.service.js';

@Controller('supervisor')
export class SupervisorController {
  constructor(private readonly supervisorService: SupervisorService) {}

  @Post('execute')
  execute(
    @Body({ schema: supervisorRequestSchema }) body: SupervisorRequestDto,
  ): Promise<SupervisorResponse> {
    return this.supervisorService.handle(body);
  }
}
