import { Module } from '@nestjs/common';
import { AgentsModule } from '../agents/agents.module.js';
import { AGENT_ROUTER } from './agent-router.js';
import { AgentOrchestrator } from './agent-orchestrator.service.js';
import { KeywordAgentRouter } from './keyword-agent.router.js';
import { SupervisorController } from './supervisor.controller.js';
import { SupervisorService } from './supervisor.service.js';
import { SupervisorWorkflow } from './supervisor.workflow.js';

@Module({
  imports: [AgentsModule],
  controllers: [SupervisorController],
  providers: [
    SupervisorService,
    SupervisorWorkflow,
    AgentOrchestrator,
    KeywordAgentRouter,
    // 현재는 키워드 라우터를 연결한다. LLM 라우터로 바꿀 때는 여기 구현체만 교체한다.
    {
      provide: AGENT_ROUTER,
      useExisting: KeywordAgentRouter,
    },
  ],
})
export class SupervisorModule {}
