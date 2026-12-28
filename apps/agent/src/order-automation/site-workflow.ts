import type { DownloadParams, DownloadResult } from './order-automation.types.js';

export interface SiteWorkflow {
  readonly siteCode: string;

  download(params: DownloadParams): Promise<DownloadResult>;
}
