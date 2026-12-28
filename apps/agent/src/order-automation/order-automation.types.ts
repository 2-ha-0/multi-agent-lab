export const SITE_CODES = ['SITE_A', 'SITE_B', 'LCN', 'KIMSCLUB'] as const;

export type SiteCode = (typeof SITE_CODES)[number];

export type SiteCredentials = {
  username: string;
  password: string;
  groupId?: string;
  userId?: string;
};

export type DownloadParams = {
  requestId: string;
  query: string;
  baseUrl: string;
  downloadDir: string;
  credentials: SiteCredentials;
  dateFrom: string;
  dateTo: string;
};

export type DownloadResult = {
  siteCode: string;
  success: boolean;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  error?: string;
  screenshotPath?: string;
};
