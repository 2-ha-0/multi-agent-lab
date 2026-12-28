import { Module, OnModuleInit } from '@nestjs/common';
import { OrderAutomationModule } from '../order-automation/order-automation.module.js';
import { AgentRegistry } from './agent-registry.service.js';
import { AgentsController } from './agents.controller.js';
import { ExcelAgent } from './excel.agent.js';
import { ForecastAgent } from './forecast.agent.js';
import { OrderAgent } from './order.agent.js';

@Module({
  imports: [OrderAutomationModule],
  controllers: [AgentsController],
  providers: [AgentRegistry, OrderAgent, ForecastAgent, ExcelAgent],
  exports: [AgentRegistry],
})
export class AgentsModule implements OnModuleInit {
  constructor(
    private readonly agentRegistry: AgentRegistry,
    private readonly orderAgent: OrderAgent,
    private readonly forecastAgent: ForecastAgent,
    private readonly excelAgent: ExcelAgent,
  ) {}

  onModuleInit(): void {
    this.agentRegistry.register(this.orderAgent);
    this.agentRegistry.register(this.forecastAgent);
    this.agentRegistry.register(this.excelAgent);
  }
}
