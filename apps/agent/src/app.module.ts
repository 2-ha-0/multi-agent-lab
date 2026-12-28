import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AgentsModule } from './agents/agents.module.js';
import llmConfig from './config/llm.config.js';
import { HealthController } from './health/health.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SupervisorModule } from './supervisor/supervisor.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      load: [llmConfig],
    }),
    PrismaModule,
    AgentsModule,
    SupervisorModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
