import { Injectable } from '@nestjs/common';
import type { Page } from 'playwright';
import { BrowserSessionService } from '../common/browser-session.service.js';
import { DownloadService } from '../common/download.service.js';
import { FileValidator } from '../common/file-validator.js';
import { LoggerService } from '../common/logger.service.js';
import { ScreenshotService } from '../common/screenshot.service.js';
import type { DownloadParams } from '../order-automation.types.js';
import { BaseSiteWorkflow } from './base-site.workflow.js';

@Injectable()
export class SiteAWorkflow extends BaseSiteWorkflow {
  readonly siteCode = 'SITE_A';
  protected readonly expectedExtension = '.xlsx';

  constructor(
    browserSessionService: BrowserSessionService,
    downloadService: DownloadService,
    fileValidator: FileValidator,
    screenshotService: ScreenshotService,
    logger: LoggerService,
  ) {
    super(
      browserSessionService,
      downloadService,
      fileValidator,
      screenshotService,
      logger,
    );
  }

  protected async run(page: Page, params: DownloadParams): Promise<string> {
    await this.login(
      page,
      `${params.baseUrl}/site-a`,
      params,
      '**/site-a/orders',
    );
    await page.fill('#date-from', params.dateFrom);
    await page.fill('#date-to', params.dateTo);
    await page.click('#search-button');
    await page.waitForSelector('#download-excel', { state: 'visible' });

    const fileName = 'site-a-orders.xlsx';
    await this.downloadService.save(
      page,
      async () => {
        await page.click('#download-excel');
      },
      params.downloadDir,
      fileName,
    );

    return fileName;
  }
}
