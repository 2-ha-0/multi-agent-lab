import { Injectable } from '@nestjs/common';
import type { Page } from 'playwright';
import { z } from 'zod';
import type {
  AutomationLocatorAlt,
  LocatorStrategy,
} from '../../generated/prisma/client.js';
import { LlmClient } from '../../llm/llm.client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ActiveLocator } from './locator.service.js';
import { LoggerService } from './logger.service.js';

const locatorStrategySchema = z.enum([
  'css',
  'role',
  'text',
  'xpath',
  'testid',
  'label',
  'placeholder',
]);

const suggestionSchema = z.object({
  strategy: locatorStrategySchema,
  selector: z.string().trim().min(1),
  roleName: z.string().trim().min(1).optional(),
  reason: z.string().trim().optional(),
});

const MAX_SUGGESTIONS = 5;

const suggestionResponseSchema = z.object({
  suggestions: z.array(z.unknown()),
});

export type LocatorSuggestion = {
  strategy: LocatorStrategy;
  selector: string;
  roleName: string | null;
  reason?: string;
};

const HTML_LIMIT = 20_000;

export type LocatorSuggestAttempt = {
  attempt: number;
  maxAttempts: number;
  failedSuggestions: string[];
};

export function toSuggestionKey(suggestion: {
  strategy: string;
  selector: string;
  roleName?: string | null;
}): string {
  return suggestion.roleName
    ? `${suggestion.strategy} ${suggestion.selector} ${suggestion.roleName}`
    : `${suggestion.strategy} ${suggestion.selector}`;
}

