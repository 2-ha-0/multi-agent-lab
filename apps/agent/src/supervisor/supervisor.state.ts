import {
  END,
  ReducedValue,
  START,
  StateSchema,
} from '@langchain/langgraph';
import {
  AGENT_IDS,
  type AgentId,
  type AgentResponse,
  type ExecutionStatus,
  type SupervisorResponse,
} from '@multi-agent-lab/shared';
import { z } from 'zod';

export const SUPERVISOR_NODE = 'supervisor';
export const AGGREGATE_NODE = 'aggregate';

export const WORKFLOW_STATUSES = [
  'pending',
  'running',
  'success',
  'failed',
  'unmatched',
] as const;

export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

const agentResponseSchema = z.object({
  requestId: z.string(),
  agentId: z.enum(AGENT_IDS),
  agentName: z.string(),
  status: z.enum(['success', 'failed']),
  summary: z.string(),
  data: z.record(z.string(), z.unknown()),
  executedAt: z.string(),
});

const supervisorResponseSchema = z.object({
  requestId: z.string(),
  query: z.string(),
  selectedAgents: z.array(z.enum(AGENT_IDS)),
  agentResults: z.array(agentResponseSchema),
  summary: z.string(),
  status: z.enum(['success', 'failed', 'unmatched']),
  startedAt: z.string(),
  completedAt: z.string(),
});

export const SupervisorState = new StateSchema({
  requestId: z.string().default(''),
  query: z.string().default(''),
  selectedAgents: z.array(z.enum(AGENT_IDS)).default(() => []),
  agentResults: new ReducedValue(
    z.array(agentResponseSchema).default(() => []),
    {
      reducer: (left: AgentResponse[], right: AgentResponse[]) =>
        left.concat(right),
    },
  ),
  status: z.enum(WORKFLOW_STATUSES).default('pending'),
  summary: z.string().default(''),
  startedAt: z.string().default(''),
  completedAt: z.string().default(''),
  response: supervisorResponseSchema.nullable().default(null),
});

export type SupervisorGraphState = {
  requestId: string;
  query: string;
  selectedAgents: AgentId[];
  agentResults: AgentResponse[];
  status: WorkflowStatus;
  summary: string;
  startedAt: string;
  completedAt: string;
  response: SupervisorResponse | null;
};

export function toSupervisorResponse(
  state: SupervisorGraphState,
): SupervisorResponse {
  if (!state.response) {
    throw new Error('Supervisor workflow finished without a response.');
  }

  return state.response;
}

export function buildSupervisorResponse(
  state: SupervisorGraphState,
  status: ExecutionStatus,
  summary: string,
  agentResults: AgentResponse[],
): SupervisorResponse {
  return {
    requestId: state.requestId,
    query: state.query,
    selectedAgents: state.selectedAgents,
    agentResults,
    summary,
    status,
    startedAt: state.startedAt,
    completedAt: new Date().toISOString(),
  };
}

export { END, START };
