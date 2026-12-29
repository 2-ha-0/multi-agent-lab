import { Injectable } from '@nestjs/common';
import type { Page } from 'playwright';
import {
  BrowserSessionService,
  type BrowserSession,
} from '../common/browser-session.service.js';
import { LoggerService } from '../common/logger.service.js';
import { ScreenshotService } from '../common/screenshot.service.js';
import type {
  DownloadParams,
  DownloadResult,
} from '../order-automation.types.js';
import type { SiteWorkflow } from '../site-workflow.js';

const LOGIN_PATH = '/mock/login';
const SUCCESS_PATH = '/mock/home';

@Injectable()
export class SiteAWorkflow implements SiteWorkflow {
  readonly siteCode = 'SITE_A';
  private readonly openSessions: BrowserSession[] = [];

  constructor(
    private readonly browserSessionService: BrowserSessionService,
    private readonly screenshotService: ScreenshotService,
    private readonly logger: LoggerService,
  ) {}

  async download(params: DownloadParams): Promise<DownloadResult> {
    const session = await this.browserSessionService.create();
    let keepOpen = false;

    try {
      this.logger.info('SITE_A 목업 사이트 로그인을 시작합니다.');
      await this.login(session.page, params);
      this.logger.info('SITE_A 목업 사이트 로그인을 완료했습니다.');
      keepOpen = true;
      this.openSessions.push(session);

      return {
        siteCode: this.siteCode,
        success: true,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      this.logger.error(`SITE_A 로그인에 실패했습니다. ${message}`);

      let screenshotPath: string | undefined;
      try {
        screenshotPath = await this.screenshotService.capture(
          session.page,
          params.downloadDir,
          'site-a-error.png',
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
      if (!keepOpen) {
        await session.close();
      }
    }
  }

  private async login(page: Page, params: DownloadParams): Promise<void> {
    const username = params.credentials.username;
    const password = params.credentials.password;

    if (!username || !password) {
      throw new Error('SITE_A 로그인에 필요한 아이디, 비밀번호가 없습니다.');
    }

    await page.goto(`${params.baseUrl}${LOGIN_PATH}`, {
      waitUntil: 'domcontentloaded',
    });

    if (page.url().includes(SUCCESS_PATH)) {
      await page.locator('#login-success').waitFor({
        state: 'visible',
        timeout: 20_000,
      });
      return;
    }

    await page.waitForSelector('#username', { timeout: 20_000 });
    await page.fill('#username', username);
    await page.fill('#password', password);
    await page.click('#login-button');

    try {
      await page.waitForURL(`**${SUCCESS_PATH}`, { timeout: 20_000 });
    } catch {
      if (await page.locator('#login-error').isVisible()) {
        throw new Error('SITE_A 로그인에 실패했습니다.');
      }

      throw new Error('SITE_A 로그인 후 메인 화면으로 이동하지 못했습니다.');
    }

    await page.locator('#login-success').waitFor({
      state: 'visible',
      timeout: 20_000,
    });
  }
}
