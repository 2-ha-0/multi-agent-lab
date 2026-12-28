import { KimsclubWorkflow } from './kimsclub.workflow.js';
import type { BrowserSessionService } from '../common/browser-session.service.js';
import type { DownloadService } from '../common/download.service.js';
import type { FileValidator } from '../common/file-validator.js';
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
      { save: vi.fn() } as unknown as DownloadService,
      { validate: vi.fn() } as unknown as FileValidator,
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

  it('searches purchase orders, saves EXCEL, and keeps the browser open', async () => {
    const close = vi.fn();
    const click = vi.fn();
    const check = vi.fn();
    const selectOption = vi.fn();
    const fill = vi.fn();
    const locator = vi.fn(() => ({
      click,
      waitFor: vi.fn(),
      check,
      selectOption,
      count: vi.fn(async () => 1),
      first: vi.fn(() => ({
        waitFor: vi.fn(),
        isVisible: vi.fn(async () => false),
        innerText: vi.fn(async () => ''),
        check,
      })),
      nth: vi.fn(() => ({ check })),
      filter: vi.fn(() => ({
        waitFor: vi.fn(),
        selectOption,
      })),
      isVisible: vi.fn(async () => false),
    }));
    const page = {
      on: vi.fn(),
      off: vi.fn(),
      goto: vi.fn(),
      waitForSelector: vi.fn(),
      fill,
      getByRole: vi.fn(() => ({
        click,
        waitFor: vi.fn(),
      })),
      locator,
      waitForResponse: vi.fn(async () => ({
        ok: () => true,
        status: () => 200,
        text: async () => JSON.stringify({ user: { loginId: 'user' } }),
      })),
      waitForURL: vi.fn(),
      url: vi.fn(() => 'https://eis.eland.co.kr/'),
      waitForTimeout: vi.fn(),
    };
    const save = vi.fn(
      async () => 'downloads/kimsclub-purchase-orders.xlsx',
    );
    const publishToUserDownloads = vi.fn(
      async () => 'C:/Users/Hayoung/Downloads/kimsclub-purchase-orders.xlsx',
    );
    const validate = vi.fn(async () => 6496);
    const workflow = new KimsclubWorkflow(
      {
        create: async () => ({
          page,
          close,
        }),
      } as unknown as BrowserSessionService,
      { save, publishToUserDownloads } as unknown as DownloadService,
      { validate } as unknown as FileValidator,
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
    expect(result.fileName).toBe('kimsclub-purchase-orders.xlsx');
    expect(result.filePath).toBe(
      'C:/Users/Hayoung/Downloads/kimsclub-purchase-orders.xlsx',
    );
    expect(result.fileSize).toBe(6496);
    expect(page.getByRole).toHaveBeenCalledWith('link', {
      name: '정보서비스',
      exact: true,
    });
    expect(page.getByRole).toHaveBeenCalledWith('button', {
      name: '저장',
      exact: true,
    });
    expect(save).toHaveBeenCalled();
    expect(publishToUserDownloads).toHaveBeenCalledWith(
      'downloads/kimsclub-purchase-orders.xlsx',
    );
    expect(validate).toHaveBeenCalledWith(
      'C:/Users/Hayoung/Downloads/kimsclub-purchase-orders.xlsx',
      '.xlsx',
    );
    expect(page.locator).toHaveBeenCalledWith('button.menu-heading', {
      hasText: '발주정보',
    });
    expect(page.locator).toHaveBeenCalledWith('a.menu-item[href="/por/por010"]');
    expect(page.waitForURL).toHaveBeenCalledWith('**/por/por010', {
      timeout: 20_000,
    });
    expect(page.waitForSelector).toHaveBeenCalledWith('#startDate', {
      timeout: 20_000,
    });
    expect(locator).toHaveBeenCalledWith(
      'input[name="dateType"][value="DeliveryPlanDate"]',
    );
    expect(fill).toHaveBeenCalledWith('#startDate', '2026-11-04');
    expect(fill).toHaveBeenCalledWith('#endDate', '2026-11-06');
    expect(locator).toHaveBeenCalledWith('button.search-submit');
    expect(locator).toHaveBeenCalledWith(
      'table tbody tr input[type="checkbox"]',
    );
    expect(locator).toHaveBeenCalledWith('select');
    expect(locator).toHaveBeenCalledWith('option', { hasText: 'EXCEL' });
    expect(check).toHaveBeenCalled();
    expect(selectOption).toHaveBeenCalledWith({ label: 'EXCEL' });
    expect(close).not.toHaveBeenCalled();
  });
});
