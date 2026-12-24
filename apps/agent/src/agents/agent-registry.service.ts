import { Injectable } from '@nestjs/common';
import type { AgentId, AgentInfo } from '@multi-agent-lab/shared';
import type { Agent } from './agent.interface.js';

@Injectable()
export class AgentRegistry {
  private readonly agents = new Map<AgentId, Agent>();

  register(agent: Agent): void {
    this.agents.set(agent.id, agent);
  }

  get(agentId: AgentId): Agent | undefined {
    return this.agents.get(agentId);
  }

  list(): Agent[] {
    return [...this.agents.values()];
  }

  listInfo(): AgentInfo[] {
    return this.list().map((agent) => agent.toInfo());
  }

  findMatching(query: string): Agent[] {
    return this.list().filter((agent) => agent.matches(query));
  }
}
