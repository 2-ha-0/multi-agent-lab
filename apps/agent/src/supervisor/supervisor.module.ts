import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module.js';
import { AgentOrchestrator } from './agent-orchestrator.service.js';
import { SupervisorController } from './supervisor.controller.js';
import { SupervisorService } from './supervisor.service.js';

@Module({
  imports: [AgentsModule],
  controllers: [SupervisorController],
  providers: [SupervisorService, AgentOrchestrator],
})
export class SupervisorModule {}
