import { LocatorService, type ActiveLocator } from './locator.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { LocatorSuggestService } from './locator-suggest.service.js';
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
    evaluate: vi.fn(async () => true),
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

function createSuggestService(
  suggestions: AutomationLocatorAlt[] = [],
): LocatorSuggestService {
  return {
    suggestAndSave: vi.fn(async () => suggestions),
  } as unknown as LocatorSuggestService;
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
      createSuggestService(),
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
      createSuggestService(),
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
      createSuggestService(),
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
    const service = new LocatorService(
      {} as PrismaService,
      createLogger(),
      createSuggestService(),
    );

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
    const service = new LocatorService(
      {} as PrismaService,
      logger,
      createSuggestService(),
    );
    const locator = createActiveLocator();

    await service.fill(page, locator, 'demo');

    expect(locator.usedAlt?.id).toBe('alt-1');
    expect(getByTestId).toHaveBeenCalledWith('login-username');
    expect(altFill).toHaveBeenCalledWith('demo');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('대체 로케이터를 사용합니다'),
    );
  });

  it('promotes a used alt locator and writes history after a successful heal', async () => {
    const locator = createActiveLocator();
    locator.usedAlt = locator.alts[0];
    const updateLocator = vi.fn();
    const updateAlt = vi.fn();
    const createHistory = vi.fn();
    const prisma = {
      $transaction: async (
        callback: (tx: {
          automationLocator: { update: typeof updateLocator };
          automationLocatorAlt: { update: typeof updateAlt };
          automationLocatorHistory: { create: typeof createHistory };
        }) => Promise<void>,
      ) =>
        callback({
          automationLocator: { update: updateLocator },
          automationLocatorAlt: { update: updateAlt },
          automationLocatorHistory: { create: createHistory },
        }),
    };
    const service = new LocatorService(
      prisma as unknown as PrismaService,
      createLogger(),
      createSuggestService(),
    );

    await service.promoteUsed([locator], 'req-heal-1');

    expect(updateLocator).toHaveBeenCalledWith({
      where: { id: 'locator-1' },
      data: {
        strategy: 'testid',
        selector: 'login-username',
        roleName: null,
        exactMatch: true,
        hasText: null,
        filterSelector: null,
        nthIndex: null,
        status: 'active',
        version: 2,
      },
    });
    expect(updateAlt).toHaveBeenCalledWith({
      where: { id: 'alt-1' },
      data: { status: 'promoted' },
    });
    expect(createHistory).toHaveBeenCalledWith({
      data: expect.objectContaining({
        locatorId: 'locator-1',
        altId: 'alt-1',
        version: 2,
        changeType: 'promoted',
        beforeStrategy: 'css',
        beforeSelector: '#username',
        afterStrategy: 'testid',
        afterSelector: 'login-username',
        changeSource: 'heal',
        requestId: 'req-heal-1',
      }),
    });
    expect(locator.selector).toBe('login-username');
    expect(locator.usedAlt).toBeUndefined();
  });

  it('uses an AI suggested locator when primary and alt locators fail', async () => {
    const missing = createPlaywrightLocator({
      waitFor: vi.fn(async () => {
        throw new Error('timeout');
      }),
    });
    const suggestedFill = vi.fn();
    const suggested = createPlaywrightLocator({ fill: suggestedFill });
    const page = {
      locator: vi.fn((selector: string) =>
        selector === '#account-email' ? suggested : missing,
      ),
      getByTestId: vi.fn(() => missing),
    } as unknown as Page;
    const suggestion = createAlt({
      id: 'alt-healed-1',
      strategy: 'css',
      selector: '#account-email',
      source: 'healed',
      status: 'pending',
    });
    const suggestAndSave = vi.fn(async () => [suggestion]);
    const locator = createActiveLocator();
    const service = new LocatorService(
      {} as PrismaService,
      createLogger(),
      { suggestAndSave } as unknown as LocatorSuggestService,
    );

    await service.fill(page, locator, 'demo');

    expect(suggestAndSave).toHaveBeenCalledTimes(1);
    expect(locator.usedAlt?.id).toBe('alt-healed-1');
    expect(suggestedFill).toHaveBeenCalledWith('demo');
  });

  it('retries AI locator suggestions up to 3 times and then fails', async () => {
    const missing = createPlaywrightLocator({
      waitFor: vi.fn(async () => {
        throw new Error('timeout');
      }),
    });
    const page = {
      locator: vi.fn(() => missing),
      getByTestId: vi.fn(() => missing),
    } as unknown as Page;
    const suggestion = createAlt({
      id: 'alt-healed-1',
      strategy: 'css',
      selector: '#account-email',
      source: 'healed',
      status: 'pending',
    });
    const suggestAndSave = vi.fn(async () => [suggestion]);
    const update = vi.fn();
    const warn = vi.fn();
    const service = new LocatorService(
      {
        automationLocatorAlt: { update },
      } as unknown as PrismaService,
      {
        info: vi.fn(),
        warn,
        error: vi.fn(),
      } as unknown as LoggerService,
      { suggestAndSave } as unknown as LocatorSuggestService,
    );

    await expect(
      service.fill(page, createActiveLocator(), 'demo'),
    ).rejects.toThrow('AI 제안 3회 시도 후에도 실패했습니다.');
    expect(suggestAndSave).toHaveBeenCalledTimes(3);
    expect(suggestAndSave).toHaveBeenNthCalledWith(
      2,
      page,
      expect.anything(),
      expect.objectContaining({
        attempt: 2,
        failedSuggestions: ['css #account-email'],
      }),
    );
    expect(suggestAndSave).toHaveBeenNthCalledWith(
      3,
      page,
      expect.anything(),
      expect.objectContaining({
        attempt: 3,
        failedSuggestions: ['css #account-email'],
      }),
    );
    expect(update).toHaveBeenCalledWith({
      where: { id: 'alt-healed-1' },
      data: { status: 'rejected' },
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'AI 제안 로케이터 시도에 실패했습니다. css #account-email [wait] timeout',
      ),
    );
  });

  it('fills the next nth match when the first match cannot be filled', async () => {
    const first = createPlaywrightLocator({
      fill: vi.fn(async () => {
        throw new Error('not an input');
      }),
    });
    const secondFill = vi.fn();
    const second = createPlaywrightLocator({ fill: secondFill });
    const base = createPlaywrightLocator({
      count: vi.fn(async () => 2),
    });
    base.nth.mockImplementation((index: number) => (index === 0 ? first : second));
    const page = {
      locator: vi.fn(() => base),
      getByTestId: vi.fn(() => createPlaywrightLocator()),
    } as unknown as Page;
    const locator = createActiveLocator({ alts: [] });
    const service = new LocatorService(
      {} as PrismaService,
      createLogger(),
      createSuggestService(),
    );

    await service.fill(page, locator, 'demo');

    expect(secondFill).toHaveBeenCalledWith('demo');
    expect(locator.nthIndex).toBe(1);
  });

  it('clicks the next nth match when the first match is not clickable', async () => {
    const firstClick = vi.fn();
    const first = createPlaywrightLocator({
      click: firstClick,
      evaluate: vi.fn(async () => false),
    });
    const secondClick = vi.fn();
    const second = createPlaywrightLocator({
      click: secondClick,
      evaluate: vi.fn(async () => true),
    });
    const base = createPlaywrightLocator({
      count: vi.fn(async () => 2),
    });
    base.nth.mockImplementation((index: number) => (index === 0 ? first : second));
    const page = {
      getByText: vi.fn(() => base),
    } as unknown as Page;
    const locator = createActiveLocator({
      action: 'click',
      strategy: 'text',
      selector: '로그인',
      alts: [],
    });
    const service = new LocatorService(
      {} as PrismaService,
      createLogger(),
      createSuggestService(),
    );

    await service.click(page, locator);

    expect(firstClick).not.toHaveBeenCalled();
    expect(secondClick).toHaveBeenCalled();
    expect(locator.nthIndex).toBe(1);
  });
});
