import { Injectable } from '@nestjs/common';
import type { Page } from 'playwright';
import { z } from 'zod';
import type { LocatorStrategy } from '../../generated/prisma/client.js';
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

const suggestionResponseSchema = z.object({
  suggestions: z.array(suggestionSchema).max(5),
});

export type LocatorSuggestion = {
  strategy: LocatorStrategy;
  selector: string;
  roleName: string | null;
  reason?: string;
};

const HTML_LIMIT = 20_000;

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
  ): Promise<LocatorSuggestion[]> {
    this.logger.warn(
      `${locator.siteCode} ${locator.locatorKey} 기본/대체 로케이터가 모두 실패해 AI 화면 분석을 시작합니다.`,
    );

    const suggestions = await this.suggest(page, locator);
    if (suggestions.length === 0) {
      this.logger.warn(
        `${locator.siteCode} ${locator.locatorKey} AI가 대체 로케이터를 제안하지 못했습니다.`,
      );
      return [];
    }

    await this.savePending(locator, suggestions);
    this.logger.info(
      `${locator.siteCode} ${locator.locatorKey} AI 대체 로케이터 ${suggestions.length}건을 pending으로 저장했습니다.`,
    );
    return suggestions;
  }

  private async suggest(
    page: Page,
    locator: ActiveLocator,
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
      'JSON만 반환하세요. 형식은 {"suggestions":[{"strategy":"css|role|text|xpath|testid|label|placeholder","selector":"...","roleName":"...","reason":"..."}]} 입니다.',
      'selector는 strategy에 맞게 작성하세요. role이면 selector에 role 이름, roleName에 접근 가능한 이름을 넣으세요.',
      '현재 화면에 실제로 있는 요소만 제안하세요.',
      `HTML:\n${html}`,
    ].join('\n');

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

    return parsed.suggestions.map((suggestion) => ({
      strategy: suggestion.strategy,
      selector: suggestion.selector,
      roleName: suggestion.roleName ?? null,
      reason: suggestion.reason,
    }));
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
  ): Promise<void> {
    const currentMax = await this.prisma.automationLocatorAlt.aggregate({
      where: { locatorId: locator.id },
      _max: { priority: true },
    });
    let nextPriority = (currentMax._max.priority ?? 0) + 1;

    for (const suggestion of suggestions) {
      const exists = await this.prisma.automationLocatorAlt.findFirst({
        where: {
          locatorId: locator.id,
          strategy: suggestion.strategy,
          selector: suggestion.selector,
        },
      });
      if (exists) {
        continue;
      }

      await this.prisma.automationLocatorAlt.create({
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
      nextPriority += 1;
    }
  }

  private clipHtml(html: string): string {
    const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    return withoutScripts.length > HTML_LIMIT
      ? `${withoutScripts.slice(0, HTML_LIMIT)}\n<!-- truncated -->`
      : withoutScripts;
  }
}
