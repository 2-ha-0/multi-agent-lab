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
export class SiteBWorkflow extends BaseSiteWorkflow {
  readonly siteCode = 'SITE_B';
  protected readonly expectedExtension = '.csv';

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
      `${params.baseUrl}/site-b`,
      params,
      '**/site-b/purchase-orders',
    );
    await page.click('#search-button');
    await page.waitForSelector('#download-csv', { state: 'visible' });

    const fileName = 'site-b-orders.csv';
    await this.downloadService.save(
      page,
      async () => {
        await page.click('#download-csv');
      },
      params.downloadDir,
      fileName,
    );

    return fileName;
  }
}
