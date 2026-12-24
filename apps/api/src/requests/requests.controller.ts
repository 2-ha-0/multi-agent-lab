import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  supervisorRequestSchema,
  type AgentInfo,
  type ExecutionHistoryItem,
  type SupervisorRequestDto,
  type SupervisorResponse,
} from '@multi-agent-lab/shared';
import { AgentClientService } from '../agent-client/agent-client.service.js';
import { RequestsService } from './requests.service.js';

@Controller()
export class RequestsController {
  constructor(
    private readonly requestsService: RequestsService,
    private readonly agentClient: AgentClientService,
  ) {}

  @Post('requests')
  execute(
    @Body({ schema: supervisorRequestSchema }) body: SupervisorRequestDto,
  ): Promise<SupervisorResponse> {
    return this.requestsService.execute(body);
  }

  @Get('requests/history')
  listHistory(): ExecutionHistoryItem[] {
    return this.requestsService.listHistory();
  }

  @Get('agents')
  listAgents(): Promise<AgentInfo[]> {
    return this.agentClient.listAgents();
  }
}
