import { Injectable } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from 'playwright';

@Injectable()
export class ScreenshotService {
  async capture(
    page: Page,
    downloadDir: string,
    fileName: string,
  ): Promise<string> {
    await mkdir(downloadDir, { recursive: true });
    const screenshotPath = join(downloadDir, fileName);
    await page.screenshot({ path: screenshotPath, fullPage: true });
    return screenshotPath;
  }
}
