import { Injectable } from '@nestjs/common';
import type { AgentId } from '@multi-agent-lab/shared';
import { AgentRegistry } from '../agents/agent-registry.service.js';
import type { AgentRouter } from './agent-router.js';

/** 질의 키워드로 Agent를 고른다. 이후 LLM 라우터로 교체할 수 있는 현재 구현체이다. */
@Injectable()
export class KeywordAgentRouter implements AgentRouter {
  constructor(private readonly agentRegistry: AgentRegistry) {}

  async select(query: string): Promise<AgentId[]> {
    return this.agentRegistry.findMatching(query).map((agent) => agent.id);
  }
}
