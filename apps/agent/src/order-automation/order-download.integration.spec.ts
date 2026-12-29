import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OrderAutomationModule } from './order-automation.module.js';
import { OrderDownloadService } from './order-download.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('OrderDownloadService integration', () => {
  it('logs into the SITE_B mock site and downloads the order file with Playwright', async () => {
    const downloadRoot = await mkdtemp(join(tmpdir(), 'order-downloads-'));
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ ORDER_DOWNLOAD_DIR: downloadRoot })],
        }),
        OrderAutomationModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: async () => undefined,
        $disconnect: async () => undefined,
      })
      .compile();

    await moduleRef.init();

    try {
      const service = moduleRef.get(OrderDownloadService);
      const results = await service.download(
        {
          requestId: 'integration-1',
          query: 'SITE_B 주문 파일을 다운로드해줘',
        },
        ['SITE_B'],
      );

      expect(results).toHaveLength(1);
      expect(results[0]?.success).toBe(true);
      expect(results[0]?.fileName).toBe('site-b-orders.csv');
    } finally {
      await moduleRef.close();
    }
  }, 60_000);
});
