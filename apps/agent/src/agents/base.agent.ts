import type {
  AgentId,
  AgentInfo,
  AgentRequest,
  AgentResponse,
} from '@multi-agent-lab/shared';
import type { Agent } from './agent.interface.js';
import { matchesKeywords, simulateWork } from './agent.utils.js';

export abstract class BaseAgent implements Agent {
  abstract readonly id: AgentId;
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly keywords: readonly string[];

  matches(query: string): boolean {
    return matchesKeywords(query, this.keywords);
  }

  toInfo(): AgentInfo {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      keywords: [...this.keywords],
    };
  }

  async execute(request: AgentRequest): Promise<AgentResponse> {
    await simulateWork();

    return {
      requestId: request.requestId,
      agentId: this.id,
      agentName: this.name,
      status: 'success',
      summary: this.buildSummary(request.query),
      data: this.buildData(request.query),
      executedAt: new Date().toISOString(),
    };
  }

  protected abstract buildSummary(query: string): string;
  protected abstract buildData(query: string): Record<string, unknown>;
}
