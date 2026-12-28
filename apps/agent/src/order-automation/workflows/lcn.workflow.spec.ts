import { LcnWorkflow } from './lcn.workflow.js';
import type { BrowserSessionService } from '../common/browser-session.service.js';
import type { LoggerService } from '../common/logger.service.js';
import type { ScreenshotService } from '../common/screenshot.service.js';

describe('LcnWorkflow', () => {
  it('fails before opening the site when credentials are missing', async () => {
    const close = vi.fn();
    const workflow = new LcnWorkflow(
      {
        create: async () => ({
          page: {
            on: vi.fn(),
            off: vi.fn(),
          },
          close,
        }),
      } as unknown as BrowserSessionService,
      { capture: vi.fn() } as unknown as ScreenshotService,
      { info: vi.fn(), error: vi.fn() } as unknown as LoggerService,
    );

    const result = await workflow.download({
      requestId: 'req-lcn',
      query: 'LCN 로그인해줘',
      baseUrl: 'https://www.lcn.co.kr',
      downloadDir: 'downloads',
      credentials: {
        username: '',
        password: '',
      },
      dateFrom: '2026-12-01',
      dateTo: '2026-12-28',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('회사 아이디');
    expect(close).toHaveBeenCalled();
  });

  it('keeps the browser open after a successful login', async () => {
    const close = vi.fn();
    const page = {
      on: vi.fn(),
      off: vi.fn(),
      goto: vi.fn(),
      fill: vi.fn(),
      locator: vi.fn(() => ({
        click: vi.fn(),
        isVisible: vi.fn(async () => false),
      })),
      waitForResponse: vi.fn(async () => ({
        text: async () => JSON.stringify({ code: 0 }),
      })),
      url: vi.fn(() => 'https://www.lcn.co.kr/main/main'),
      waitForTimeout: vi.fn(),
    };
    const workflow = new LcnWorkflow(
      {
        create: async () => ({
          page,
          close,
        }),
      } as unknown as BrowserSessionService,
      { capture: vi.fn() } as unknown as ScreenshotService,
      { info: vi.fn(), error: vi.fn() } as unknown as LoggerService,
    );

    const result = await workflow.download({
      requestId: 'req-lcn-success',
      query: 'LCN 로그인해줘',
      baseUrl: 'https://www.lcn.co.kr',
      downloadDir: 'downloads',
      credentials: {
        username: 'user',
        password: 'password',
        groupId: 'group',
        userId: 'user',
      },
      dateFrom: '2026-12-01',
      dateTo: '2026-12-28',
    });

    expect(result.success).toBe(true);
    expect(close).not.toHaveBeenCalled();
  });
});
