import { Injectable } from '@nestjs/common';
import type { AgentId } from '@multi-agent-lab/shared';
import { AgentRegistry } from '../agents/agent-registry.service.js';
import type { AgentRouter } from './agent-router.js';

@Injectable()
export class KeywordAgentRouter implements AgentRouter {
  constructor(private readonly agentRegistry: AgentRegistry) {}

  async select(query: string): Promise<AgentId[]> {
    return this.agentRegistry.findMatching(query).map((agent) => agent.id);
  }
}
