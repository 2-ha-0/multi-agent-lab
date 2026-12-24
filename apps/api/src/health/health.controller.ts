import { Controller, Get } from '@nestjs/common';
import type { HealthStatus } from '@multi-agent-lab/shared';
import { AgentClientService } from '../agent-client/agent-client.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly agentClient: AgentClientService) {}

  @Get()
  async getHealth(): Promise<HealthStatus> {
    const agentServerUp = await this.agentClient.isHealthy();

    return {
      status: agentServerUp ? 'ok' : 'degraded',
      service: 'api',
      agentServer: agentServerUp ? 'ok' : 'down',
    };
  }
}
