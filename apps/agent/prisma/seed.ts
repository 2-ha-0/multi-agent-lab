import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createPrismaPgAdapter } from '../src/prisma/prisma-adapter.js';

const SITE_A_LOCATORS = [
  {
    pageKey: 'login',
    locatorKey: 'login.username',
    action: 'fill' as const,
    selector: '#username',
  },
  {
    pageKey: 'login',
    locatorKey: 'login.password',
    action: 'fill' as const,
    selector: '#password',
  },
  {
    pageKey: 'login',
    locatorKey: 'login.submit',
    action: 'click' as const,
    selector: '#login-button',
  },
  {
    pageKey: 'login',
    locatorKey: 'login.error',
    action: 'wait' as const,
    selector: '#login-error',
  },
  {
    pageKey: 'home',
    locatorKey: 'home.success',
    action: 'wait' as const,
    selector: '#login-success',
  },
];

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL이 없습니다.');
  }

  const adapter = createPrismaPgAdapter(connectionString);
  const prisma = new PrismaClient({ adapter });

  try {
    for (const locator of SITE_A_LOCATORS) {
      const existing = await prisma.automationLocator.findUnique({
        where: {
          siteCode_locatorKey: {
            siteCode: 'SITE_A',
            locatorKey: locator.locatorKey,
          },
        },
      });

      const saved = await prisma.automationLocator.upsert({
        where: {
          siteCode_locatorKey: {
            siteCode: 'SITE_A',
            locatorKey: locator.locatorKey,
          },
        },
        update: {
          pageKey: locator.pageKey,
          action: locator.action,
          strategy: 'css',
          selector: locator.selector,
          timeoutMs: 20_000,
          status: 'active',
        },
        create: {
          siteCode: 'SITE_A',
          pageKey: locator.pageKey,
          locatorKey: locator.locatorKey,
          action: locator.action,
          strategy: 'css',
          selector: locator.selector,
          timeoutMs: 20_000,
          status: 'active',
        },
      });

      if (!existing) {
        await prisma.automationLocatorHistory.create({
          data: {
            locatorId: saved.id,
            version: saved.version,
            changeType: 'created',
            afterStrategy: saved.strategy,
            afterSelector: saved.selector,
            afterExactMatch: saved.exactMatch,
            changeSource: 'seed',
            reason: 'SITE_A 로그인 플로우 초기 로케이터',
          },
        });
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
