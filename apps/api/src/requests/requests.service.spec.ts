import { RequestsService } from './requests.service.js';
import { HistoryService } from './history.service.js';
import type { AgentClientService } from '../agent-client/agent-client.service.js';
import type { SupervisorResponse } from '@multi-agent-lab/shared';

describe('RequestsService', () => {
  it('stores successful executions in history', async () => {
    const result: SupervisorResponse = {
      requestId: 'req-1',
      query: '주문 조회',
      selectedAgents: ['order'],
      agentResults: [],
      summary: 'OrderAgent가 요청을 처리했습니다.',
      status: 'success',
      startedAt: '2026-12-24T00:00:00.000Z',
      completedAt: '2026-12-24T00:00:01.000Z',
    };

    const agentClient = {
      execute: async () => result,
    } as unknown as AgentClientService;

    const historyService = new HistoryService();
    const requestsService = new RequestsService(agentClient, historyService);

    await expect(requestsService.execute({ query: '주문 조회' })).resolves.toEqual(
      result,
    );
    expect(requestsService.listHistory()).toHaveLength(1);
    expect(requestsService.listHistory()[0]?.requestId).toBe('req-1');
  });
});
