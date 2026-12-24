import { Injectable } from '@nestjs/common';
import { BaseAgent } from './base.agent.js';

@Injectable()
export class ExcelAgent extends BaseAgent {
  readonly id = 'excel' as const;
  readonly name = 'ExcelAgent';
  readonly description = '엑셀 생성, 변환, 다운로드 업무를 담당합니다.';
  readonly keywords = [
    '엑셀',
    'excel',
    '스프레드시트',
    'spreadsheet',
    'csv',
    '시트',
    'xlsx',
  ];

  protected buildSummary(query: string): string {
    return `엑셀 파일을 생성했습니다. 요청: ${query}`;
  }

  protected buildData(query: string): Record<string, unknown> {
    return {
      fileName: 'agent-report.xlsx',
      sheetName: 'Summary',
      rowCount: 128,
      columns: ['항목', '수량', '상태'],
      downloadReady: true,
      sourceQuery: query,
    };
  }
}
