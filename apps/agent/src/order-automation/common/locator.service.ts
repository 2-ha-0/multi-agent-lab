import { Injectable } from '@nestjs/common';
import type { Locator, Page } from 'playwright';
import type {
  AutomationLocator,
  AutomationLocatorAlt,
  LocatorStrategy,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LocatorSuggestService } from './locator-suggest.service.js';
import { LoggerService } from './logger.service.js';

export type ActiveLocator = AutomationLocator & {
  alts: AutomationLocatorAlt[];
  usedAlt?: AutomationLocatorAlt;
};

type LocatorCandidate = {
  strategy: LocatorStrategy;
  selector: string;
  roleName: string | null;
  exactMatch: boolean;
  hasText: string | null;
  filterSelector: string | null;
  nthIndex: number | null;
};

const ALT_TIMEOUT_MS = 2_000;
const PRIMARY_FALLBACK_TIMEOUT_MS = 3_000;

@Injectable()
export class LocatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: LoggerService,
    private readonly locatorSuggestService: LocatorSuggestService,
  ) {}

  async getActiveMap(
    siteCode: string,
    locatorKeys: string[],
  ): Promise<Map<string, ActiveLocator>> {
    let locators: ActiveLocator[];

    try {
      locators = await this.prisma.automationLocator.findMany({
        where: {
          siteCode,
          locatorKey: { in: locatorKeys },
          status: 'active',
        },
        include: {
          alts: {
            where: { status: 'active' },
            orderBy: { priority: 'asc' },
          },
        },
      });
    } catch {
      throw new Error(`${siteCode} 로케이터를 DB에서 읽지 못했습니다.`);
    }
    const locatorMap = new Map(
      locators.map((locator) => [locator.locatorKey, locator]),
    );
    const missingKeys = locatorKeys.filter((key) => !locatorMap.has(key));

    if (missingKeys.length > 0) {
      throw new Error(
        `${siteCode} 로케이터를 DB에서 찾지 못했습니다. ${missingKeys.join(', ')}`,
      );
    }

    return locatorMap;
  }

  async waitFor(page: Page, locator: ActiveLocator): Promise<Locator> {
    const found = await this.findVisible(page, locator, true);
    if (!found) {
      const suggestionText = await this.suggestAfterMiss(page, locator);
      throw new Error(
        `${locator.siteCode} ${locator.locatorKey} 로케이터를 찾지 못했습니다.${suggestionText}`,
      );
    }

    return found;
  }

  async fill(page: Page, locator: ActiveLocator, value: string): Promise<void> {
    const target = await this.waitFor(page, locator);
    await target.fill(value);
  }

  async click(page: Page, locator: ActiveLocator): Promise<void> {
    const target = await this.waitFor(page, locator);
    await target.click();
  }

  async isVisible(page: Page, locator: ActiveLocator): Promise<boolean> {
    return (await this.findVisible(page, locator, false)) !== null;
  }

  async promoteUsed(
    locators: Iterable<ActiveLocator>,
    requestId?: string,
  ): Promise<void> {
    for (const locator of locators) {
      if (!locator.usedAlt) {
        continue;
      }

      await this.promote(locator, locator.usedAlt, requestId);
    }
  }

  private async suggestAfterMiss(
    page: Page,
    locator: ActiveLocator,
  ): Promise<string> {
    try {
      const suggestions = await this.locatorSuggestService.suggestAndSave(
        page,
        locator,
      );
      if (suggestions.length === 0) {
        return '';
      }

      return ` AI 제안: ${suggestions
        .map((suggestion) => `${suggestion.strategy} ${suggestion.selector}`)
        .join(', ')}`;
    } catch (error) {
      this.logger.error(
        `${locator.siteCode} ${locator.locatorKey} AI 대체 로케이터 제안에 실패했습니다. ${
          error instanceof Error ? error.message : '알 수 없는 오류'
        }`,
      );
      return '';
    }
  }

  private async findVisible(
    page: Page,
    locator: ActiveLocator,
    wait: boolean,
  ): Promise<Locator | null> {
    const candidates = this.toCandidates(locator);

    for (const [index, candidate] of candidates.entries()) {
      const target = this.toPlaywrightLocator(page, candidate);

      try {
        if (wait) {
          if (index > 0 && (await target.count()) === 0) {
            continue;
          }

          await target.waitFor({
            state: 'visible',
            timeout: this.getWaitTimeout(locator, index),
          });
        } else if (!(await target.isVisible())) {
          continue;
        }

        if (index > 0) {
          locator.usedAlt = locator.alts[index - 1];
          this.logger.warn(
            `${locator.siteCode} ${locator.locatorKey} 기본 로케이터를 찾지 못해 대체 로케이터를 사용합니다. ${candidate.strategy} ${candidate.selector}`,
          );
        }

        return target;
      } catch {
        continue;
      }
    }

    return null;
  }

  private async promote(
    locator: ActiveLocator,
    alt: AutomationLocatorAlt,
    requestId?: string,
  ): Promise<void> {
    const nextVersion = locator.version + 1;

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.automationLocator.update({
          where: { id: locator.id },
          data: {
            strategy: alt.strategy,
            selector: alt.selector,
            roleName: alt.roleName,
            exactMatch: alt.exactMatch,
            hasText: alt.hasText,
            filterSelector: alt.filterSelector,
            nthIndex: alt.nthIndex,
            status: 'active',
            version: nextVersion,
          },
        });
        await tx.automationLocatorAlt.update({
          where: { id: alt.id },
          data: { status: 'promoted' },
        });
        await tx.automationLocatorHistory.create({
          data: {
            locatorId: locator.id,
            altId: alt.id,
            version: nextVersion,
            changeType: 'promoted',
            beforeStrategy: locator.strategy,
            beforeSelector: locator.selector,
            beforeRoleName: locator.roleName,
            beforeExactMatch: locator.exactMatch,
            beforeHasText: locator.hasText,
            beforeFilterSelector: locator.filterSelector,
            beforeNthIndex: locator.nthIndex,
            afterStrategy: alt.strategy,
            afterSelector: alt.selector,
            afterRoleName: alt.roleName,
            afterExactMatch: alt.exactMatch,
            afterHasText: alt.hasText,
            afterFilterSelector: alt.filterSelector,
            afterNthIndex: alt.nthIndex,
            changeSource: 'heal',
            reason: '대체 로케이터로 성공해 현재 로케이터로 반영',
            requestId,
          },
        });
      });
    } catch {
      throw new Error(
        `${locator.siteCode} ${locator.locatorKey} 대체 로케이터를 현재 로케이터로 저장하지 못했습니다.`,
      );
    }

    locator.strategy = alt.strategy;
    locator.selector = alt.selector;
    locator.roleName = alt.roleName;
    locator.exactMatch = alt.exactMatch;
    locator.hasText = alt.hasText;
    locator.filterSelector = alt.filterSelector;
    locator.nthIndex = alt.nthIndex;
    locator.version = nextVersion;
    locator.usedAlt = undefined;
    this.logger.info(
      `${locator.siteCode} ${locator.locatorKey} 현재 로케이터를 ${alt.strategy} ${alt.selector}로 업데이트했습니다.`,
    );
  }

  private getWaitTimeout(locator: ActiveLocator, index: number): number {
    if (index > 0) {
      return ALT_TIMEOUT_MS;
    }

    if (locator.alts.length > 0) {
      return Math.min(locator.timeoutMs, PRIMARY_FALLBACK_TIMEOUT_MS);
    }

    return locator.timeoutMs;
  }

  private toCandidates(locator: ActiveLocator): LocatorCandidate[] {
    return [
      {
        strategy: locator.strategy,
        selector: locator.selector,
        roleName: locator.roleName,
        exactMatch: locator.exactMatch,
        hasText: locator.hasText,
        filterSelector: locator.filterSelector,
        nthIndex: locator.nthIndex,
      },
      ...locator.alts.map((alt) => ({
        strategy: alt.strategy,
        selector: alt.selector,
        roleName: alt.roleName,
        exactMatch: alt.exactMatch,
        hasText: alt.hasText,
        filterSelector: alt.filterSelector,
        nthIndex: alt.nthIndex,
      })),
    ];
  }

  private toPlaywrightLocator(page: Page, candidate: LocatorCandidate): Locator {
    let target = this.createBaseLocator(page, candidate);

    if (candidate.filterSelector) {
      target = target.locator(candidate.filterSelector);
    }

    if (candidate.hasText) {
      target = target.filter({ hasText: candidate.hasText });
    }

    if (candidate.nthIndex !== null) {
      return target.nth(candidate.nthIndex);
    }

    return target.first();
  }

  private createBaseLocator(page: Page, candidate: LocatorCandidate): Locator {
    switch (candidate.strategy) {
      case 'css':
        return page.locator(candidate.selector);
      case 'xpath':
        return page.locator(`xpath=${candidate.selector}`);
      case 'testid':
        return page.getByTestId(candidate.selector);
      case 'label':
        return page.getByLabel(candidate.selector, {
          exact: candidate.exactMatch,
        });
      case 'placeholder':
        return page.getByPlaceholder(candidate.selector, {
          exact: candidate.exactMatch,
        });
      case 'text':
        return page.getByText(candidate.selector, {
          exact: candidate.exactMatch,
        });
      case 'role':
        return page.getByRole(
          candidate.selector as Parameters<Page['getByRole']>[0],
          {
            name: candidate.roleName ?? undefined,
            exact: candidate.exactMatch,
          },
        );
      default:
        throw new Error(
          `지원하지 않는 로케이터 전략입니다. ${String(candidate.strategy)}`,
        );
    }
  }
}

