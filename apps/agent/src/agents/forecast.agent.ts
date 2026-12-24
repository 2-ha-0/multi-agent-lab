import { Injectable } from '@nestjs/common';
import { BaseAgent } from './base.agent.js';

@Injectable()
export class ForecastAgent extends BaseAgent {
  readonly id = 'forecast' as const;
  readonly name = 'ForecastAgent';
  readonly description = '수요예측과 판매 전망 조회를 담당합니다.';
  readonly keywords = ['예측', 'forecast', '수요', 'demand', '전망', '판매량'];

  protected buildSummary(query: string): string {
    return `수요예측 결과를 생성했습니다. 요청: ${query}`;
  }

  protected buildData(): Record<string, unknown> {
    return {
      horizon: '향후 4주',
      unit: 'EA',
      predictions: [
        { week: 'W1', demand: 120 },
        { week: 'W2', demand: 134 },
        { week: 'W3', demand: 128 },
        { week: 'W4', demand: 141 },
      ],
      confidence: 0.82,
    };
  }
}
