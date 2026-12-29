import { LocatorService } from './locator.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { AutomationLocator } from '../../generated/prisma/client.js';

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

describe('LocatorService', () => {
  it('returns active locators keyed by locatorKey', async () => {
    const findMany = vi.fn(async () => [
      createLocator(),
      createLocator({
        id: 'locator-2',
        locatorKey: 'login.password',
        selector: '#password',
      }),
    ]);
    const service = new LocatorService({
      automationLocator: { findMany },
    } as unknown as PrismaService);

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
    });
    expect(locatorMap.get('login.username')?.selector).toBe('#username');
    expect(locatorMap.get('login.password')?.selector).toBe('#password');
  });

  it('throws when locator lookup fails', async () => {
    const service = new LocatorService({
      automationLocator: {
        findMany: async () => {
          throw new Error('connect ECONNREFUSED');
        },
      },
    } as unknown as PrismaService);

    await expect(
      service.getActiveMap('SITE_A', ['login.username']),
    ).rejects.toThrow('SITE_A 로케이터를 DB에서 읽지 못했습니다.');
  });

  it('throws when an active locator is missing', async () => {
    const service = new LocatorService({
      automationLocator: {
        findMany: async () => [createLocator()],
      },
    } as unknown as PrismaService);

    await expect(
      service.getActiveMap('SITE_A', ['login.username', 'login.submit']),
    ).rejects.toThrow('login.submit');
  });

  it('returns the css selector and rejects other strategies', () => {
    const service = new LocatorService({} as PrismaService);

    expect(service.cssSelector(createLocator())).toBe('#username');
    expect(() =>
      service.cssSelector(createLocator({ strategy: 'testid' })),
    ).toThrow('testid');
  });
});
