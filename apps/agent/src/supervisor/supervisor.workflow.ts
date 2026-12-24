import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  END,
  START,
  StateGraph,
  type BaseCheckpointSaver,
} from '@langchain/langgraph';
import {
  AGENT_IDS,
  type AgentId,
  type SupervisorRequest,
  type SupervisorResponse,
} from '@multi-agent-lab/shared';
import { randomUUID } from 'node:crypto';
import { AgentRegistry } from '../agents/agent-registry.service.js';
import { AGENT_ROUTER, type AgentRouter } from './agent-router.js';
import { AgentOrchestrator } from './agent-orchestrator.service.js';
import {
  AGGREGATE_NODE,
  SUPERVISOR_NODE,
  SupervisorState,
  buildSupervisorResponse,
  toSupervisorResponse,
  type SupervisorGraphState,
} from './supervisor.state.js';

export const WORKFLOW_CHECKPOINTER = Symbol('WORKFLOW_CHECKPOINTER');

@Injectable()
export class SupervisorWorkflow {
  private compiledGraph?: ReturnType<SupervisorWorkflow['buildGraph']>;
  private compiledAgentKey = '';

  constructor(
    private readonly agentRegistry: AgentRegistry,
    private readonly orchestrator: AgentOrchestrator,
    @Inject(AGENT_ROUTER) private readonly agentRouter: AgentRouter,
    @Optional()
    @Inject(WORKFLOW_CHECKPOINTER)
    private readonly checkpointer?: BaseCheckpointSaver,
  ) {}

  async invoke(request: SupervisorRequest): Promise<SupervisorResponse> {
    const requestId = randomUUID();
    const startedAt = new Date().toISOString();
    const graph = this.getGraph();

    const finalState = (await graph.invoke(
      {
        requestId,
        query: request.query,
        selectedAgents: [],
        agentResults: [],
        status: 'pending',
        summary: '',
        startedAt,
        completedAt: '',
        response: null,
      },
      {
        configurable: {
          thread_id: requestId,
        },
      },
    )) as SupervisorGraphState;

    return toSupervisorResponse(finalState);
  }

  private getGraph(): ReturnType<SupervisorWorkflow['buildGraph']> {
    const agentKey = this.agentRegistry
      .list()
      .map((agent) => agent.id)
      .join(',');

    if (!this.compiledGraph || this.compiledAgentKey !== agentKey) {
      this.compiledGraph = this.buildGraph();
      this.compiledAgentKey = agentKey;
    }

    return this.compiledGraph;
  }

  private buildGraph() {
    const graph = new StateGraph(SupervisorState)
      .addNode(SUPERVISOR_NODE, (state) => this.runSupervisor(state))
      .addNode(AGGREGATE_NODE, (state) => this.runAggregate(state))
      .addNode('order', (state) => this.runAgentNode('order', state))
      .addNode('forecast', (state) => this.runAgentNode('forecast', state))
      .addNode('excel', (state) => this.runAgentNode('excel', state))
      .addEdge(START, SUPERVISOR_NODE)
      .addConditionalEdges(
        SUPERVISOR_NODE,
        (state) => this.routeAfterSupervisor(state),
        [...AGENT_IDS, AGGREGATE_NODE],
      )
      .addEdge('order', AGGREGATE_NODE)
      .addEdge('forecast', AGGREGATE_NODE)
      .addEdge('excel', AGGREGATE_NODE)
      .addEdge(AGGREGATE_NODE, END);

    return graph.compile(
      this.checkpointer ? { checkpointer: this.checkpointer } : {},
    );
  }

  private async runSupervisor(
    state: SupervisorGraphState,
  ): Promise<Partial<SupervisorGraphState>> {
    const selectedAgents = await this.agentRouter.select(state.query);

    return {
      selectedAgents,
      status: selectedAgents.length === 0 ? 'unmatched' : 'running',
    };
  }

  private routeAfterSupervisor(
    state: SupervisorGraphState,
  ): Array<AgentId | typeof AGGREGATE_NODE> {
    if (state.selectedAgents.length === 0) {
      return [AGGREGATE_NODE];
    }

    return state.selectedAgents;
  }

  private async runAgentNode(
    agentId: AgentId,
    state: SupervisorGraphState,
  ): Promise<Partial<SupervisorGraphState>> {
    const agent = this.agentRegistry.get(agentId);

    if (!agent) {
      return {
        agentResults: [
          {
            requestId: state.requestId,
            agentId,
            agentName: agentId,
            status: 'failed',
            summary: `${agentId} Agent를 찾을 수 없습니다.`,
            data: { error: 'AGENT_NOT_FOUND' },
            executedAt: new Date().toISOString(),
          },
        ],
      };
    }

    const result = await this.orchestrator.runOne(agent, {
      requestId: state.requestId,
      query: state.query,
    });

    return {
      agentResults: [result],
    };
  }

  private runAggregate(
    state: SupervisorGraphState,
  ): Partial<SupervisorGraphState> {
    if (state.selectedAgents.length === 0) {
      const response = buildSupervisorResponse(
        state,
        'unmatched',
        '요청과 일치하는 Agent가 없습니다. 주문, 예측, 엑셀 관련 키워드를 포함해 주세요.',
        [],
      );

      return {
        status: 'unmatched',
        summary: response.summary,
        completedAt: response.completedAt,
        response,
      };
    }

    const orderedResults = state.selectedAgents
      .map((agentId) =>
        state.agentResults.find((result) => result.agentId === agentId),
      )
      .filter((result) => result !== undefined);
    const failedCount = orderedResults.filter(
      (result) => result.status === 'failed',
    ).length;
    const status = failedCount > 0 ? 'failed' : 'success';
    const summary = this.buildSummary(orderedResults, failedCount);
    const response = buildSupervisorResponse(
      state,
      status,
      summary,
      orderedResults,
    );

    return {
      status,
      summary,
      completedAt: response.completedAt,
      response,
    };
  }

  private buildSummary(
    agentResults: SupervisorResponse['agentResults'],
    failedCount: number,
  ): string {
    const agentNames = agentResults.map((result) => result.agentName).join(', ');

    if (failedCount > 0) {
      return `${agentNames} 실행 중 ${failedCount}건이 실패했습니다.`;
    }

    return `${agentNames}가 요청을 처리했습니다.`;
  }
}