@Injectable()
export class LocatorSuggestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llmClient: LlmClient,
    private readonly logger: LoggerService,
  ) {}

  async suggestAndSave(
    page: Page,
    locator: ActiveLocator,
    attempt?: LocatorSuggestAttempt,
  ): Promise<AutomationLocatorAlt[]> {
    const attemptLabel = attempt
      ? ` (${attempt.attempt}/${attempt.maxAttempts})`
      : '';
    this.logger.warn(
      `${locator.siteCode} ${locator.locatorKey} 기본/대체 로케이터가 모두 실패해 AI 화면 분석을 시작합니다.${attemptLabel}`,
    );

    const failedKeys = await this.loadFailedKeys(locator, attempt);
    const suggestions = this.excludeFailedSuggestions(
      await this.suggest(page, locator, attempt, failedKeys),
      locator,
      failedKeys,
      attempt,
    );
    if (suggestions.length === 0) {
      this.logger.warn(
        `${locator.siteCode} ${locator.locatorKey} AI가 대체 로케이터를 제안하지 못했습니다.`,
      );
      return [];
    }

    this.logger.info(
      `${locator.siteCode} ${locator.locatorKey} AI가 제안한 로케이터 ${suggestions.length}건: ${this.formatSuggestions(suggestions)}`,
    );

    const saved = await this.savePending(locator, suggestions, attempt);
    this.logger.info(
      `${locator.siteCode} ${locator.locatorKey} AI 대체 로케이터 ${saved.length}건을 pending으로 저장했습니다.`,
    );
    return saved;
  }

  private async suggest(
    page: Page,
    locator: ActiveLocator,
    attempt: LocatorSuggestAttempt | undefined,
    failedKeys: string[],
  ): Promise<LocatorSuggestion[]> {
    const html = this.clipHtml(await page.content());
    const screenshot = await page.screenshot({ fullPage: true, type: 'png' });
    const failed = failedKeys.join(', ');

    const prompt = [
      '현재 웹 화면을 분석해서 아래 대상 요소를 찾을 수 있는 Playwright 로케이터를 제안하세요.',
      `사이트: ${locator.siteCode}`,
      `페이지: ${locator.pageKey}`,
      `로케이터 키: ${locator.locatorKey}`,
      `동작: ${locator.action}`,
      `현재 URL: ${page.url()}`,
      `실패한 로케이터: ${failed}`,
      attempt
        ? `AI 제안 시도: ${attempt.attempt}/${attempt.maxAttempts}`
        : undefined,
      failedKeys.length > 0
        ? '위에 적은 실패한 로케이터는 목록에서 제외하고, 다른 로케이터만 제안하세요.'
        : undefined,
      'JSON만 반환하세요. 형식은 {"suggestions":[{"strategy":"css|role|text|xpath|testid|label|placeholder","selector":"...","roleName":"...","reason":"..."}]} 입니다.',
      'selector는 strategy에 맞게 작성하세요. role이면 selector에 role 이름, roleName에 접근 가능한 이름을 넣으세요.',
      '현재 화면에 실제로 있는 요소만 제안하세요.',
      `HTML:\n${html}`,
    ]
      .filter((line): line is string => Boolean(line))
      .join('\n');

    const content = await this.completeWithOptionalImage(
      prompt,
      screenshot.toString('base64'),
    );
    return this.parseSuggestions(content);
  }

  private async completeWithOptionalImage(
    prompt: string,
    screenshotBase64: string,
  ): Promise<string> {
    try {
      return await this.llmClient.complete([
        {
          role: 'system',
          content:
            '당신은 웹 UI 로케이터 복구 도우미입니다. 설명 없이 JSON만 반환합니다.',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            {
              type: 'image_url',
              image_url: { url: `data:image/png;base64,${screenshotBase64}` },
            },
          ],
        },
      ]);
    } catch (error) {
      this.logger.warn(
        `이미지 포함 LLM 호출에 실패해 텍스트만으로 다시 분석합니다. ${
          error instanceof Error ? error.message : '알 수 없는 오류'
        }`,
      );
      return this.llmClient.complete([
        {
          role: 'system',
          content:
            '당신은 웹 UI 로케이터 복구 도우미입니다. 설명 없이 JSON만 반환합니다.',
        },
        { role: 'user', content: prompt },
      ]);
    }
  }

  private parseSuggestions(content: string): LocatorSuggestion[] {
    const jsonText = this.extractJson(content);
    const parsed = suggestionResponseSchema.parse(JSON.parse(jsonText));

    const suggestions: LocatorSuggestion[] = [];

    for (const item of parsed.suggestions) {
      const result = suggestionSchema.safeParse(item);
      if (!result.success) {
        this.logger.warn(
          `허용되지 않은 AI 로케이터 제안을 건너뜁니다. ${
            result.error.issues[0]?.message ?? '형식이 올바르지 않습니다.'
          }`,
        );
        continue;
      }

      suggestions.push({
        strategy: result.data.strategy,
        selector: result.data.selector,
        roleName: result.data.roleName ?? null,
        reason: result.data.reason,
      });

      if (suggestions.length >= MAX_SUGGESTIONS) {
        break;
      }
    }

    return suggestions;
  }

  private extractJson(content: string): string {
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return fenced[1].trim();
    }

    const start = content.indexOf('{');
    const end = content.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return content.slice(start, end + 1);
    }

    return content;
  }

  private async savePending(
    locator: ActiveLocator,
    suggestions: LocatorSuggestion[],
    attempt?: LocatorSuggestAttempt,
  ): Promise<AutomationLocatorAlt[]> {
    const currentMax = await this.prisma.automationLocatorAlt.aggregate({
      where: { locatorId: locator.id },
      _max: { priority: true },
    });
    let nextPriority = (currentMax._max.priority ?? 0) + 1;
    const saved: AutomationLocatorAlt[] = [];

    for (const suggestion of suggestions) {
      const exists = await this.prisma.automationLocatorAlt.findFirst({
        where: {
          locatorId: locator.id,
          strategy: suggestion.strategy,
          selector: suggestion.selector,
        },
      });
      if (exists) {
        if (exists.status === 'pending' || exists.status === 'active') {
          saved.push(exists);
        } else {
          this.rememberFailedSuggestion(attempt, suggestion);
          this.logger.warn(
            `${locator.siteCode} ${locator.locatorKey} 이미 실패한 로케이터 제안이라 다시 시도하지 않습니다. ${toSuggestionKey(suggestion)}`,
          );
        }
        continue;
      }

      const created = await this.prisma.automationLocatorAlt.create({
        data: {
          locatorId: locator.id,
          priority: nextPriority,
          strategy: suggestion.strategy,
          selector: suggestion.selector,
          roleName: suggestion.roleName,
          exactMatch: true,
          source: 'healed',
          status: 'pending',
        },
      });
      saved.push(created);
      nextPriority += 1;
    }

    return saved;
  }

  private async loadFailedKeys(
    locator: ActiveLocator,
    attempt?: LocatorSuggestAttempt,
  ): Promise<string[]> {
    const storedAlts = await this.prisma.automationLocatorAlt.findMany({
      where: {
        locatorId: locator.id,
        status: { in: ['active', 'rejected', 'promoted'] },
      },
    });
    const keys = [
      toSuggestionKey(locator),
      `${locator.strategy} ${locator.selector}`,
      ...locator.alts.flatMap((alt) => [
        toSuggestionKey(alt),
        `${alt.strategy} ${alt.selector}`,
      ]),
      ...storedAlts.flatMap((alt) => [
        toSuggestionKey(alt),
        `${alt.strategy} ${alt.selector}`,
      ]),
      ...(attempt?.failedSuggestions ?? []),
    ];

    return [...new Set(keys)];
  }

  private excludeFailedSuggestions(
    suggestions: LocatorSuggestion[],
    locator: ActiveLocator,
    failedKeys: string[],
    attempt?: LocatorSuggestAttempt,
  ): LocatorSuggestion[] {
    const failed = new Set(failedKeys);
    const kept: LocatorSuggestion[] = [];

    for (const suggestion of suggestions) {
      const key = toSuggestionKey(suggestion);
      if (
        failed.has(key) ||
        failed.has(`${suggestion.strategy} ${suggestion.selector}`)
      ) {
        this.rememberFailedSuggestion(attempt, suggestion);
        this.logger.warn(
          `${locator.siteCode} ${locator.locatorKey} 이전에 실패한 로케이터 제안을 제외합니다. ${key}`,
        );
        continue;
      }

      kept.push(suggestion);
    }

    return kept;
  }

  private rememberFailedSuggestion(
    attempt: LocatorSuggestAttempt | undefined,
    suggestion: LocatorSuggestion,
  ): void {
    if (!attempt) {
      return;
    }

    const keys = [
      toSuggestionKey(suggestion),
      `${suggestion.strategy} ${suggestion.selector}`,
    ];
    for (const key of keys) {
      if (!attempt.failedSuggestions.includes(key)) {
        attempt.failedSuggestions.push(key);
      }
    }
  }

  private formatSuggestions(suggestions: LocatorSuggestion[]): string {
    return suggestions
      .map((suggestion, index) => {
        const roleName = suggestion.roleName ? ` ${suggestion.roleName}` : '';
        return `${index + 1}) ${suggestion.strategy} ${suggestion.selector}${roleName}`;
      })
      .join(', ');
  }

  private clipHtml(html: string): string {
    const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    return withoutScripts.length > HTML_LIMIT
      ? `${withoutScripts.slice(0, HTML_LIMIT)}\n<!-- truncated -->`
      : withoutScripts;
  }
}
