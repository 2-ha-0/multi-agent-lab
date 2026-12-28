import { Injectable } from '@nestjs/common';
import { chromium, type Browser } from 'playwright';

@Injectable()
export class BrowserService {
  async launch(): Promise<Browser> {
    const headless = process.env.PLAYWRIGHT_HEADLESS !== 'false';

    return chromium.launch({
      headless,
      slowMo: headless ? 0 : 250,
      args: headless ? [] : ['--start-maximized'],
    });
  }
}
