import { Injectable } from '@nestjs/common';
import type { Browser, BrowserContext, Page } from 'playwright';
import { BrowserService } from './browser.service.js';

export type BrowserSession = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  close(): Promise<void>;
};

@Injectable()
export class BrowserSessionService {
  constructor(private readonly browserService: BrowserService) {}

  async create(): Promise<BrowserSession> {
    const headless = process.env.PLAYWRIGHT_HEADLESS !== 'false';
    const browser = await this.browserService.launch();
    const context = await browser.newContext({
      acceptDownloads: true,
      viewport: headless ? undefined : null,
    });
    const page = await context.newPage();
    if (!headless) {
      await page.bringToFront();
    }

    return {
      browser,
      context,
      page,
      async close() {
        await context.close();
        await browser.close();
      },
    };
  }
}
