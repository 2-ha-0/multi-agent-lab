import { Injectable } from '@nestjs/common';
import type {
  ExecutionHistoryItem,
  SupervisorRequest,
  SupervisorResponse,
} from '@multi-agent-lab/shared';
import { AgentClientService } from '../agent-client/agent-client.service.js';
import { HistoryService } from './history.service.js';

@Injectable()
export class RequestsService {
  constructor(
    private readonly agentClient: AgentClientService,
    private readonly historyService: HistoryService,
  ) {}

  async execute(request: SupervisorRequest): Promise<SupervisorResponse> {
    const result = await this.agentClient.execute(request);

    this.historyService.add({
      requestId: result.requestId,
      query: result.query,
      selectedAgents: result.selectedAgents,
      status: result.status,
      summary: result.summary,
      createdAt: result.completedAt,
      result,
    });

    return result;
  }

  listHistory(): ExecutionHistoryItem[] {
    return this.historyService.list();
  }
}
