export const AGENT_IDS = ['order', 'forecast', 'excel'] as const;

export type AgentId = (typeof AGENT_IDS)[number];

export type ExecutionStatus = 'success' | 'failed' | 'unmatched';

export type AgentRunStatus = 'success' | 'failed';

export interface AgentInfo {
  id: AgentId;
  name: string;
  description: string;
  keywords: string[];
}

export interface AgentRequest {
  requestId: string;
  query: string;
}

export interface AgentResponse {
  requestId: string;
  agentId: AgentId;
  agentName: string;
  status: AgentRunStatus;
  summary: string;
  data: Record<string, unknown>;
  executedAt: string;
}

export interface SupervisorRequest {
  query: string;
}

export interface SupervisorResponse {
  requestId: string;
  query: string;
  selectedAgents: AgentId[];
  agentResults: AgentResponse[];
  summary: string;
  status: ExecutionStatus;
  startedAt: string;
  completedAt: string;
}

export interface ExecutionHistoryItem {
  requestId: string;
  query: string;
  selectedAgents: AgentId[];
  status: ExecutionStatus;
  summary: string;
  createdAt: string;
  result: SupervisorResponse;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  agentServer?: 'ok' | 'down';
}
