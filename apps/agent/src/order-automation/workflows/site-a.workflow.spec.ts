import { SiteAWorkflow } from './site-a.workflow.js';
import type { BrowserSessionService } from '../common/browser-session.service.js';
import type {
  ActiveLocator,
  LocatorService,
} from '../common/locator.service.js';
import type { LoggerService } from '../common/logger.service.js';
import type { ScreenshotService } from '../common/screenshot.service.js';
import type { AutomationLocator } from '../../generated/prisma/client.js';

function createLocator(
  locatorKey: string,
  selector: string,
  action: AutomationLocator['action'],
): ActiveLocator {
  return {
    id: locatorKey,
    siteCode: 'SITE_A',
    pageKey: locatorKey.startsWith('home.')
      ? 'home'
      : locatorKey.startsWith('process.')
        ? 'process'
        : 'login',
    locatorKey,
    action,
    strategy: 'css',
    selector,
    roleName: null,
    exactMatch: true,
    hasText: null,
    filterSelector: null,
    nthIndex: null,
    timeoutMs: 20_000,
    fingerprintJson: null,
    status: 'active',
    version: 1,
    successCount: 0,
    failCount: 0,
    lastSuccessAt: null,
    lastFailAt: null,
    createdAt: new Date('2026-12-29T00:00:00.000Z'),
    updatedAt: new Date('2026-12-29T00:00:00.000Z'),
    alts: [],
  };
}

function createLocatorService(
  selectors: Record<string, string> = {
    'login.username': '#db-username',
    'login.password': '#db-password',
    'login.submit': '#db-login-button',
    'login.error': '#db-login-error',
    'home.success': '#db-login-success',
    'home.processMenu': '#db-process-menu',
    'process.create': '#db-process-create',
    'process.createDialog': '#db-process-create-dialog',
  },
): {
  locatorService: LocatorService;
  getActiveMap: ReturnType<typeof vi.fn>;
  fill: ReturnType<typeof vi.fn>;
  click: ReturnType<typeof vi.fn>;
  waitFor: ReturnType<typeof vi.fn>;
  promoteUsed: ReturnType<typeof vi.fn>;
} {
  const locators = new Map(
    Object.entries(selectors).map(([locatorKey, selector]) => [
      locatorKey,
      createLocator(
        locatorKey,
        selector,
        locatorKey === 'login.submit' ||
        locatorKey === 'home.processMenu' ||
        locatorKey === 'process.create'
          ? 'click'
          : locatorKey.startsWith('login.') && locatorKey !== 'login.error'
            ? 'fill'
            : 'wait',
      ),
    ]),
  );

  const getActiveMap = vi.fn(async () => locators);
  const fill = vi.fn();
  const click = vi.fn();
  const waitFor = vi.fn();
  const isVisible = vi.fn(async () => false);
  const promoteUsed = vi.fn();

  return {
    getActiveMap,
    fill,
    click,
    waitFor,
    promoteUsed,
    locatorService: {
      getActiveMap,
      fill,
      click,
      waitFor,
      isVisible,
      promoteUsed,
    } as unknown as LocatorService,
  };
}

describe('SiteAWorkflow', () => {
  it('fails before opening the site when credentials are missing', async () => {
    const create = vi.fn();
    const workflow = new SiteAWorkflow(
      {
        create,
      } as unknown as BrowserSessionService,
      createLocatorService().locatorService,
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
    expect(create).not.toHaveBeenCalled();
  });

  it('logs into SITE_A, opens the process menu, and clicks create', async () => {
    const close = vi.fn();
    const page = {
      goto: vi.fn(),
      url: vi.fn(() => 'https://worktro.ngrok.dev/sign-in'),
      waitForURL: vi.fn(),
    };
    const { locatorService, getActiveMap, fill, click, waitFor, promoteUsed } =
      createLocatorService();
    const workflow = new SiteAWorkflow(
      {
        create: async () => ({
          page,
          close,
        }),
      } as unknown as BrowserSessionService,
      locatorService,
      { capture: vi.fn() } as unknown as ScreenshotService,
      { info: vi.fn(), error: vi.fn() } as unknown as LoggerService,
    );

    const result = await workflow.download({
      requestId: 'req-site-a-success',
      query: 'SITE_A 로그인해줘',
      baseUrl: 'https://worktro.ngrok.dev',
      downloadDir: 'downloads',
      credentials: {
        username: 'demo',
        password: 'demo-mock',
      },
      dateFrom: '2026-12-01',
      dateTo: '2026-12-28',
    });

    expect(result.success).toBe(true);
    expect(getActiveMap).toHaveBeenCalledWith('SITE_A', [
      'login.username',
      'login.password',
      'login.submit',
      'login.error',
      'home.success',
      'home.processMenu',
      'process.create',
      'process.createDialog',
    ]);
    expect(page.goto).toHaveBeenCalledWith('https://worktro.ngrok.dev/sign-in', {
      waitUntil: 'domcontentloaded',
    });
    expect(fill).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-username' }),
      'demo',
    );
    expect(fill).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-password' }),
      'demo-mock',
    );
    expect(click).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-login-button' }),
    );
    expect(click).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-process-menu' }),
    );
    expect(click).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-process-create' }),
    );
    expect(waitFor).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-login-success' }),
    );
    expect(waitFor).toHaveBeenCalledWith(
      page,
      expect.objectContaining({ selector: '#db-process-create-dialog' }),
    );
    expect(page.waitForURL).toHaveBeenCalledWith('**/work-designer/home', {
      timeout: 20_000,
    });
    expect(page.waitForURL).toHaveBeenCalledWith('**/work-designer/develop', {
      timeout: 20_000,
    });
    expect(promoteUsed).toHaveBeenCalledWith(
      expect.anything(),
      'req-site-a-success',
    );
    expect(close).not.toHaveBeenCalled();
  });

  it('fails when SITE_A locators are missing from the database', async () => {
    const create = vi.fn();
    const workflow = new SiteAWorkflow(
      {
        create,
      } as unknown as BrowserSessionService,
      {
        getActiveMap: vi.fn(async () => {
          throw new Error(
            'SITE_A 로케이터를 DB에서 찾지 못했습니다. login.username',
          );
        }),
        fill: vi.fn(),
        click: vi.fn(),
        waitFor: vi.fn(),
        isVisible: vi.fn(),
        promoteUsed: vi.fn(),
      } as unknown as LocatorService,
      { capture: vi.fn() } as unknown as ScreenshotService,
      { info: vi.fn(), error: vi.fn() } as unknown as LoggerService,
    );

    const result = await workflow.download({
      requestId: 'req-site-a-missing-locator',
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

    expect(result.success).toBe(false);
    expect(result.error).toContain('login.username');
    expect(create).not.toHaveBeenCalled();
  });
});
