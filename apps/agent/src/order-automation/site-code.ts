import { SITE_CODES, type SiteCode } from './order-automation.types.js';

const SITE_PATTERNS: Record<SiteCode, RegExp[]> = {
  SITE_A: [/\bsite[\s_-]*a\b/i, /거래처\s*a/i],
  SITE_B: [/\bsite[\s_-]*b\b/i, /거래처\s*b/i],
  LCN: [/\blcn\b/i, /롯데/, /lcn\.co\.kr/i],
  KIMSCLUB: [/킴스\s*클럽/, /\bkims[\s_-]*club\b/i, /eis\.eland\.co\.kr/i],
};

export function resolveSiteCodes(query: string): SiteCode[] {
  return SITE_CODES.filter((siteCode) =>
    SITE_PATTERNS[siteCode].some((pattern) => pattern.test(query)),
  );
}
