import { KimsclubWorkflow } from './kimsclub.workflow.js';
import type { BrowserSessionService } from '../common/browser-session.service.js';
import type { LoggerService } from '../common/logger.service.js';
import type { ScreenshotService } from '../common/screenshot.service.js';

describe('KimsclubWorkflow', () => {
  it('fails before opening the site when credentials are missing', async () => {
    const close = vi.fn();
    const workflow = new KimsclubWorkflow(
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
      requestId: 'req-kimsclub',
      query: '킴스클럽 로그인해줘',
      baseUrl: 'https://eis.eland.co.kr',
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

  it('opens purchase order inquiry and keeps the browser open', async () => {
    const close = vi.fn();
    const click = vi.fn();
    const page = {
      on: vi.fn(),
      off: vi.fn(),
      goto: vi.fn(),
      waitForSelector: vi.fn(),
      fill: vi.fn(),
      getByRole: vi.fn(() => ({
        click,
        waitFor: vi.fn(),
      })),
      locator: vi.fn(() => ({
        click,
        waitFor: vi.fn(),
        count: vi.fn(async () => 0),
        first: vi.fn(),
        isVisible: vi.fn(async () => false),
      })),
      waitForResponse: vi.fn(async () => ({
        ok: () => true,
        status: () => 200,
        text: async () => JSON.stringify({ user: { loginId: 'user' } }),
      })),
      waitForURL: vi.fn(),
      url: vi.fn(() => 'https://eis.eland.co.kr/'),
      waitForTimeout: vi.fn(),
    };
    const workflow = new KimsclubWorkflow(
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
      requestId: 'req-kimsclub-success',
      query: '킴스클럽 로그인해줘',
      baseUrl: 'https://eis.eland.co.kr',
      downloadDir: 'downloads',
      credentials: {
        username: 'user',
        password: 'password',
      },
      dateFrom: '2026-12-01',
      dateTo: '2026-12-28',
    });

    expect(result.success).toBe(true);
    expect(page.getByRole).toHaveBeenCalledWith('link', {
      name: '정보서비스',
      exact: true,
    });
    expect(page.locator).toHaveBeenCalledWith('button.menu-heading', {
      hasText: '발주정보',
    });
    expect(page.locator).toHaveBeenCalledWith('a.menu-item[href="/por/por010"]');
    expect(page.waitForURL).toHaveBeenCalledWith('**/por/por010', {
      timeout: 20_000,
    });
    expect(close).not.toHaveBeenCalled();
  });
});
