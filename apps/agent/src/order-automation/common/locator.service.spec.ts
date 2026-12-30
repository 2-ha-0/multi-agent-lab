import { LocatorService, type ActiveLocator } from './locator.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { LoggerService } from './logger.service.js';
import type {
  AutomationLocator,
  AutomationLocatorAlt,
} from '../../generated/prisma/client.js';
import type { Locator, Page } from 'playwright';

function createLocator(
  overrides: Partial<AutomationLocator> = {},
): AutomationLocator {
  return {
    id: 'locator-1',
    siteCode: 'SITE_A',
    pageKey: 'login',
    locatorKey: 'login.username',
    action: 'fill',
    strategy: 'css',
    selector: '#username',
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
    ...overrides,
  };
}

function createAlt(
  overrides: Partial<AutomationLocatorAlt> = {},
): AutomationLocatorAlt {
  return {
    id: 'alt-1',
    locatorId: 'locator-1',
    priority: 1,
    strategy: 'testid',
    selector: 'login-username',
    roleName: null,
    exactMatch: true,
    hasText: null,
    filterSelector: null,
    nthIndex: null,
    source: 'seed',
    status: 'active',
    confidence: null,
    createdAt: new Date('2026-12-29T00:00:00.000Z'),
    updatedAt: new Date('2026-12-29T00:00:00.000Z'),
    ...overrides,
  };
}

function createActiveLocator(
  overrides: Partial<ActiveLocator> = {},
): ActiveLocator {
  return {
    ...createLocator(),
    alts: [createAlt()],
    ...overrides,
  };
}

function createPlaywrightLocator(
  overrides: Partial<Locator> = {},
): Locator {
  const locator = {
    waitFor: vi.fn(),
    fill: vi.fn(),
    click: vi.fn(),
    count: vi.fn(async () => 1),
    isVisible: vi.fn(async () => true),
    first: vi.fn(),
    nth: vi.fn(),
    filter: vi.fn(),
    locator: vi.fn(),
    ...overrides,
  } as unknown as Locator & {
    first: ReturnType<typeof vi.fn>;
    nth: ReturnType<typeof vi.fn>;
    filter: ReturnType<typeof vi.fn>;
    locator: ReturnType<typeof vi.fn>;
  };

  locator.first.mockReturnValue(locator);
  locator.nth.mockReturnValue(locator);
  locator.filter.mockReturnValue(locator);
  locator.locator.mockReturnValue(locator);

  return locator;
}

function createLogger(): LoggerService {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  } as unknown as LoggerService;
}

describe('LocatorService', () => {
  it('returns active locators keyed by locatorKey', async () => {
    const findMany = vi.fn(async () => [
      createActiveLocator(),
      createActiveLocator({
        id: 'locator-2',
        locatorKey: 'login.password',
        selector: '#password',
        alts: [],
      }),
    ]);
    const service = new LocatorService(
      {
        automationLocator: { findMany },
      } as unknown as PrismaService,
      createLogger(),
    );

    const locatorMap = await service.getActiveMap('SITE_A', [
      'login.username',
      'login.password',
    ]);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        siteCode: 'SITE_A',
        locatorKey: { in: ['login.username', 'login.password'] },
        status: 'active',
      },
      include: {
        alts: {
          where: { status: 'active' },
          orderBy: { priority: 'asc' },
        },
      },
    });
    expect(locatorMap.get('login.username')?.selector).toBe('#username');
    expect(locatorMap.get('login.password')?.selector).toBe('#password');
  });

  it('throws when locator lookup fails', async () => {
    const service = new LocatorService(
      {
        automationLocator: {
          findMany: async () => {
            throw new Error('connect ECONNREFUSED');
          },
        },
      } as unknown as PrismaService,
      createLogger(),
    );

    await expect(
      service.getActiveMap('SITE_A', ['login.username']),
    ).rejects.toThrow('SITE_A 로케이터를 DB에서 읽지 못했습니다.');
  });

  it('throws when an active locator is missing', async () => {
    const service = new LocatorService(
      {
        automationLocator: {
          findMany: async () => [createActiveLocator()],
        },
      } as unknown as PrismaService,
      createLogger(),
    );

    await expect(
      service.getActiveMap('SITE_A', ['login.username', 'login.submit']),
    ).rejects.toThrow('login.submit');
  });

  it('fills with the primary locator when it is visible', async () => {
    const primaryFill = vi.fn();
    const primary = createPlaywrightLocator({ fill: primaryFill });
    const alt = createPlaywrightLocator();
    const locate = vi.fn(() => primary);
    const getByTestId = vi.fn(() => alt);
    const page = {
      locator: locate,
      getByTestId,
    } as unknown as Page;
    const service = new LocatorService({} as PrismaService, createLogger());

    await service.fill(page, createActiveLocator(), 'demo');

    expect(locate).toHaveBeenCalledWith('#username');
    expect(primaryFill).toHaveBeenCalledWith('demo');
    expect(getByTestId).not.toHaveBeenCalled();
  });

  it('uses an alt locator when the primary locator is missing', async () => {
    const primary = createPlaywrightLocator({
      waitFor: vi.fn(async () => {
        throw new Error('timeout');
      }),
    });
    const altFill = vi.fn();
    const alt = createPlaywrightLocator({ fill: altFill });
    const warn = vi.fn();
    const logger = {
      info: vi.fn(),
      warn,
      error: vi.fn(),
    } as unknown as LoggerService;
    const getByTestId = vi.fn(() => alt);
    const page = {
      locator: vi.fn(() => primary),
      getByTestId,
    } as unknown as Page;
    const service = new LocatorService({} as PrismaService, logger);

    await service.fill(page, createActiveLocator(), 'demo');

    expect(getByTestId).toHaveBeenCalledWith('login-username');
    expect(altFill).toHaveBeenCalledWith('demo');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('대체 로케이터를 사용합니다'),
    );
  });

  it('throws when neither the primary nor alt locators are found', async () => {
    const missing = createPlaywrightLocator({
      waitFor: vi.fn(async () => {
        throw new Error('timeout');
      }),
    });
    const page = {
      locator: vi.fn(() => missing),
      getByTestId: vi.fn(() => missing),
    } as unknown as Page;
    const service = new LocatorService({} as PrismaService, createLogger());

    await expect(
      service.fill(page, createActiveLocator(), 'demo'),
    ).rejects.toThrow('SITE_A login.username 로케이터를 찾지 못했습니다.');
  });
});
