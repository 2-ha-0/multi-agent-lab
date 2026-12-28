import { Injectable } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Download, Page } from 'playwright';

@Injectable()
export class DownloadService {
  async save(
    page: Page,
    trigger: () => Promise<void>,
    downloadDir: string,
    fileName: string,
  ): Promise<string> {
    await mkdir(downloadDir, { recursive: true });

    const downloadPromise = page.waitForEvent('download');
    await trigger();
    const download = await downloadPromise;

    return this.saveDownload(download, downloadDir, fileName);
  }

  private async saveDownload(
    download: Download,
    downloadDir: string,
    fileName: string,
  ): Promise<string> {
    const filePath = join(downloadDir, fileName);
    await download.saveAs(filePath);
    return filePath;
  }
}
