import type {
  AgentId,
  AgentInfo,
  AgentRequest,
  AgentResponse,
} from '@multi-agent-lab/shared';

export interface Agent {
  readonly id: AgentId;
  readonly name: string;
  readonly description: string;
  readonly keywords: readonly string[];
  matches(query: string): boolean;
  execute(request: AgentRequest): Promise<AgentResponse>;
  toInfo(): AgentInfo;
}
