import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/prisma/client.js';
import { createPrismaPgAdapter } from './prisma-adapter.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const adapter = createPrismaPgAdapter(
      configService.getOrThrow<string>('DATABASE_URL'),
    );
    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();

  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
