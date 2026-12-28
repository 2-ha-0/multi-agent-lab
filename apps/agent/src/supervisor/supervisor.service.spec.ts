import { Test } from '@nestjs/testing';
import { AgentRegistry } from '../agents/agent-registry.service.js';
import { ExcelAgent } from '../agents/excel.agent.js';
import { ForecastAgent } from '../agents/forecast.agent.js';
import { OrderAgent } from '../agents/order.agent.js';
import { OrderDownloadService } from '../order-automation/order-download.service.js';
import { AGENT_ROUTER } from './agent-router.js';
import { AgentOrchestrator } from './agent-orchestrator.service.js';
import { KeywordAgentRouter } from './keyword-agent.router.js';
import { SupervisorService } from './supervisor.service.js';
import { SupervisorWorkflow } from './supervisor.workflow.js';

describe('SupervisorService', () => {
  let supervisorService: SupervisorService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        AgentRegistry,
        AgentOrchestrator,
        SupervisorWorkflow,
        SupervisorService,
        KeywordAgentRouter,
        {
          provide: AGENT_ROUTER,
          useExisting: KeywordAgentRouter,
        },
        OrderAgent,
        ForecastAgent,
        ExcelAgent,
        {
          provide: OrderDownloadService,
          useValue: { download: async () => [] },
        },
      ],
    }).compile();

    const registry = moduleRef.get(AgentRegistry);
    registry.register(moduleRef.get(OrderAgent));
    registry.register(moduleRef.get(ForecastAgent));
    registry.register(moduleRef.get(ExcelAgent));

    supervisorService = moduleRef.get(SupervisorService);
  });

  it('selects OrderAgent for order keywords', async () => {
    const result = await supervisorService.handle({
      query: '최근 주문 배송 상태를 알려줘',
    });

    expect(result.status).toBe('success');
    expect(result.selectedAgents).toEqual(['order']);
    expect(result.agentResults[0]?.agentName).toBe('OrderAgent');
  });

  it('selects multiple agents when several keywords match', async () => {
    const result = await supervisorService.handle({
      query: '주문 내역을 엑셀로 만들어줘',
    });

    expect(result.selectedAgents).toEqual(['order', 'excel']);
    expect(result.agentResults).toHaveLength(2);
    expect(result.agentResults.map((item) => item.agentId)).toEqual([
      'order',
      'excel',
    ]);
  });

  it('returns unmatched when no agent keyword is found', async () => {
    const result = await supervisorService.handle({
      query: '오늘 날씨 어때?',
    });

    expect(result.status).toBe('unmatched');
    expect(result.selectedAgents).toEqual([]);
    expect(result.agentResults).toEqual([]);
  });
});
