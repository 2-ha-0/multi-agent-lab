import { Injectable } from '@nestjs/common';
import type { Dialog, Page } from 'playwright';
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

const LOGIN_PATH =
  '/Membership/Login?returnUrl=https%3a%2f%2feis.eland.co.kr%3a443%2fBoard%2fBBS010';
const INFO_SERVICE_PATH = '/bas/bas080';
const PURCHASE_ORDER_PATH = '/por/por010';

@Injectable()
export class KimsclubWorkflow implements SiteWorkflow {
  readonly siteCode = 'KIMSCLUB';
  private readonly openSessions: BrowserSession[] = [];

  constructor(
    private readonly browserSessionService: BrowserSessionService,
    private readonly screenshotService: ScreenshotService,
    private readonly logger: LoggerService,
  ) {}

  async download(params: DownloadParams): Promise<DownloadResult> {
    const session = await this.browserSessionService.create();
    const alerts: string[] = [];
    let keepOpen = false;

    const onDialog = async (dialog: Dialog) => {
      alerts.push(dialog.message());
      await dialog.accept();
    };
    session.page.on('dialog', onDialog);

    try {
      this.logger.info('킴스클럽 로그인을 시작합니다.');
      await this.login(session.page, params, alerts);
      this.logger.info('킴스클럽 로그인을 완료했습니다.');

      this.logger.info('킴스클럽 구매오더조회 화면으로 이동합니다.');
      await this.openPurchaseOrderInquiry(session.page);
      this.logger.info('킴스클럽 구매오더조회 화면 이동을 완료했습니다.');
      keepOpen = true;
      this.openSessions.push(session);

      return {
        siteCode: this.siteCode,
        success: true,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      this.logger.error(`킴스클럽 작업에 실패했습니다. ${message}`);

      let screenshotPath: string | undefined;
      try {
        screenshotPath = await this.screenshotService.capture(
          session.page,
          params.downloadDir,
          'kimsclub-error.png',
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
      session.page.off('dialog', onDialog);
      if (!keepOpen) {
        await session.close();
      }
    }
  }

  private async login(
    page: Page,
    params: DownloadParams,
    alerts: string[],
  ): Promise<void> {
    const username = params.credentials.username;
    const password = params.credentials.password;

    if (!username || !password) {
      throw new Error('킴스클럽 로그인에 필요한 아이디, 비밀번호가 없습니다.');
    }

    await page.goto(`${params.baseUrl}${LOGIN_PATH}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForSelector('#loginId', { timeout: 20_000 });
    await page.fill('#loginId', username);
    await page.fill('#password', password);

    const loginResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/auth/login') &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await page.locator('.eis-login-form button[type="submit"]').click();
    const loginResponse = await loginResponsePromise;

    if (!loginResponse.ok()) {
      throw new Error(await this.readLoginError(page, loginResponse, alerts));
    }

    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (!this.isLoginPage(page.url())) {
        await page
          .getByRole('link', { name: '정보서비스', exact: true })
          .waitFor({ state: 'visible', timeout: 20_000 });
        return;
      }

      const alertMessage = await this.readVisibleAlert(page);
      if (alertMessage) {
        throw new Error(alertMessage);
      }

      if (alerts.length > 0) {
        throw new Error(alerts[alerts.length - 1]);
      }

      await page.waitForTimeout(250);
    }

    throw new Error('킴스클럽 로그인 후 메인 화면으로 이동하지 못했습니다.');
  }

  private async openPurchaseOrderInquiry(page: Page): Promise<void> {
    await page.getByRole('link', { name: '정보서비스', exact: true }).click();
    await page.waitForURL(`**${INFO_SERVICE_PATH}`, { timeout: 20_000 });

    await page.locator('button.menu-heading', { hasText: '발주정보' }).click();
    const purchaseOrderMenu = page.locator(
      `a.menu-item[href="${PURCHASE_ORDER_PATH}"]`,
    );
    await purchaseOrderMenu.waitFor({ state: 'visible', timeout: 10_000 });
    await purchaseOrderMenu.click();
    await page.waitForURL(`**${PURCHASE_ORDER_PATH}`, { timeout: 20_000 });
  }

  private isLoginPage(url: string): boolean {
    const normalized = url.toLowerCase();
    return (
      normalized.includes('/login') || normalized.includes('/membership/login')
    );
  }

  private async readVisibleAlert(page: Page): Promise<string | null> {
    const alert = page.locator('[role="alert"]');
    if ((await alert.count()) === 0) {
      return null;
    }

    if (!(await alert.first().isVisible())) {
      return null;
    }

    const message = (await alert.first().innerText()).trim();
    return message || null;
  }

  private async readLoginError(
    page: Page,
    loginResponse: { status(): number; text(): Promise<string> },
    alerts: string[],
  ): Promise<string> {
    const alertMessage = await this.readVisibleAlert(page);
    if (alertMessage) {
      return alertMessage;
    }

    if (alerts.length > 0) {
      return alerts[alerts.length - 1];
    }

    try {
      const body = JSON.parse(await loginResponse.text()) as {
        message?: string;
        detail?: string;
        title?: string;
      };
      return (
        body.detail ||
        body.message ||
        body.title ||
        `킴스클럽 로그인에 실패했습니다. status=${loginResponse.status()}`
      );
    } catch {
      return `킴스클럽 로그인에 실패했습니다. status=${loginResponse.status()}`;
    }
  }
}
