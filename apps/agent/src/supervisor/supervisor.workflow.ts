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

/** LangGraph로 Supervisor → Agent → Aggregate 흐름을 실행한다. */
@Injectable()
export class SupervisorWorkflow {
  private compiledGraph?: ReturnType<SupervisorWorkflow['buildGraph']>;
  private compiledAgentKey = '';

  constructor(
    private readonly agentRegistry: AgentRegistry,
    private readonly orchestrator: AgentOrchestrator,
    // 인터페이스는 컴파일 후 사라지므로 AGENT_ROUTER 토큰으로 구현체를 주입받는다.
    // 실제 실행 객체는 모듈에 연결된 KeywordAgentRouter이다.
    @Inject(AGENT_ROUTER) private readonly agentRouter: AgentRouter,
    @Optional()
    @Inject(WORKFLOW_CHECKPOINTER)
    private readonly checkpointer?: BaseCheckpointSaver,
  ) {}

  /** 요청 1건을 그래프에 넣고, 끝난 뒤의 최종 응답을 반환한다. */
  async invoke(request: SupervisorRequest): Promise<SupervisorResponse> {
    const requestId = randomUUID();
    const startedAt = new Date().toISOString();
    const graph = this.getGraph();

    // 초기 상태를 넣고 START부터 END까지 실행한다. thread_id는 체크포인트 구분용이다.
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

  /** 등록된 Agent 목록이 같으면 컴파일된 그래프를 재사용한다. */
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

  /**
   * 그래프 설계도.
   * START → supervisor → (선택된 Agent들) → aggregate → END
   */
  private buildGraph() {
    const graph = new StateGraph(SupervisorState)
      // 노드 = 상태를 읽고 일부 필드만 갱신하는 작업 단계
      .addNode(SUPERVISOR_NODE, (state) => this.runSupervisor(state))
      .addNode(AGGREGATE_NODE, (state) => this.runAggregate(state))
      .addNode('order', (state) => this.runAgentNode('order', state))
      .addNode('forecast', (state) => this.runAgentNode('forecast', state))
      .addNode('excel', (state) => this.runAgentNode('excel', state))
      // 고정 엣지: 항상 다음 노드로 이동
      .addEdge(START, SUPERVISOR_NODE)
      // 조건부 엣지: routeAfterSupervisor()가 다음에 갈 노드 이름을 반환
      .addConditionalEdges(
        SUPERVISOR_NODE,
        (state) => this.routeAfterSupervisor(state),
        [...AGENT_IDS, AGGREGATE_NODE], // 이동 가능한 후보
      )
      .addEdge('order', AGGREGATE_NODE)
      .addEdge('forecast', AGGREGATE_NODE)
      .addEdge('excel', AGGREGATE_NODE)
      .addEdge(AGGREGATE_NODE, END);

    return graph.compile(
      this.checkpointer ? { checkpointer: this.checkpointer } : {},
    );
  }

  /** 1단계: 질의를 보고 실행할 Agent를 고른다. */
  private async runSupervisor(
    state: SupervisorGraphState,
  ): Promise<Partial<SupervisorGraphState>> {
    const selectedAgents = await this.agentRouter.select(state.query);

    return {
      selectedAgents,
      status: selectedAgents.length === 0 ? 'unmatched' : 'running',
    };
  }

  /** supervisor 다음에 실행할 노드. 여러 Agent면 배열로 반환되어 병렬 실행된다. */
  private routeAfterSupervisor(
    state: SupervisorGraphState,
  ): Array<AgentId | typeof AGGREGATE_NODE> {
    if (state.selectedAgents.length === 0) {
      return [AGGREGATE_NODE];
    }

    return state.selectedAgents;
  }

  /** 2단계: 선택된 Agent 하나를 실행하고 결과 1건만 상태에 남긴다. */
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

    // 여러 Agent가 동시에 끝나면 supervisor.state.ts의 reducer가 결과를 이어 붙인다.
    return {
      agentResults: [result],
    };
  }

  /** 3단계: Agent 결과를 모아 최종 status/summary/response를 만든다. */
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

    // 선택 순서대로 결과를 정렬한다. 하나라도 실패하면 전체 실패로 본다.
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
