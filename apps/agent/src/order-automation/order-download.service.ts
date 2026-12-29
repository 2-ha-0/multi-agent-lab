import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgentRequest } from '@multi-agent-lab/shared';
import { MockSiteServer } from './mock/mock-site.server.js';
import type { DownloadResult, SiteCode } from './order-automation.types.js';
import { SiteWorkflowRegistry } from './site-workflow.registry.js';

@Injectable()
export class OrderDownloadService {
  constructor(
    private readonly registry: SiteWorkflowRegistry,
    private readonly mockSiteServer: MockSiteServer,
    private readonly configService: ConfigService,
  ) {}

  async download(
    request: AgentRequest,
    siteCodes: SiteCode[],
  ): Promise<DownloadResult[]> {
    const downloadRoot =
      this.configService.get<string>('ORDER_DOWNLOAD_DIR') ??
      join(process.cwd(), 'downloads');
    const downloadDir = join(downloadRoot, request.requestId);
    await mkdir(downloadDir, { recursive: true });

    const results: DownloadResult[] = [];

    for (const siteCode of siteCodes) {
      const workflow = this.registry.get(siteCode);
      if (!workflow) {
        results.push({
          siteCode,
          success: false,
          error: `${siteCode} Workflow가 등록되어 있지 않습니다.`,
        });
        continue;
      }

      results.push(
        await workflow.download({
          requestId: request.requestId,
          query: request.query,
          baseUrl: this.getBaseUrl(siteCode),
          downloadDir,
          credentials: this.getCredentials(siteCode),
          dateFrom: this.defaultDateFrom(),
          dateTo: this.defaultDateTo(),
        }),
      );
    }

    return results;
  }

  private getBaseUrl(siteCode: SiteCode): string {
    if (siteCode === 'SITE_A') {
      return (
        this.configService.get<string>('SITE_A_BASE_URL') ??
        'http://localhost:3000'
      );
    }

    if (siteCode === 'LCN') {
      return (
        this.configService.get<string>('LCN_BASE_URL') ?? 'https://www.lcn.co.kr'
      );
    }

    if (siteCode === 'KIMSCLUB') {
      return (
        this.configService.get<string>('KIMSCLUB_BASE_URL') ??
        'https://eis.eland.co.kr'
      );
    }

    return this.mockSiteServer.baseUrl;
  }

  private getCredentials(siteCode: SiteCode): {
    username: string;
    password: string;
    groupId?: string;
    userId?: string;
  } {
    if (siteCode === 'SITE_A') {
      return {
        username:
          this.configService.get<string>('SITE_A_USERNAME') ?? 'demo',
        password:
          this.configService.get<string>('SITE_A_PASSWORD') ?? 'demo-mock',
      };
    }

    if (siteCode === 'LCN') {
      const groupId = this.configService.get<string>('LCN_GROUP_ID') ?? '';
      const userId = this.configService.get<string>('LCN_USER_ID') ?? '';
      const password = this.configService.get<string>('LCN_PASSWORD') ?? '';

      return {
        username: userId,
        password,
        groupId,
        userId,
      };
    }

    if (siteCode === 'KIMSCLUB') {
      return {
        username: this.configService.get<string>('KIMSCLUB_USERNAME') ?? '',
        password: this.configService.get<string>('KIMSCLUB_PASSWORD') ?? '',
      };
    }

    return {
      username: this.configService.get<string>('SITE_B_USERNAME') ?? 'demo',
      password: this.configService.get<string>('SITE_B_PASSWORD') ?? 'demo-b',
    };
  }

  private defaultDateFrom(): string {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return date.toISOString().slice(0, 10);
  }

  private defaultDateTo(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
