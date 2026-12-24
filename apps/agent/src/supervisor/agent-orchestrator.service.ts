import { Injectable } from '@nestjs/common';
import type { AgentRequest, AgentResponse } from '@multi-agent-lab/shared';
import type { Agent } from '../agents/agent.interface.js';

@Injectable()
export class AgentOrchestrator {
  async run(agents: Agent[], request: AgentRequest): Promise<AgentResponse[]> {
    return Promise.all(agents.map((agent) => this.runOne(agent, request)));
  }

  async runOne(agent: Agent, request: AgentRequest): Promise<AgentResponse> {
    try {
      return await agent.execute(request);
    } catch (error) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';

      return {
        requestId: request.requestId,
        agentId: agent.id,
        agentName: agent.name,
        status: 'failed',
        summary: `${agent.name} 실행에 실패했습니다.`,
        data: { error: message },
        executedAt: new Date().toISOString(),
      };
    }
  }
}
