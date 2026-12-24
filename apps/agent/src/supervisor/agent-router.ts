import type { AgentId } from '@multi-agent-lab/shared';

export const AGENT_ROUTER = Symbol('AGENT_ROUTER');

export interface AgentRouter {
  select(query: string): Promise<AgentId[]>;
}
