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
          siteCode: 'SITE_B',
          success: true,
          fileName: 'site-b-orders.csv',
        },
      ],
    } as unknown as OrderDownloadService);

    const result = await agent.execute({
      requestId: 'req-2',
      query: 'SITE_B 주문 파일을 다운로드해줘',
    });

    expect(result.status).toBe('success');
    expect(result.data.action).toBe('download');
    expect(result.data.sites).toEqual(['SITE_B']);
  });

  it('reports SITE_A mock site login', async () => {
    const agent = new OrderAgent({
      download: async () => [
        {
          siteCode: 'SITE_A',
          success: true,
        },
      ],
    } as unknown as OrderDownloadService);

    const result = await agent.execute({
      requestId: 'req-site-a-login',
      query: 'SITE_A 로그인해줘',
    });

    expect(result.status).toBe('success');
    expect(result.summary).toBe('사이트 1건에 로그인했습니다.');
    expect(result.data.action).toBe('login');
    expect(result.data.sites).toEqual(['SITE_A']);
  });

  it('reports Kim\'s Club purchase order excel download', async () => {
    const agent = new OrderAgent({
      download: async () => [
        {
          siteCode: 'KIMSCLUB',
          success: true,
          fileName: 'kimsclub-purchase-orders.xlsx',
        },
      ],
    } as unknown as OrderDownloadService);

    const result = await agent.execute({
      requestId: 'req-kimsclub',
      query: '킴스클럽 로그인해줘',
    });

    expect(result.status).toBe('success');
    expect(result.summary).toBe(
      '킴스클럽 구매오더 엑셀 파일을 다운로드했습니다. kimsclub-purchase-orders.xlsx',
    );
    expect(result.data.action).toBe('download');
  });
});
