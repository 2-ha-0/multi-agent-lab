import { Injectable } from '@nestjs/common';
import type { AgentRequest, AgentResponse } from '@multi-agent-lab/shared';
import { OrderDownloadService } from '../order-automation/order-download.service.js';
import { resolveSiteCodes } from '../order-automation/site-code.js';
import { BaseAgent } from './base.agent.js';

@Injectable()
export class OrderAgent extends BaseAgent {
  readonly id = 'order' as const;
  readonly name = 'OrderAgent';
  readonly description =
    '거래처 사이트 주문 파일 다운로드와 주문 조회를 담당합니다.';
  readonly keywords = [
    '주문',
    'order',
    '배송',
    'shipping',
    '재고',
    '구매',
    '발주',
    'site_a',
    'site-a',
    'site a',
    'site_b',
    'site-b',
    'site b',
    '거래처a',
    '거래처 a',
    '거래처b',
    '거래처 b',
    'lcn',
    '롯데',
    '킴스클럽',
    '킴스 클럽',
    'kimsclub',
    'kims club',
  ];

  constructor(private readonly orderDownloadService: OrderDownloadService) {
    super();
  }

  override async execute(request: AgentRequest): Promise<AgentResponse> {
    const siteCodes = resolveSiteCodes(request.query);

    if (siteCodes.length === 0) {
      return super.execute(request);
    }

    const downloads = await this.orderDownloadService.download(
      request,
      siteCodes,
    );
    const failedCount = downloads.filter((item) => !item.success).length;

    return {
      requestId: request.requestId,
      agentId: this.id,
      agentName: this.name,
      status: failedCount > 0 ? 'failed' : 'success',
      summary: this.buildSiteSummary(downloads, failedCount),
      data: {
        action: downloads.some((item) => item.fileName) ? 'download' : 'login',
        sites: siteCodes,
        downloads,
      },
      executedAt: new Date().toISOString(),
    };
  }

  private buildSiteSummary(
    downloads: Array<{ success: boolean; fileName?: string; siteCode: string }>,
    failedCount: number,
  ): string {
    if (failedCount > 0) {
      return `사이트 작업 중 ${failedCount}건이 실패했습니다.`;
    }

    if (
      downloads.every((item) => item.siteCode === 'KIMSCLUB') &&
      downloads.some((item) => item.fileName)
    ) {
      return `킴스클럽 구매오더 엑셀 파일을 다운로드했습니다. ${downloads[0]?.fileName}`;
    }

    if (downloads.some((item) => item.fileName)) {
      return `주문 파일 ${downloads.length}건을 다운로드했습니다.`;
    }

    if (downloads.every((item) => item.siteCode === 'KIMSCLUB')) {
      return '킴스클럽 구매오더를 조회하고 EXCEL을 선택했습니다.';
    }

    return `사이트 ${downloads.length}건에 로그인했습니다.`;
  }

  protected buildSummary(query: string): string {
    return `주문 업무를 처리했습니다. 요청: ${query}`;
  }

  protected buildData(query: string): Record<string, unknown> {
    const isCreate = /생성|등록|create|신규/.test(query.toLowerCase());

    return {
      action: isCreate ? 'create' : 'lookup',
      orders: [
        {
          orderId: isCreate ? 'ORD-2026-1042' : 'ORD-2026-1001',
          customer: '데모 고객사',
          item: '산업용 센서 모듈',
          quantity: 24,
          status: isCreate ? 'created' : 'shipping',
        },
      ],
    };
  }
}
