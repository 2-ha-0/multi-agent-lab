import { LocatorSuggestService } from './locator-suggest.service.js';
import type { ActiveLocator } from './locator.service.js';
import type { LlmClient } from '../../llm/llm.client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { LoggerService } from './logger.service.js';
import type { Page } from 'playwright';

function createLocator(): ActiveLocator {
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
    alts: [],
  };
}

describe('LocatorSuggestService', () => {
  it('asks the LLM to analyze the current page and stores pending suggestions', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          {
            strategy: 'css',
            selector: '#account-email',
            reason: '리뉴얼 화면 아이디 입력',
          },
        ],
      }),
    );
    const created = {
      id: 'alt-healed-1',
      locatorId: 'locator-1',
      priority: 9,
      strategy: 'css',
      selector: '#account-email',
      roleName: null,
      exactMatch: true,
      hasText: null,
      filterSelector: null,
      nthIndex: null,
      source: 'healed',
      status: 'pending',
      confidence: null,
      createdAt: new Date('2026-12-29T00:00:00.000Z'),
      updatedAt: new Date('2026-12-29T00:00:00.000Z'),
    };
    const create = vi.fn(async () => created);
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 8 } }),
          findFirst: async () => null,
          create,
        },
      } as unknown as PrismaService,
      { complete } as unknown as LlmClient,
      {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
      } as unknown as LoggerService,
    );
    const page = {
      url: () => 'http://localhost:3000/mock/login-renewed',
      content: async () => '<input id="account-email" />',
      screenshot: async () => Buffer.from('png'),
    } as unknown as Page;

    const suggestions = await service.suggestAndSave(page, createLocator());

    expect(complete).toHaveBeenCalled();
    expect(suggestions).toEqual([created]);
    expect(create).toHaveBeenCalledWith({
      data: {
        locatorId: 'locator-1',
        priority: 9,
        strategy: 'css',
        selector: '#account-email',
        roleName: null,
        exactMatch: true,
        source: 'healed',
        status: 'pending',
      },
    });
  });

  it('keeps the first 5 suggestions when the LLM returns more than 5', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          { strategy: 'css', selector: '#one' },
          { strategy: 'css', selector: '#two' },
          { strategy: 'css', selector: '#three' },
          { strategy: 'css', selector: '#four' },
          { strategy: 'css', selector: '#five' },
          { strategy: 'css', selector: '#six' },
        ],
      }),
    );
    const create = vi.fn(async ({ data }: { data: { selector: string } }) => ({
      id: data.selector,
      locatorId: 'locator-1',
      priority: 1,
      strategy: 'css',
      selector: data.selector,
      roleName: null,
      exactMatch: true,
      hasText: null,
      filterSelector: null,
      nthIndex: null,
      source: 'healed',
      status: 'pending',
      confidence: null,
      createdAt: new Date('2026-12-29T00:00:00.000Z'),
      updatedAt: new Date('2026-12-29T00:00:00.000Z'),
    }));
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          create,
        },
      } as unknown as PrismaService,
      { complete } as unknown as LlmClient,
      {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
      } as unknown as LoggerService,
    );
    const page = {
      url: () => 'http://localhost:3000/mock/login',
      content: async () => '<input id="username" />',
      screenshot: async () => Buffer.from('png'),
    } as unknown as Page;

    const suggestions = await service.suggestAndSave(page, createLocator());

    expect(suggestions.map((suggestion) => suggestion.selector)).toEqual([
      '#one',
      '#two',
      '#three',
      '#four',
      '#five',
    ]);
    expect(create).toHaveBeenCalledTimes(5);
  });

  it('skips suggestions with an unsupported strategy and keeps valid ones', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          { strategy: 'id', selector: 'username' },
          { strategy: 'css', selector: '#username' },
        ],
      }),
    );
    const created = {
      id: 'alt-valid',
      locatorId: 'locator-1',
      priority: 1,
      strategy: 'css',
      selector: '#username',
      roleName: null,
      exactMatch: true,
      hasText: null,
      filterSelector: null,
      nthIndex: null,
      source: 'healed',
      status: 'pending',
      confidence: null,
      createdAt: new Date('2026-12-29T00:00:00.000Z'),
      updatedAt: new Date('2026-12-29T00:00:00.000Z'),
    };
    const create = vi.fn(async () => created);
    const warn = vi.fn();
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          create,
        },
      } as unknown as PrismaService,
      { complete } as unknown as LlmClient,
      {
        info: vi.fn(),
        warn,
        error: vi.fn(),
      } as unknown as LoggerService,
    );
    const page = {
      url: () => 'http://localhost:3000/mock/login',
      content: async () => '<input id="username" />',
      screenshot: async () => Buffer.from('png'),
    } as unknown as Page;

    const suggestions = await service.suggestAndSave(page, createLocator());

    expect(suggestions).toEqual([created]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('건너뜁니다'));
  });
});
