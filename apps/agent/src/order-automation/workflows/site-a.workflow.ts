import { Injectable } from '@nestjs/common';
import type { Page } from 'playwright';
import {
  BrowserSessionService,
  type BrowserSession,
} from '../common/browser-session.service.js';
import {
  LocatorService,
  type ActiveLocator,
} from '../common/locator.service.js';
import { LoggerService } from '../common/logger.service.js';
import { ScreenshotService } from '../common/screenshot.service.js';
import type {
  DownloadParams,
  DownloadResult,
} from '../order-automation.types.js';
import type { SiteWorkflow } from '../site-workflow.js';

const LOGIN_PATH = '/sign-in';
// const LOGIN_PATH = '/mock/login';
// const LOGIN_PATH = '/mock/login-renewed';
const SUCCESS_PATH = '/work-designer/home';
const PROCESS_PATH = '/work-designer/develop';
const SITE_A_LOCATOR_KEYS = [
  'login.username',
  'login.password',
  'login.submit',
  'login.error',
  'home.success',
  'home.processMenu',
  'process.create',
  'process.createDialog',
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
      this.logger.info('SITE_A 로그인을 시작합니다.');
      const locators = await this.loadLocators(params);
      session = await this.browserSessionService.create();
      await this.login(session.page, params, locators);
      this.logger.info('SITE_A 로그인을 완료했습니다.');

      this.logger.info('SITE_A 프로세스 만들기 화면으로 이동합니다.');
      await this.openCreateProcess(session.page, locators);
      this.logger.info('SITE_A 프로세스 만들기 화면 이동을 완료했습니다.');
      await this.locatorService.promoteUsed(locators.values(), params.requestId);
      keepOpen = true;
      this.openSessions.push(session);

      return {
        siteCode: this.siteCode,
        success: true,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      this.logger.error(`SITE_A 작업에 실패했습니다. ${message}`);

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
  ): Promise<Map<string, ActiveLocator>> {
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
    locators: Map<string, ActiveLocator>,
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
      await this.locatorService.waitFor(page, successLocator);
      return;
    }

    await this.locatorService.fill(page, usernameLocator, username);
    await this.locatorService.fill(page, passwordLocator, password);
    await this.locatorService.click(page, submitLocator);

    try {
      await page.waitForURL(`**${SUCCESS_PATH}`, { timeout: 20_000 });
    } catch {
      if (await this.locatorService.isVisible(page, errorLocator)) {
        throw new Error('SITE_A 로그인에 실패했습니다.');
      }

      throw new Error('SITE_A 로그인 후 메인 화면으로 이동하지 못했습니다.');
    }

    await this.locatorService.waitFor(page, successLocator);
  }

  private async openCreateProcess(
    page: Page,
    locators: Map<string, ActiveLocator>,
  ): Promise<void> {
    const processMenuLocator = this.requireLocator(locators, 'home.processMenu');
    const createLocator = this.requireLocator(locators, 'process.create');
    const createDialogLocator = this.requireLocator(
      locators,
      'process.createDialog',
    );

    await this.locatorService.click(page, processMenuLocator);
    await page.waitForURL(`**${PROCESS_PATH}`, { timeout: 20_000 });
    await this.locatorService.click(page, createLocator);
    await this.locatorService.waitFor(page, createDialogLocator);
  }

  private requireLocator(
    locators: Map<string, ActiveLocator>,
    locatorKey: string,
  ): ActiveLocator {
    const locator = locators.get(locatorKey);
    if (!locator) {
      throw new Error(`SITE_A 로케이터를 DB에서 찾지 못했습니다. ${locatorKey}`);
    }

    return locator;
  }
}
