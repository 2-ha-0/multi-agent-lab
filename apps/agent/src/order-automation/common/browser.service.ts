import { Injectable } from '@nestjs/common';
import { chromium, type Browser } from 'playwright';

@Injectable()
export class BrowserService {
  async launch(): Promise<Browser> {
    return chromium.launch({
      headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
    });
  }
}
