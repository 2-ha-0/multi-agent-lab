import { Injectable } from '@nestjs/common';
import { copyFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, extname, join } from 'node:path';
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
    const resolvedName = this.resolveFileName(
      download.suggestedFilename(),
      fileName,
    );

    return this.saveDownload(download, downloadDir, resolvedName);
  }

  async publishToUserDownloads(filePath: string): Promise<string> {
    const downloadDir = join(homedir(), 'Downloads');
    await mkdir(downloadDir, { recursive: true });
    const publishedPath = join(downloadDir, basename(filePath));
    await copyFile(filePath, publishedPath);
    return publishedPath;
  }

  private resolveFileName(suggestedName: string, fallbackName: string): string {
    const suggestedExtension = extname(suggestedName).toLowerCase();
    if (suggestedExtension) {
      return basename(suggestedName);
    }

    return fallbackName;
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
