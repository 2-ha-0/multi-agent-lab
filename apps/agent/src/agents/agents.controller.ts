import { Controller, Get } from '@nestjs/common';
import type { AgentInfo } from '@multi-agent-lab/shared';
import { AgentRegistry } from './agent-registry.service.js';

@Controller('agents')
export class AgentsController {
  constructor(private readonly agentRegistry: AgentRegistry) {}

  @Get()
  listAgents(): AgentInfo[] {
    return this.agentRegistry.listInfo();
  }
}
