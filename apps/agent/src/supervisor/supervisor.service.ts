import { Injectable } from '@nestjs/common';
import type {
  SupervisorRequest,
  SupervisorResponse,
} from '@multi-agent-lab/shared';
import { randomUUID } from 'node:crypto';
import { AgentRegistry } from '../agents/agent-registry.service.js';
import { AgentOrchestrator } from './agent-orchestrator.service.js';

@Injectable()
export class SupervisorService {
  constructor(
    private readonly agentRegistry: AgentRegistry,
    private readonly orchestrator: AgentOrchestrator,
  ) {}

  async handle(request: SupervisorRequest): Promise<SupervisorResponse> {
    const requestId = randomUUID();
    const startedAt = new Date().toISOString();
    const selectedAgents = this.agentRegistry.findMatching(request.query);

    if (selectedAgents.length === 0) {
      return {
        requestId,
        query: request.query,
        selectedAgents: [],
        agentResults: [],
        summary:
          '요청과 일치하는 Agent가 없습니다. 주문, 예측, 엑셀 관련 키워드를 포함해 주세요.',
        status: 'unmatched',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const agentResults = await this.orchestrator.run(selectedAgents, {
      requestId,
      query: request.query,
    });
    const failedCount = agentResults.filter(
      (result) => result.status === 'failed',
    ).length;

    return {
      requestId,
      query: request.query,
      selectedAgents: selectedAgents.map((agent) => agent.id),
      agentResults,
      summary: this.buildSummary(agentResults, failedCount),
      status: failedCount > 0 ? 'failed' : 'success',
      startedAt,
      completedAt: new Date().toISOString(),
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
