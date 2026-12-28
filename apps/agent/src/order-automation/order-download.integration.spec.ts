import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OrderAutomationModule } from './order-automation.module.js';
import { OrderDownloadService } from './order-download.service.js';

describe('OrderDownloadService integration', () => {
  it('logs into mock sites and downloads order files with Playwright', async () => {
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
    }).compile();

    await moduleRef.init();

    try {
      const service = moduleRef.get(OrderDownloadService);
      const results = await service.download(
        {
          requestId: 'integration-1',
          query: 'SITE_A와 SITE_B 주문 파일을 다운로드해줘',
        },
        ['SITE_A', 'SITE_B'],
      );

      expect(results).toHaveLength(2);
      expect(results.every((result) => result.success)).toBe(true);
      expect(results[0]?.fileName).toBe('site-a-orders.xlsx');
      expect(results[1]?.fileName).toBe('site-b-orders.csv');
    } finally {
      await moduleRef.close();
    }
  }, 60_000);
});
