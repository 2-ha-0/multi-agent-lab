import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AgentsModule } from './agents/agents.module.js';
import { HealthController } from './health/health.controller.js';
import { SupervisorModule } from './supervisor/supervisor.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    AgentsModule,
    SupervisorModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
