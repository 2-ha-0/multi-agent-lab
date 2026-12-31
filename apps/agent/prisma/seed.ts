import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createPrismaPgAdapter } from '../src/prisma/prisma-adapter.js';

type LocatorStrategy =
  | 'css'
  | 'role'
  | 'text'
  | 'testid'
  | 'label'
  | 'placeholder';

type LocatorAltSeed = {
  priority: number;
  strategy: LocatorStrategy;
  selector: string;
  roleName?: string;
};

type LocatorSeed = {
  pageKey: string;
  locatorKey: string;
  action: 'fill' | 'click' | 'wait';
  strategy?: LocatorStrategy;
  selector: string;
  roleName?: string;
  alts: LocatorAltSeed[];
};

const SITE_A_LOCATORS: LocatorSeed[] = [
  {
    pageKey: 'login',
    locatorKey: 'login.username',
    action: 'fill',
    selector: '#username',
    alts: [
      { priority: 1, strategy: 'testid', selector: 'login-username' },
      { priority: 2, strategy: 'label', selector: '아이디' },
      { priority: 3, strategy: 'placeholder', selector: '아이디를 입력하세요' },
      { priority: 4, strategy: 'css', selector: 'input[name="username"]' },
      { priority: 5, strategy: 'css', selector: '#user-id' },
      { priority: 6, strategy: 'css', selector: '#account-email' },
      { priority: 7, strategy: 'testid', selector: 'renewed-account' },
      { priority: 8, strategy: 'label', selector: '이메일' },
    ],
  },
  {
    pageKey: 'login',
    locatorKey: 'login.password',
    action: 'fill',
    selector: '#password',
    alts: [
      { priority: 1, strategy: 'testid', selector: 'login-password' },
      { priority: 2, strategy: 'label', selector: '비밀번호' },
      { priority: 3, strategy: 'placeholder', selector: '비밀번호를 입력하세요' },
      { priority: 4, strategy: 'css', selector: 'input[name="password"]' },
      { priority: 5, strategy: 'css', selector: '#passwd' },
      { priority: 6, strategy: 'css', selector: '#account-secret' },
      { priority: 7, strategy: 'testid', selector: 'renewed-secret' },
      { priority: 8, strategy: 'label', selector: '패스워드' },
    ],
  },
  {
    pageKey: 'login',
    locatorKey: 'login.submit',
    action: 'click',
    selector: '#login-button',
    alts: [
      { priority: 1, strategy: 'testid', selector: 'login-submit' },
      {
        priority: 2,
        strategy: 'role',
        selector: 'button',
        roleName: '로그인',
      },
      { priority: 3, strategy: 'text', selector: '로그인' },
      { priority: 4, strategy: 'css', selector: '#sign-in-btn' },
      { priority: 5, strategy: 'css', selector: '#enter-portal' },
      { priority: 6, strategy: 'testid', selector: 'renewed-enter' },
      {
        priority: 7,
        strategy: 'role',
        selector: 'button',
        roleName: '접속하기',
      },
    ],
  },
  {
    pageKey: 'login',
    locatorKey: 'login.error',
    action: 'wait',
    selector: '#login-error',
    alts: [
      { priority: 1, strategy: 'role', selector: 'alert' },
      { priority: 2, strategy: 'text', selector: '로그인에 실패했습니다.' },
      { priority: 3, strategy: 'css', selector: '#auth-failure' },
      {
        priority: 4,
        strategy: 'text',
        selector: '계정 정보를 다시 확인해 주세요.',
      },
    ],
  },
  {
    pageKey: 'home',
    locatorKey: 'home.success',
    action: 'wait',
    selector: '#login-success',
    alts: [
      { priority: 1, strategy: 'text', selector: '계정으로 로그인했습니다' },
    ],
  },
  {
    pageKey: 'home',
    locatorKey: 'home.processMenu',
    action: 'click',
    strategy: 'role',
    selector: 'link',
    roleName: '프로세스',
    alts: [
      {
        priority: 1,
        strategy: 'css',
        selector: 'a[href="/work-designer/develop"]',
      },
      { priority: 2, strategy: 'text', selector: '프로세스' },
    ],
  },
  {
    pageKey: 'process',
    locatorKey: 'process.create',
    action: 'click',
    strategy: 'role',
    selector: 'button',
    roleName: '프로세스 만들기',
    alts: [{ priority: 1, strategy: 'text', selector: '프로세스 만들기' }],
  },
  {
    pageKey: 'process',
    locatorKey: 'process.createDialog',
    action: 'wait',
    strategy: 'role',
    selector: 'heading',
    roleName: '프로세스 만들기',
    alts: [
      {
        priority: 1,
        strategy: 'placeholder',
        selector: '프로세스 이름을 입력해 주세요.',
      },
    ],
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
    let createdLocators = 0;
    let skippedLocators = 0;
    let createdAlts = 0;
    let skippedAlts = 0;

    for (const locator of SITE_A_LOCATORS) {
      const existing = await prisma.automationLocator.findUnique({
        where: {
          siteCode_locatorKey: {
            siteCode: 'SITE_A',
            locatorKey: locator.locatorKey,
          },
        },
        include: {
          alts: {
            select: { priority: true },
          },
        },
      });

      const saved =
        existing ??
        (await prisma.automationLocator.create({
          data: {
            siteCode: 'SITE_A',
            pageKey: locator.pageKey,
            locatorKey: locator.locatorKey,
            action: locator.action,
            strategy: locator.strategy ?? 'css',
            selector: locator.selector,
            roleName: locator.roleName,
            timeoutMs: 20_000,
            status: 'active',
          },
        }));

      if (existing) {
        skippedLocators += 1;
      } else {
        createdLocators += 1;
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

      const existingPriorities = new Set(
        existing?.alts.map((alt) => alt.priority) ?? [],
      );

      for (const alt of locator.alts) {
        if (existingPriorities.has(alt.priority)) {
          skippedAlts += 1;
          continue;
        }

        await prisma.automationLocatorAlt.create({
          data: {
            locatorId: saved.id,
            priority: alt.priority,
            strategy: alt.strategy,
            selector: alt.selector,
            roleName: alt.roleName,
            exactMatch: true,
            source: 'seed',
            status: 'active',
          },
        });
        createdAlts += 1;
      }
    }

    console.log(
      `SITE_A locator seed complete. createdLocators=${createdLocators} skippedLocators=${skippedLocators} createdAlts=${createdAlts} skippedAlts=${skippedAlts}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
