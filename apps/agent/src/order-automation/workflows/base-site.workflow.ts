import { basename, join } from 'node:path';
import type { Page } from 'playwright';
import { BrowserSessionService } from '../common/browser-session.service.js';
import { DownloadService } from '../common/download.service.js';
import { FileValidator } from '../common/file-validator.js';
import { LoggerService } from '../common/logger.service.js';
import { ScreenshotService } from '../common/screenshot.service.js';
import type {
  DownloadParams,
  DownloadResult,
} from '../order-automation.types.js';
import type { SiteWorkflow } from '../site-workflow.js';

export abstract class BaseSiteWorkflow implements SiteWorkflow {
  abstract readonly siteCode: string;
  protected abstract readonly expectedExtension: string;

  constructor(
    protected readonly browserSessionService: BrowserSessionService,
    protected readonly downloadService: DownloadService,
    protected readonly fileValidator: FileValidator,
    protected readonly screenshotService: ScreenshotService,
    protected readonly logger: LoggerService,
  ) {}

  async download(params: DownloadParams): Promise<DownloadResult> {
    const session = await this.browserSessionService.create();

    try {
      this.logger.info(`${this.siteCode} 다운로드를 시작합니다.`);
      const fileName = await this.run(session.page, params);
      const savedPath = join(params.downloadDir, basename(fileName));
      const fileSize = await this.fileValidator.validate(
        savedPath,
        this.expectedExtension,
      );

      this.logger.info(
        `${this.siteCode} 다운로드를 완료했습니다. file=${fileName}`,
      );

      return {
        siteCode: this.siteCode,
        success: true,
        fileName,
        filePath: savedPath,
        fileSize,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      this.logger.error(`${this.siteCode} 다운로드에 실패했습니다. ${message}`);

      let screenshotPath: string | undefined;
      try {
        screenshotPath = await this.screenshotService.capture(
          session.page,
          params.downloadDir,
          `${this.siteCode.toLowerCase()}-error.png`,
        );
      } catch {
        screenshotPath = undefined;
      }

      return {
        siteCode: this.siteCode,
        success: false,
        error: message,
        screenshotPath,
      };
    } finally {
      await session.close();
    }
  }

  protected abstract run(page: Page, params: DownloadParams): Promise<string>;

  protected async login(
    page: Page,
    loginUrl: string,
    params: DownloadParams,
    successUrl: string,
  ): Promise<void> {
    await page.goto(loginUrl);
    await page.fill('#username', params.credentials.username);
    await page.fill('#password', params.credentials.password);
    await page.click('#login-button');
    await page.waitForURL(successUrl);
  }
}
