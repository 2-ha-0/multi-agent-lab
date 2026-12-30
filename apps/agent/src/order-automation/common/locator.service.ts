import { Injectable } from '@nestjs/common';
import type { Locator, Page } from 'playwright';
import type {
  AutomationLocator,
  AutomationLocatorAlt,
  LocatorStrategy,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LoggerService } from './logger.service.js';

export type ActiveLocator = AutomationLocator & {
  alts: AutomationLocatorAlt[];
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
      throw new Error(
        `${locator.siteCode} ${locator.locatorKey} 로케이터를 찾지 못했습니다.`,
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
