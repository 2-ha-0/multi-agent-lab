import { Injectable } from '@nestjs/common';
import type { Page } from 'playwright';
import type { AutomationLocator } from '../../generated/prisma/client.js';
import {
  BrowserSessionService,
  type BrowserSession,
} from '../common/browser-session.service.js';
import { LocatorService } from '../common/locator.service.js';
import { LoggerService } from '../common/logger.service.js';
import { ScreenshotService } from '../common/screenshot.service.js';
import type {
  DownloadParams,
  DownloadResult,
} from '../order-automation.types.js';
import type { SiteWorkflow } from '../site-workflow.js';

const LOGIN_PATH = '/mock/login';
const SUCCESS_PATH = '/mock/home';
const SITE_A_LOCATOR_KEYS = [
  'login.username',
  'login.password',
  'login.submit',
  'login.error',
  'home.success',
] as const;

@Injectable()
export class SiteAWorkflow implements SiteWorkflow {
  readonly siteCode = 'SITE_A';
  private readonly openSessions: BrowserSession[] = [];

  constructor(
    private readonly browserSessionService: BrowserSessionService,
    private readonly locatorService: LocatorService,
    private readonly screenshotService: ScreenshotService,
    private readonly logger: LoggerService,
  ) {}

  async download(params: DownloadParams): Promise<DownloadResult> {
    let session: BrowserSession | undefined;
    let keepOpen = false;

    try {
      this.logger.info('SITE_A 목업 사이트 로그인을 시작합니다.');
      const locators = await this.loadLocators(params);
      session = await this.browserSessionService.create();
      await this.login(session.page, params, locators);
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
      if (session) {
        try {
          screenshotPath = await this.screenshotService.capture(
            session.page,
            params.downloadDir,
            'site-a-error.png',
          );
        } catch {
          screenshotPath = undefined;
        }
      }

      return {
        siteCode: this.siteCode,
        success: false,
        error: message,
        screenshotPath,
      };
    } finally {
      if (!keepOpen) {
        await session?.close();
      }
    }
  }

  private async loadLocators(
    params: DownloadParams,
  ): Promise<Map<string, AutomationLocator>> {
    const username = params.credentials.username;
    const password = params.credentials.password;

    if (!username || !password) {
      throw new Error('SITE_A 로그인에 필요한 아이디, 비밀번호가 없습니다.');
    }

    return this.locatorService.getActiveMap(this.siteCode, [
      ...SITE_A_LOCATOR_KEYS,
    ]);
  }

  private async login(
    page: Page,
    params: DownloadParams,
    locators: Map<string, AutomationLocator>,
  ): Promise<void> {
    const username = params.credentials.username;
    const password = params.credentials.password;
    const usernameLocator = this.requireLocator(locators, 'login.username');
    const passwordLocator = this.requireLocator(locators, 'login.password');
    const submitLocator = this.requireLocator(locators, 'login.submit');
    const errorLocator = this.requireLocator(locators, 'login.error');
    const successLocator = this.requireLocator(locators, 'home.success');

    await page.goto(`${params.baseUrl}${LOGIN_PATH}`, {
      waitUntil: 'domcontentloaded',
    });

    if (page.url().includes(SUCCESS_PATH)) {
      await page
        .locator(this.locatorService.cssSelector(successLocator))
        .waitFor({
          state: 'visible',
          timeout: successLocator.timeoutMs,
        });
      return;
    }

    const usernameSelector = this.locatorService.cssSelector(usernameLocator);
    const passwordSelector = this.locatorService.cssSelector(passwordLocator);
    const submitSelector = this.locatorService.cssSelector(submitLocator);

    await page.waitForSelector(usernameSelector, {
      timeout: usernameLocator.timeoutMs,
    });
    await page.fill(usernameSelector, username);
    await page.fill(passwordSelector, password);
    await page.click(submitSelector);

    try {
      await page.waitForURL(`**${SUCCESS_PATH}`, { timeout: 20_000 });
    } catch {
      if (
        await page
          .locator(this.locatorService.cssSelector(errorLocator))
          .isVisible()
      ) {
        throw new Error('SITE_A 로그인에 실패했습니다.');
      }

      throw new Error('SITE_A 로그인 후 메인 화면으로 이동하지 못했습니다.');
    }

    await page
      .locator(this.locatorService.cssSelector(successLocator))
      .waitFor({
        state: 'visible',
        timeout: successLocator.timeoutMs,
      });
  }

  private requireLocator(
    locators: Map<string, AutomationLocator>,
    locatorKey: string,
  ): AutomationLocator {
    const locator = locators.get(locatorKey);
    if (!locator) {
      throw new Error(`SITE_A 로케이터를 DB에서 찾지 못했습니다. ${locatorKey}`);
    }

    return locator;
  }
}
