import { Injectable } from '@nestjs/common';
import type { AutomationLocator } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class LocatorService {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveMap(
    siteCode: string,
    locatorKeys: string[],
  ): Promise<Map<string, AutomationLocator>> {
    let locators: AutomationLocator[];

    try {
      locators = await this.prisma.automationLocator.findMany({
        where: {
          siteCode,
          locatorKey: { in: locatorKeys },
          status: 'active',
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

  cssSelector(locator: AutomationLocator): string {
    if (locator.strategy !== 'css') {
      throw new Error(
        `${locator.locatorKey} 로케이터 전략 ${locator.strategy}은 아직 지원하지 않습니다.`,
      );
    }

    return locator.selector;
  }
}
