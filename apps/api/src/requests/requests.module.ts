import { Module } from '@nestjs/common';
import { AgentClientService } from '../agent-client/agent-client.service.js';
import { HistoryService } from './history.service.js';
import { RequestsController } from './requests.controller.js';
import { RequestsService } from './requests.service.js';

@Module({
  controllers: [RequestsController],
  providers: [RequestsService, HistoryService, AgentClientService],
})
export class RequestsModule {}
