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
          findMany: async () => [],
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
    const info = vi.fn();
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          findMany: async () => [],
          create,
        },
      } as unknown as PrismaService,
      { complete } as unknown as LlmClient,
      {
        info,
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
    expect(info).toHaveBeenCalledWith(
      'SITE_A login.username AI가 제안한 로케이터 5건: 1) css #one, 2) css #two, 3) css #three, 4) css #four, 5) css #five',
    );
  });

  it('skips suggestions with an unsupported strategy and keeps valid ones', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          { strategy: 'id', selector: 'username' },
          { strategy: 'css', selector: '#account-email' },
        ],
      }),
    );
    const created = {
      id: 'alt-valid',
      locatorId: 'locator-1',
      priority: 1,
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
    const warn = vi.fn();
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          findMany: async () => [],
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
      content: async () => '<input id="account-email" />',
      screenshot: async () => Buffer.from('png'),
    } as unknown as Page;

    const suggestions = await service.suggestAndSave(page, createLocator());

    expect(suggestions).toEqual([created]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('건너뜁니다'));
  });

  it('drops previously failed suggestions on retry', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          { strategy: 'css', selector: '#username' },
          { strategy: 'css', selector: '#account-email' },
          { strategy: 'placeholder', selector: '아이디를 입력하세요.' },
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
    const warn = vi.fn();
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          findMany: async () => [],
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

    const suggestions = await service.suggestAndSave(page, createLocator(), {
      attempt: 2,
      maxAttempts: 3,
      failedSuggestions: ['css #account-email'],
    });

    expect(suggestions.map((suggestion) => suggestion.selector)).toEqual([
      '아이디를 입력하세요.',
    ]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('이전에 실패한 로케이터 제안을 제외합니다. css #username'),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '이전에 실패한 로케이터 제안을 제외합니다. css #account-email',
      ),
    );
  });

  it('drops suggestions that already exist as rejected alternatives', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          {
            strategy: 'text',
            selector: '프로세스 만들기',
            roleName: 'Create Process Button',
          },
          { strategy: 'role', selector: 'button', roleName: '프로세스 만들기' },
        ],
      }),
    );
    const create = vi.fn(async ({ data }: { data: { selector: string } }) => ({
      id: data.selector,
      locatorId: 'locator-1',
      priority: 2,
      strategy: 'role',
      selector: data.selector,
      roleName: '프로세스 만들기',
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
    const warn = vi.fn();
    const locator = {
      ...createLocator(),
      locatorKey: 'process.create',
      action: 'click' as const,
      strategy: 'css' as const,
      selector: '#create-process',
    };
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 1 } }),
          findFirst: async () => null,
          findMany: async () => [
            {
              strategy: 'text',
              selector: '프로세스 만들기',
              roleName: null,
              status: 'rejected',
            },
          ],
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
      url: () => 'https://worktro.ngrok.dev/work-designer/develop',
      content: async () => '<button>프로세스 만들기</button>',
      screenshot: async () => Buffer.from('png'),
    } as unknown as Page;
    const attempt = {
      attempt: 2,
      maxAttempts: 3,
      failedSuggestions: [] as string[],
    };

    const suggestions = await service.suggestAndSave(page, locator, attempt);

    expect(suggestions.map((suggestion) => suggestion.selector)).toEqual([
      'button',
    ]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(attempt.failedSuggestions).toContain('text 프로세스 만들기');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '이전에 실패한 로케이터 제안을 제외합니다. text 프로세스 만들기',
      ),
    );
  });

  it('keeps a role suggestion when only the accessible name differs', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [
          { strategy: 'role', selector: 'button', roleName: '프로세스 만들기' },
          { strategy: 'role', selector: 'button', roleName: 'create-process' },
        ],
      }),
    );
    const create = vi.fn(async ({ data }: { data: { roleName: string } }) => ({
      id: data.roleName,
      locatorId: 'locator-1',
      priority: 2,
      strategy: 'role',
      selector: 'button',
      roleName: data.roleName,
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
    const warn = vi.fn();
    const locator = {
      ...createLocator(),
      locatorKey: 'process.create',
      action: 'click' as const,
      strategy: 'role' as const,
      selector: 'button',
      roleName: '프로세스 만들기',
    };
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 1 } }),
          findFirst: async () => null,
          findMany: async () => [],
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
      url: () => 'https://wd.digitalworker.co.kr/work-designer/develop',
      content: async () =>
        '<button aria-label="create-process"><div>프로세스 만들기</div></button>',
      screenshot: async () => Buffer.from('png'),
    } as unknown as Page;

    const suggestions = await service.suggestAndSave(page, locator);

    expect(suggestions.map((suggestion) => suggestion.roleName)).toEqual([
      'create-process',
    ]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '이전에 실패한 로케이터 제안을 제외합니다. role button 프로세스 만들기',
      ),
    );
    expect(warn).not.toHaveBeenCalledWith(
      expect.stringContaining(
        '이전에 실패한 로케이터 제안을 제외합니다. role button create-process',
      ),
    );
  });

  it('includes failure diagnosis and analysis rules in the text prompt', async () => {
    const complete = vi.fn(async () =>
      JSON.stringify({
        suggestions: [{ strategy: 'css', selector: '#account-email' }],
      }),
    );
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: { selector: string } }) => ({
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
          }),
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
    const locator = {
      ...createLocator(),
      executionFailures: [
        {
          strategy: 'css' as const,
          selector: '#username',
          roleName: null,
          exactMatch: true,
          hasText: null,
          filterSelector: null,
          nthIndex: null,
          stage: 'fill',
          errorMessage: 'Timeout 3000ms exceeded.',
        },
      ],
    };

    await service.suggestAndSave(page, locator);

    const prompt = readPrompt(complete.mock.calls[0]?.[0]);
    expect(prompt).toContain('실행 진단:');
    expect(prompt).toContain('주요 인터랙션 요소:');
    expect(prompt).toContain('기존 Locator가 실패한 이유를 먼저 분석하세요.');
    expect(prompt).toContain(
      '실패한 Locator의 문자열만 바꾸는 방식으로 재제안하지 마세요.',
    );
    expect(prompt).toContain('실패한 로케이터:');
    expect(prompt).toContain('HTML:');
  });

  it('keeps diagnosis in the text-only retry after an image call fails', async () => {
    const complete = vi
      .fn()
      .mockRejectedValueOnce(new Error('image unsupported'))
      .mockResolvedValueOnce(
        JSON.stringify({
          suggestions: [{ strategy: 'css', selector: '#account-email' }],
        }),
      );
    const service = new LocatorSuggestService(
      {
        automationLocatorAlt: {
          aggregate: async () => ({ _max: { priority: 0 } }),
          findFirst: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: { selector: string } }) => ({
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
          }),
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

    await service.suggestAndSave(page, createLocator());

    expect(complete).toHaveBeenCalledTimes(2);
    const retryPrompt = readPrompt(complete.mock.calls[1]?.[0]);
    expect(retryPrompt).toContain('실행 진단:');
    expect(retryPrompt).toContain('주요 인터랙션 요소:');
    expect(retryPrompt).toContain('aria-label, role, Accessible Name을 우선적으로 활용하세요.');
  });
});

function readPrompt(
  messages:
    | Array<{
        role: string;
        content: string | Array<{ type: string; text?: string }>;
      }>
    | undefined,
): string {
  const content = messages?.[1]?.content;
  if (typeof content === 'string') {
    return content;
  }

  return content?.find((part) => part.type === 'text')?.text ?? '';
}
