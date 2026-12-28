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

const LOGIN_PATH = '/session/login';
const SUCCESS_PATH = '/main/main';

@Injectable()
export class LcnWorkflow implements SiteWorkflow {
  readonly siteCode = 'LCN';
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
      this.logger.info('LCN 로그인을 시작합니다.');
      await this.login(session.page, params, alerts);
      this.logger.info('LCN 로그인을 완료했습니다.');
      keepOpen = true;
      this.openSessions.push(session);

      return {
        siteCode: this.siteCode,
        success: true,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : '알 수 없는 오류';
      this.logger.error(`LCN 로그인에 실패했습니다. ${message}`);

      let screenshotPath: string | undefined;
      try {
        screenshotPath = await this.screenshotService.capture(
          session.page,
          params.downloadDir,
          'lcn-error.png',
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
    const groupId = params.credentials.groupId;
    const userId = params.credentials.userId;
    const password = params.credentials.password;

    if (!groupId || !userId || !password) {
      throw new Error('LCN 로그인에 필요한 회사 아이디, 사용자 아이디, 비밀번호가 없습니다.');
    }

    await page.goto(`${params.baseUrl}${LOGIN_PATH}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.fill('#login-groupId', groupId);
    await page.fill('#login-userId', userId);
    await page.fill('#login-password', password);

    const loginResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/j_spring_security_check') &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await page.locator('.loginbtn.b-red').click();
    const loginResponse = await loginResponsePromise;
    const loginResult = await this.readLoginResult(loginResponse);

    if (loginResult && loginResult.code !== 0) {
      throw new Error(
        loginResult.message ||
          `LCN 로그인에 실패했습니다. code=${String(loginResult.code)}`,
      );
    }

    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (page.url().includes(SUCCESS_PATH)) {
        return;
      }

      if (await page.locator('#twoFAChk').isVisible()) {
        throw new Error('LCN 로그인 후 2차 인증이 필요합니다.');
      }

      if (alerts.length > 0) {
        throw new Error(alerts[alerts.length - 1]);
      }

      await page.waitForTimeout(250);
    }

    throw new Error('LCN 로그인 후 메인 화면으로 이동하지 못했습니다.');
  }

  private async readLoginResult(loginResponse: {
    text(): Promise<string>;
  }): Promise<{ code?: number; message?: string } | null> {
    try {
      return JSON.parse(await loginResponse.text()) as {
        code?: number;
        message?: string;
      };
    } catch {
      return null;
    }
  }
}
