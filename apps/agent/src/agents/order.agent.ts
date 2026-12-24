import { Injectable } from '@nestjs/common';
import { BaseAgent } from './base.agent.js';

@Injectable()
export class OrderAgent extends BaseAgent {
  readonly id = 'order' as const;
  readonly name = 'OrderAgent';
  readonly description = '주문 조회, 생성, 배송 상태 확인을 담당합니다.';
  readonly keywords = ['주문', 'order', '배송', 'shipping', '재고', '구매', '발주'];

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
