import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AgentInfo,
  SupervisorRequest,
  SupervisorResponse,
} from '@multi-agent-lab/shared';

@Injectable()
export class AgentClientService {
  constructor(private readonly configService: ConfigService) {}

  async execute(request: SupervisorRequest): Promise<SupervisorResponse> {
    return this.request<SupervisorResponse>('/supervisor/execute', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async listAgents(): Promise<AgentInfo[]> {
    return this.request<AgentInfo[]>('/agents');
  }

  async isHealthy(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }

  private get baseUrl(): string {
    return (
      this.configService.get<string>('AGENT_SERVER_URL') ??
      'http://localhost:3002'
    );
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;

    const headers = new Headers(init?.headers);
    headers.set('Content-Type', 'application/json');

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
      });
    } catch {
      throw new ServiceUnavailableException(
        'Agent 서버에 연결할 수 없습니다. Agent 서버가 실행 중인지 확인해 주세요.',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        `Agent 서버 요청이 실패했습니다. (${response.status})`,
      );
    }

    return (await response.json()) as T;
  }
}
