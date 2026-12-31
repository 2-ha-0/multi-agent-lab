import { chromium, type Browser, type Page } from 'playwright';
import {
  classifyFailure,
  collectInteractiveElements,
  diagnoseCandidates,
  type LocatorCandidateRef,
  type LocatorExecutionFailure,
} from './locator-diagnosis.js';

const NESTED_BUTTON_HTML = `
<div class="w-flex-box css-k008qs">
  <button class="w-button css-4krxnn css-13s6s3s css-qomk8e" aria-label="create-process">
    <span class="css-1jq1zjn">
      <div class="w-flex-box css-171onha">프로세스 만들기</div>
    </span>
  </button>
</div>
`;

function candidate(
  overrides: Partial<LocatorCandidateRef> = {},
): LocatorCandidateRef {
  return {
    strategy: 'text',
    selector: '프로세스 만들기',
    roleName: null,
    exactMatch: true,
    hasText: null,
    filterSelector: null,
    nthIndex: null,
    ...overrides,
  };
}

function failure(
  target: LocatorCandidateRef,
  errorMessage: string,
  stage = 'click',
): LocatorExecutionFailure {
  return { ...target, stage, errorMessage };
}

describe('classifyFailure', () => {
  it('returns NOT_FOUND when nothing matched', () => {
    expect(
      classifyFailure({
        errorMessage: 'Timeout 3000ms exceeded.',
        matchCount: 0,
        visible: null,
        enabled: null,
      }),
    ).toBe('NOT_FOUND');
  });

  it('returns OTHER when the cause cannot be determined', () => {
    expect(
      classifyFailure({
        errorMessage: '클릭할 수 없는 요소입니다.',
        matchCount: 1,
        visible: true,
        enabled: true,
      }),
    ).toBe('OTHER');
  });
});

describe('locator diagnosis', () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });

  afterAll(async () => {
    await browser.close();
  });

  beforeEach(async () => {
    page = await browser.newPage();
  });

  afterEach(async () => {
    await page.close();
  });

  it('reports the nested create-process button behind a text match', async () => {
    await page.setContent(NESTED_BUTTON_HTML);
    const textLocator = candidate();
    const diagnoses = await diagnoseCandidates(
      page,
      [textLocator],
      [failure(textLocator, '클릭할 수 없는 요소입니다.')],
      'click',
    );
    const matched = diagnoses[0]?.matchedElement;

    expect(diagnoses[0]?.matchCount).toBe(1);
    expect(diagnoses[0]?.errorMessage).toBe('클릭할 수 없는 요소입니다.');
    expect(diagnoses[0]?.failureType).toBe('OTHER');
    expect(matched?.tagName).toBe('DIV');
    expect(matched?.parentTagName).toBe('SPAN');
    expect(matched?.closestInteractiveTagName).toBe('BUTTON');
    expect(matched?.closestInteractiveAriaLabel).toBe('create-process');
    expect(matched?.closestInteractiveAccessibleName).toBe('create-process');
  });

  it('returns NOT_FOUND and a null matched element when the locator is missing', async () => {
    await page.setContent(NESTED_BUTTON_HTML);
    const missing = candidate({
      strategy: 'css',
      selector: '#does-not-exist',
    });
    const diagnoses = await diagnoseCandidates(
      page,
      [missing],
      [failure(missing, 'Timeout 3000ms exceeded.', 'wait')],
      'wait',
    );

    expect(diagnoses[0]?.failureType).toBe('NOT_FOUND');
    expect(diagnoses[0]?.matchedElement).toBeNull();
    expect(diagnoses[0]?.timedOut).toBe(true);
    expect(diagnoses[0]?.errorMessage).toBe('Timeout 3000ms exceeded.');
  });

  it('marks multiple button matches without guessing a different cause', async () => {
    await page.setContent(`
      <button>프로세스 만들기</button>
      <button>프로세스 만들기</button>
    `);
    const roleLocator = candidate({
      strategy: 'role',
      selector: 'button',
      roleName: '프로세스 만들기',
    });
    const diagnoses = await diagnoseCandidates(page, [roleLocator], [], 'click');

    expect(diagnoses[0]?.matchCount).toBe(2);
    expect(diagnoses[0]?.multipleMatches).toBe(true);
    expect(diagnoses[0]?.matchedElements).toHaveLength(2);
  });

  it('reports a disabled button as NOT_ENABLED', async () => {
    await page.setContent('<button disabled>프로세스 만들기</button>');
    const button = candidate({
      strategy: 'role',
      selector: 'button',
      roleName: '프로세스 만들기',
    });
    const diagnoses = await diagnoseCandidates(
      page,
      [button],
      [failure(button, 'element is not enabled')],
      'click',
    );

    expect(diagnoses[0]?.enabled).toBe(false);
    expect(diagnoses[0]?.failureType).toBe('NOT_ENABLED');
    expect(diagnoses[0]?.matchedElement?.disabled).toBe(true);
  });

  it('classifies a recorded intercept error without clicking again', async () => {
    await page.setContent(`
      <button id="target">프로세스 만들기</button>
      <div id="overlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.2)"></div>
    `);
    const target = candidate({ strategy: 'css', selector: '#target' });
    let errorMessage = '';

    try {
      await page.locator('#target').click({ timeout: 1_000 });
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
    }

    const diagnoses = await diagnoseCandidates(
      page,
      [target],
      [failure(target, errorMessage)],
      'click',
    );

    expect(errorMessage).toContain('intercepts pointer events');
    expect(diagnoses[0]?.failureType).toBe('CLICK_INTERCEPTED');
    expect(diagnoses[0]?.clickIntercepted).toBe(true);
    expect(diagnoses[0]?.errorMessage).toBe(errorMessage);
  });

  it('keeps a late interactive button after HTML would be truncated', async () => {
    const padding = 'x'.repeat(21_000);
    await page.setContent(
      `<div>${padding}</div>${NESTED_BUTTON_HTML}`,
    );
    const html = await page.content();
    const interactive = await collectInteractiveElements(page, [
      '프로세스 만들기',
      'create-process',
    ]);

    expect(html.length).toBeGreaterThan(20_000);
    expect(html.slice(0, 20_000)).not.toContain('create-process');
    expect(
      interactive.elements.some(
        (element) =>
          element.tagName === 'BUTTON' &&
          element.ariaLabel === 'create-process',
      ),
    ).toBe(true);
  });
});
