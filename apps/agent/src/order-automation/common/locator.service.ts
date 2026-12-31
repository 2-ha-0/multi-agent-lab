import { Injectable } from '@nestjs/common';
import type { Locator, Page } from 'playwright';
import type {
  AutomationLocator,
  AutomationLocatorAlt,
  LocatorStrategy,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  LocatorSuggestService,
  toSuggestionKey,
} from './locator-suggest.service.js';
import {
  createPlaywrightLocator,
  type LocatorExecutionFailure,
} from './locator-diagnosis.js';
import { LoggerService } from './logger.service.js';

export type ActiveLocator = AutomationLocator & {
  alts: AutomationLocatorAlt[];
  usedAlt?: AutomationLocatorAlt;
  executionFailures?: LocatorExecutionFailure[];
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
const AI_HEAL_ATTEMPTS = 3;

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
    if (found) {
      return found;
    }

    const healed = await this.healWithAi(page, locator);
    if (healed) {
      return healed;
    }

    throw new Error(
      `${locator.siteCode} ${locator.locatorKey} 로케이터를 찾지 못했습니다. AI 제안 ${AI_HEAL_ATTEMPTS}회 시도 후에도 실패했습니다.`,
    );
  }

  async fill(page: Page, locator: ActiveLocator, value: string): Promise<void> {
    await this.perform(page, locator, async (target) => {
      await target.fill(value);
    });
  }

  async click(page: Page, locator: ActiveLocator): Promise<void> {
    await this.perform(page, locator, async (target) => {
      if (!(await this.isClickActionTarget(target))) {
        throw new Error('클릭할 수 없는 요소입니다.');
      }

      await target.click();
    });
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

  private async healWithAi(
    page: Page,
    locator: ActiveLocator,
    action?: (target: Locator) => Promise<void>,
  ): Promise<Locator | null> {
    const failedSuggestions: string[] = [];

    for (let attempt = 1; attempt <= AI_HEAL_ATTEMPTS; attempt += 1) {
      try {
        const suggestions = await this.locatorSuggestService.suggestAndSave(
          page,
          locator,
          {
            attempt,
            maxAttempts: AI_HEAL_ATTEMPTS,
            failedSuggestions,
          },
        );

        for (const suggestion of suggestions) {
          const candidate = {
            strategy: suggestion.strategy,
            selector: suggestion.selector,
            roleName: suggestion.roleName,
            exactMatch: suggestion.exactMatch,
            hasText: suggestion.hasText,
            filterSelector: suggestion.filterSelector,
            nthIndex: suggestion.nthIndex,
          };
          const recordedCount = locator.executionFailures?.length ?? 0;
          const match = await this.tryCandidate(
            page,
            candidate,
            true,
            ALT_TIMEOUT_MS,
            action,
            locator,
          );
          const suggestionText = toSuggestionKey(suggestion);

          if (match) {
            suggestion.nthIndex = match.nthIndex;
            locator.usedAlt = suggestion;
            await this.rememberNthIndex(locator, match.nthIndex, suggestion);
            this.logger.warn(
              `${locator.siteCode} ${locator.locatorKey} AI 제안 로케이터를 사용합니다. ${suggestionText}${this.formatNth(match.nthIndex)}`,
            );
            return match.target;
          }

          if (!failedSuggestions.includes(suggestionText)) {
            failedSuggestions.push(suggestionText);
          }
          this.logSuggestionFailure(locator, suggestionText, recordedCount);
          await this.rejectSuggestion(locator, suggestion);
        }
      } catch (error) {
        this.logger.error(
          `${locator.siteCode} ${locator.locatorKey} AI 대체 로케이터 제안에 실패했습니다. ${
            error instanceof Error ? error.message : '알 수 없는 오류'
          }`,
        );
      }

      this.logger.warn(
        `${locator.siteCode} ${locator.locatorKey} AI 제안 로케이터 ${attempt}/${AI_HEAL_ATTEMPTS}회 시도에 실패했습니다.`,
      );
    }

    return null;
  }

  private logSuggestionFailure(
    locator: ActiveLocator,
    suggestionText: string,
    recordedCount: number,
  ): void {
    const errors = (locator.executionFailures ?? []).slice(recordedCount);
    const detail =
      errors.length > 0
        ? errors
            .map((error) => `[${error.stage}] ${error.errorMessage}`)
            .join(' | ')
        : '기록된 실행 오류가 없습니다.';

    this.logger.warn(
      `${locator.siteCode} ${locator.locatorKey} AI 제안 로케이터 시도에 실패했습니다. ${suggestionText} ${detail}`,
    );
  }

  private async rejectSuggestion(
    locator: ActiveLocator,
    suggestion: AutomationLocatorAlt,
  ): Promise<void> {
    if (suggestion.source !== 'healed') {
      return;
    }

    try {
      await this.prisma.automationLocatorAlt.update({
        where: { id: suggestion.id },
        data: { status: 'rejected' },
      });
    } catch {
      this.logger.warn(
        `${locator.siteCode} ${locator.locatorKey} 실패한 AI 제안 로케이터를 rejected로 바꾸지 못했습니다.`,
      );
    }
  }

  private async perform(
    page: Page,
    locator: ActiveLocator,
    action: (target: Locator) => Promise<void>,
  ): Promise<void> {
    const acted = await this.findVisible(page, locator, true, action);
    if (acted) {
      return;
    }

    const healed = await this.healWithAi(page, locator, action);
    if (healed) {
      return;
    }

    throw new Error(
      `${locator.siteCode} ${locator.locatorKey} 로케이터를 찾지 못했습니다. AI 제안 ${AI_HEAL_ATTEMPTS}회 시도 후에도 실패했습니다.`,
    );
  }

  private async tryCandidate(
    page: Page,
    candidate: LocatorCandidate,
    wait: boolean,
    timeout: number,
    action?: (target: Locator) => Promise<void>,
    locator?: ActiveLocator,
  ): Promise<{ target: Locator; nthIndex: number | null } | null> {
    const base = this.createFilteredLocator(page, candidate);
    const indexes = await this.resolveNthIndexes(
      base,
      candidate,
      wait,
      timeout,
      locator,
    );

    for (const nthIndex of indexes) {
      const target = base.nth(nthIndex);

      try {
        if (wait) {
          await target.waitFor({
            state: 'visible',
            timeout: nthIndex === indexes[0] ? timeout : ALT_TIMEOUT_MS,
          });
        } else if (!(await target.isVisible())) {
          continue;
        }

        if (action) {
          await action(target);
        }

        return {
          target,
          nthIndex: this.toStoredNthIndex(candidate, indexes, nthIndex),
        };
      } catch (error) {
        this.recordExecutionFailure(
          locator,
          candidate,
          action ? locator?.action ?? 'action' : wait ? 'wait' : 'locate',
          error,
        );
        continue;
      }
    }

    return null;
  }

  private async findVisible(
    page: Page,
    locator: ActiveLocator,
    wait: boolean,
    action?: (target: Locator) => Promise<void>,
  ): Promise<Locator | null> {
    const candidates = this.toCandidates(locator);

    for (const [index, candidate] of candidates.entries()) {
      if (wait && index > 0) {
        const count = await this.createFilteredLocator(page, candidate).count();
        if (count === 0) {
          continue;
        }
      }

      const match = await this.tryCandidate(
        page,
        candidate,
        wait,
        this.getWaitTimeout(locator, index),
        action,
        locator,
      );
      if (!match) {
        continue;
      }

      if (index > 0) {
        locator.alts[index - 1].nthIndex = match.nthIndex;
        locator.usedAlt = locator.alts[index - 1];
        await this.rememberNthIndex(
          locator,
          match.nthIndex,
          locator.alts[index - 1],
        );
        this.logger.warn(
          `${locator.siteCode} ${locator.locatorKey} 기본 로케이터를 찾지 못해 대체 로케이터를 사용합니다. ${candidate.strategy} ${candidate.selector}${this.formatNth(match.nthIndex)}`,
        );
      } else {
        locator.nthIndex = match.nthIndex;
        await this.rememberNthIndex(locator, match.nthIndex);
      }

      return match.target;
    }

    return null;
  }

  private async resolveNthIndexes(
    base: Locator,
    candidate: LocatorCandidate,
    wait: boolean,
    timeout: number,
    locator?: ActiveLocator,
  ): Promise<number[]> {
    if (candidate.nthIndex !== null) {
      return [candidate.nthIndex];
    }

    if (wait) {
      try {
        await base.first().waitFor({
          state: 'visible',
          timeout,
        });
      } catch (error) {
        this.recordExecutionFailure(locator, candidate, 'wait', error);
        return [];
      }
    }

    const count = await base.count();
    return Array.from({ length: count }, (_, index) => index);
  }

  private toStoredNthIndex(
    candidate: LocatorCandidate,
    indexes: number[],
    nthIndex: number,
  ): number | null {
    if (candidate.nthIndex !== null) {
      return candidate.nthIndex;
    }

    return indexes.length > 1 ? nthIndex : null;
  }

  private async rememberNthIndex(
    locator: ActiveLocator,
    nthIndex: number | null,
    alt?: AutomationLocatorAlt,
  ): Promise<void> {
    try {
      if (alt) {
        if (alt.nthIndex === nthIndex) {
          return;
        }

        alt.nthIndex = nthIndex;
        await this.prisma.automationLocatorAlt.update({
          where: { id: alt.id },
          data: { nthIndex },
        });
        return;
      }

      if (locator.nthIndex === nthIndex) {
        return;
      }

      locator.nthIndex = nthIndex;
      await this.prisma.automationLocator.update({
        where: { id: locator.id },
        data: { nthIndex },
      });
    } catch {
      this.logger.warn(
        `${locator.siteCode} ${locator.locatorKey} nthIndex를 저장하지 못했습니다.`,
      );
    }
  }

  private async isClickActionTarget(target: Locator): Promise<boolean> {
    try {
      return await target.evaluate((element) => {
        const tag = element.tagName.toLowerCase();
        if (tag === 'button' || tag === 'a' || tag === 'summary') {
          return true;
        }

        if (tag === 'input') {
          const type = (element as HTMLInputElement).type;
          return ['button', 'submit', 'reset', 'checkbox', 'radio', 'image'].includes(
            type,
          );
        }

        const role = element.getAttribute('role');
        return role === 'button' || role === 'link' || role === 'menuitem';
      });
    } catch {
      return true;
    }
  }

  private formatNth(nthIndex: number | null): string {
    return nthIndex === null ? '' : ` nth=${nthIndex}`;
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

  private createFilteredLocator(
    page: Page,
    candidate: LocatorCandidate,
  ): Locator {
    return createPlaywrightLocator(page, candidate);
  }

  private recordExecutionFailure(
    locator: ActiveLocator | undefined,
    candidate: LocatorCandidate,
    stage: string,
    error: unknown,
  ): void {
    if (!locator) {
      return;
    }

    locator.executionFailures ??= [];
    locator.executionFailures.push({
      ...candidate,
      stage,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
  }
}

