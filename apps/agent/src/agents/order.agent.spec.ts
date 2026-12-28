import { OrderAgent } from './order.agent.js';
import type { OrderDownloadService } from '../order-automation/order-download.service.js';

describe('OrderAgent', () => {
  it('keeps the mock lookup flow when no site keyword is present', async () => {
    const agent = new OrderAgent({
      download: async () => {
        throw new Error('download should not run');
      },
    } as unknown as OrderDownloadService);

    const result = await agent.execute({
      requestId: 'req-1',
      query: '최근 주문 배송 상태를 알려줘',
    });

    expect(result.status).toBe('success');
    expect(result.data.action).toBe('lookup');
  });

  it('downloads files when a site keyword is present', async () => {
    const agent = new OrderAgent({
      download: async () => [
        {
          siteCode: 'SITE_A',
          success: true,
          fileName: 'site-a-orders.xlsx',
        },
      ],
    } as unknown as OrderDownloadService);

    const result = await agent.execute({
      requestId: 'req-2',
      query: 'SITE_A 주문 파일을 다운로드해줘',
    });

    expect(result.status).toBe('success');
    expect(result.data.action).toBe('download');
    expect(result.data.sites).toEqual(['SITE_A']);
  });
});
