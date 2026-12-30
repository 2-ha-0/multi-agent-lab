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

    const suggestions = await this.suggest(page, locator, attempt);
    if (suggestions.length === 0) {
      this.logger.warn(
        `${locator.siteCode} ${locator.locatorKey} AI가 대체 로케이터를 제안하지 못했습니다.`,
      );
      return [];
    }

    const saved = await this.savePending(locator, suggestions);
    this.logger.info(
      `${locator.siteCode} ${locator.locatorKey} AI 대체 로케이터 ${saved.length}건을 pending으로 저장했습니다.`,
    );
    return saved;
  }

  private async suggest(
    page: Page,
    locator: ActiveLocator,
    attempt?: LocatorSuggestAttempt,
  ): Promise<LocatorSuggestion[]> {
    const html = this.clipHtml(await page.content());
    const screenshot = await page.screenshot({ fullPage: true, type: 'png' });
    const failed = [
      `${locator.strategy} ${locator.selector}`,
      ...locator.alts.map((alt) => `${alt.strategy} ${alt.selector}`),
    ].join(', ');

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
      attempt && attempt.failedSuggestions.length > 0
        ? `이전에 실패한 AI 제안: ${attempt.failedSuggestions.join(', ')}`
        : undefined,
      attempt && attempt.failedSuggestions.length > 0
        ? '이전에 실패한 AI 제안과 다른 로케이터를 제안하세요.'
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

  private clipHtml(html: string): string {
    const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    return withoutScripts.length > HTML_LIMIT
      ? `${withoutScripts.slice(0, HTML_LIMIT)}\n<!-- truncated -->`
      : withoutScripts;
  }
}
