import { SiteAWorkflow } from './site-a.workflow.js';
import type { BrowserSessionService } from '../common/browser-session.service.js';
import type { LoggerService } from '../common/logger.service.js';
import type { ScreenshotService } from '../common/screenshot.service.js';

describe('SiteAWorkflow', () => {
  it('fails before opening the site when credentials are missing', async () => {
    const close = vi.fn();
    const workflow = new SiteAWorkflow(
      {
        create: async () => ({
          page: {},
          close,
        }),
      } as unknown as BrowserSessionService,
      { capture: vi.fn() } as unknown as ScreenshotService,
      { info: vi.fn(), error: vi.fn() } as unknown as LoggerService,
    );

    const result = await workflow.download({
      requestId: 'req-site-a',
      query: 'SITE_A 로그인해줘',
      baseUrl: 'http://localhost:3000',
      downloadDir: 'downloads',
      credentials: {
        username: '',
        password: '',
      },
      dateFrom: '2026-12-01',
      dateTo: '2026-12-28',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('아이디');
    expect(close).toHaveBeenCalled();
  });

  it('logs into the basic mock site and keeps the browser open', async () => {
    const close = vi.fn();
    const fill = vi.fn();
    const click = vi.fn();
    const page = {
      goto: vi.fn(),
      url: vi.fn(() => 'http://localhost:3000/mock/login'),
      waitForSelector: vi.fn(),
      fill,
      click,
      waitForURL: vi.fn(),
      locator: vi.fn(() => ({
        waitFor: vi.fn(),
        isVisible: vi.fn(async () => false),
      })),
    };
    const workflow = new SiteAWorkflow(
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
      requestId: 'req-site-a-success',
      query: 'SITE_A 로그인해줘',
      baseUrl: 'http://localhost:3000',
      downloadDir: 'downloads',
      credentials: {
        username: 'demo',
        password: 'demo-mock',
      },
      dateFrom: '2026-12-01',
      dateTo: '2026-12-28',
    });

    expect(result.success).toBe(true);
    expect(page.goto).toHaveBeenCalledWith('http://localhost:3000/mock/login', {
      waitUntil: 'domcontentloaded',
    });
    expect(fill).toHaveBeenCalledWith('#username', 'demo');
    expect(fill).toHaveBeenCalledWith('#password', 'demo-mock');
    expect(click).toHaveBeenCalledWith('#login-button');
    expect(page.waitForURL).toHaveBeenCalledWith('**/mock/home', {
      timeout: 20_000,
    });
    expect(close).not.toHaveBeenCalled();
  });
});
