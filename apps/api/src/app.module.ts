import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AgentClientService } from './agent-client/agent-client.service.js';
import { HealthController } from './health/health.controller.js';
import { RequestsModule } from './requests/requests.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    RequestsModule,
  ],
  controllers: [HealthController],
  providers: [AgentClientService],
})
export class AppModule {}
