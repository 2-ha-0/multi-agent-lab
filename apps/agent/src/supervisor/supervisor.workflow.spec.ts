import { Test } from '@nestjs/testing';
import { AgentRegistry } from '../agents/agent-registry.service.js';
import { ExcelAgent } from '../agents/excel.agent.js';
import { ForecastAgent } from '../agents/forecast.agent.js';
import { OrderAgent } from '../agents/order.agent.js';
import { OrderDownloadService } from '../order-automation/order-download.service.js';
import { AGENT_ROUTER } from './agent-router.js';
import { AgentOrchestrator } from './agent-orchestrator.service.js';
import { KeywordAgentRouter } from './keyword-agent.router.js';
import { SupervisorWorkflow } from './supervisor.workflow.js';

describe('SupervisorWorkflow', () => {
  let workflow: SupervisorWorkflow;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        AgentRegistry,
        AgentOrchestrator,
        SupervisorWorkflow,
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

    workflow = moduleRef.get(SupervisorWorkflow);
  });

  it('fans out to matching agent nodes and aggregates the results', async () => {
    const result = await workflow.invoke({
      query: '주문 데이터와 수요 예측을 보여줘',
    });

    expect(result.status).toBe('success');
    expect(result.selectedAgents).toEqual(['order', 'forecast']);
    expect(result.agentResults).toHaveLength(2);
    expect(result.summary).toContain('OrderAgent');
    expect(result.summary).toContain('ForecastAgent');
  });
});
