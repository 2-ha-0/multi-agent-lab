import type { Frame, Locator, Page } from 'playwright';
import type { LocatorStrategy } from '../../generated/prisma/client.js';

export type LocatorFailureType =
  | 'NOT_FOUND'
  | 'MULTIPLE_MATCHES'
  | 'NOT_VISIBLE'
  | 'NOT_ENABLED'
  | 'CLICK_INTERCEPTED'
  | 'TIMEOUT'
  | 'OTHER';

export type LocatorCandidateRef = {
  strategy: LocatorStrategy;
  selector: string;
  roleName: string | null;
  exactMatch: boolean;
  hasText: string | null;
  filterSelector: string | null;
  nthIndex: number | null;
};

export type LocatorExecutionFailure = LocatorCandidateRef & {
  stage: string;
  errorMessage: string;
};

export type MatchedElementInfo = {
  tagName: string | null;
  innerText: string | null;
  textContent: string | null;
  ariaLabel: string | null;
  role: string | null;
  title: string | null;
  id: string | null;
  className: string | null;
  placeholder: string | null;
  name: string | null;
  disabled: boolean | null;
  parentTagName: string | null;
  parentText: string | null;
  closestInteractiveTagName: string | null;
  closestInteractiveAriaLabel: string | null;
  closestInteractiveRole: string | null;
  closestInteractiveOuterHtml: string | null;
  ariaLabelledBy: string | null;
  ariaDescribedBy: string | null;
  associatedLabel: string | null;
  associatedControlTagName: string | null;
  accessibleName: string | null;
  accessibleRole: string | null;
  ariaSnapshot: unknown;
  closestInteractiveAccessibleName: string | null;
  closestInteractiveAccessibleRole: string | null;
  closestInteractiveAriaSnapshot: unknown;
  inIframe: boolean;
  inShadowDom: boolean;
};

export type LocatorFailureDiagnosis = {
  stage: string;
  strategy: string;
  selector: string;
  roleName: string | null;
  errorMessage: string | null;
  failureType: LocatorFailureType;
  timedOut: boolean;
  matchCount: number;
  visible: boolean | null;
  enabled: boolean | null;
  multipleMatches: boolean;
  clickIntercepted: boolean;
  matchedElement: MatchedElementInfo | null;
  matchedElements: MatchedElementInfo[];
};

export type InteractiveElementInfo = {
  tagName: string;
  text: string | null;
  ariaLabel: string | null;
  role: string | null;
  placeholder: string | null;
  title: string | null;
  id: string | null;
  className: string | null;
  disabled: boolean | null;
  parentTagName: string | null;
  parentText: string | null;
  outerHtml: string | null;
  inIframe: boolean;
  inShadowDom: boolean;
};

export type InteractiveElementCollection = {
  elements: InteractiveElementInfo[];
  truncated: boolean;
  iframeCount: number;
  shadowRootCount: number;
};

const MATCH_INSPECT_LIMIT = 3;
const INTERACTIVE_LIMIT = 40;
const OUTER_HTML_LIMIT = 400;
const TEXT_LIMIT = 200;
const INTERACTIVE_JSON_LIMIT = 12_000;
const ARIA_SNAPSHOT_LIMIT = 800;

export function classifyFailure(input: {
  errorMessage: string | null;
  matchCount: number;
  visible: boolean | null;
  enabled: boolean | null;
}): LocatorFailureType {
  const message = input.errorMessage ?? '';
  const lower = message.toLowerCase();

  if (input.matchCount === 0) {
    return 'NOT_FOUND';
  }

  if (
    lower.includes('intercepts pointer events') ||
    lower.includes('click intercepted')
  ) {
    return 'CLICK_INTERCEPTED';
  }

  if (input.visible === false) {
    return 'NOT_VISIBLE';
  }

  if (input.enabled === false) {
    return 'NOT_ENABLED';
  }

  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'TIMEOUT';
  }

  if (
    lower.includes('strict mode violation') ||
    (lower.includes('resolved to') && lower.includes('elements'))
  ) {
    return 'MULTIPLE_MATCHES';
  }

  return 'OTHER';
}

export function createPlaywrightLocator(
  page: Page,
  candidate: LocatorCandidateRef,
): Locator {
  let target = createBaseLocator(page, candidate);

  if (candidate.filterSelector) {
    target = target.locator(candidate.filterSelector);
  }

  if (candidate.hasText) {
    target = target.filter({ hasText: candidate.hasText });
  }

  return target;
}

export function toCandidateKey(candidate: {
  strategy: string;
  selector: string;
  roleName?: string | null;
}): string {
  return candidate.roleName
    ? `${candidate.strategy} ${candidate.selector} ${candidate.roleName}`
    : `${candidate.strategy} ${candidate.selector}`;
}

export async function diagnoseCandidates(
  page: Page,
  candidates: LocatorCandidateRef[],
  failures: LocatorExecutionFailure[],
  stage: string,
): Promise<LocatorFailureDiagnosis[]> {
  const diagnoses: LocatorFailureDiagnosis[] = [];

  for (const candidate of candidates) {
    try {
      diagnoses.push(await diagnoseCandidate(page, candidate, failures, stage));
    } catch (error) {
      diagnoses.push({
        stage,
        strategy: candidate.strategy,
        selector: candidate.selector,
        roleName: candidate.roleName,
        errorMessage: error instanceof Error ? error.message : String(error),
        failureType: 'OTHER',
        timedOut: false,
        matchCount: 0,
        visible: null,
        enabled: null,
        multipleMatches: false,
        clickIntercepted: false,
        matchedElement: null,
        matchedElements: [],
      });
    }
  }

  return diagnoses;
}

export async function collectInteractiveElements(
  page: Page,
  hints: string[],
): Promise<InteractiveElementCollection> {
  if (typeof page.evaluate !== 'function') {
    return {
      elements: [],
      truncated: false,
      iframeCount: 0,
      shadowRootCount: 0,
    };
  }

  const frames =
    typeof page.frames === 'function' ? page.frames() : [];
  const iframeCount = Math.max(frames.length - 1, 0);
  const collected: InteractiveElementInfo[] = [];
  let shadowRootCount = 0;

  const main = await collectFromContext(page, false);
  collected.push(...main.elements);
  shadowRootCount += main.shadowRootCount;

  for (const frame of frames.slice(1)) {
    try {
      const framed = await collectFromContext(frame, true);
      collected.push(...framed.elements);
      shadowRootCount += framed.shadowRootCount;
    } catch {
      continue;
    }
  }

  const ranked = [...collected].sort(
    (left, right) =>
      scoreInteractive(right, hints) - scoreInteractive(left, hints),
  );
  const elements: InteractiveElementInfo[] = [];
  let size = 0;
  let truncated = ranked.length > INTERACTIVE_LIMIT;

  for (const element of ranked) {
    if (elements.length >= INTERACTIVE_LIMIT) {
      truncated = true;
      break;
    }

    const nextSize = JSON.stringify(element).length;
    if (size + nextSize > INTERACTIVE_JSON_LIMIT) {
      truncated = true;
      break;
    }

    elements.push(element);
    size += nextSize;
  }

  return { elements, truncated, iframeCount, shadowRootCount };
}

async function diagnoseCandidate(
  page: Page,
  candidate: LocatorCandidateRef,
  failures: LocatorExecutionFailure[],
  stage: string,
): Promise<LocatorFailureDiagnosis> {
  const failure = findFailure(failures, candidate);
  const errorMessage = failure?.errorMessage ?? null;
  const locator = createPlaywrightLocator(page, candidate);
  const matchCount = await locator.count();
  const inspectCount = Math.min(
    matchCount,
    candidate.nthIndex !== null ? 1 : MATCH_INSPECT_LIMIT,
  );
  const matchedElements: MatchedElementInfo[] = [];

  for (let index = 0; index < inspectCount; index += 1) {
    const nthIndex = candidate.nthIndex ?? index;
    const inspected = await inspectMatchedElement(locator.nth(nthIndex));
    if (inspected) {
      matchedElements.push(inspected);
    }
  }

  const primaryIndex = candidate.nthIndex ?? 0;
  const target = matchCount > 0 ? locator.nth(primaryIndex) : null;
  let visible: boolean | null = null;
  let enabled: boolean | null = null;

  if (target) {
    try {
      visible = await target.isVisible();
    } catch {
      visible = null;
    }

    try {
      enabled = await target.isEnabled();
    } catch {
      enabled = null;
    }
  }

  const failureType = classifyFailure({
    errorMessage,
    matchCount,
    visible,
    enabled,
  });
  const timedOut = Boolean(
    errorMessage &&
      (errorMessage.toLowerCase().includes('timeout') ||
        errorMessage.toLowerCase().includes('timed out')),
  );

  return {
    stage: failure?.stage ?? stage,
    strategy: candidate.strategy,
    selector: candidate.selector,
    roleName: candidate.roleName,
    errorMessage,
    failureType,
    timedOut,
    matchCount,
    visible,
    enabled,
    multipleMatches: matchCount > 1,
    clickIntercepted: failureType === 'CLICK_INTERCEPTED',
    matchedElement: matchedElements[0] ?? null,
    matchedElements,
  };
}

async function inspectMatchedElement(
  target: Locator,
): Promise<MatchedElementInfo | null> {
  try {
    const info = await target.evaluate(
      (element, limits) => {
        const htmlElement = element as HTMLElement;
        const parent = htmlElement.parentElement;
        const interactive = htmlElement.closest(
          'button, a, summary, input, select, textarea, [role="button"], [role="link"], [role="menuitem"]',
        ) as HTMLElement | null;
        const root = htmlElement.getRootNode();
        const clip = (value: string | null | undefined, max: number) => {
          if (!value) {
            return null;
          }
          const trimmed = value.replace(/\s+/g, ' ').trim();
          if (!trimmed) {
            return null;
          }
          return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
        };
        const isPassword =
          htmlElement instanceof HTMLInputElement &&
          htmlElement.type === 'password';
        const labels =
          htmlElement instanceof HTMLInputElement ||
          htmlElement instanceof HTMLTextAreaElement ||
          htmlElement instanceof HTMLSelectElement
            ? [...(htmlElement.labels ?? [])]
                .map((label) => clip(label.innerText || label.textContent, limits.text))
                .filter((value): value is string => Boolean(value))
                .join(' ')
            : null;
        const associatedControl =
          htmlElement instanceof HTMLLabelElement
            ? htmlElement.control?.tagName ?? null
            : null;
        const outerHtml = interactive
          ? clip(
              isPassword
                ? interactive.outerHTML.replace(/\svalue="[^"]*"/gi, '')
                : interactive.outerHTML,
              limits.html,
            )
          : null;

        return {
          tagName: htmlElement.tagName,
          innerText: isPassword
            ? null
            : clip(htmlElement.innerText, limits.text),
          textContent: isPassword
            ? null
            : clip(htmlElement.textContent, limits.text),
          ariaLabel: htmlElement.getAttribute('aria-label'),
          role: htmlElement.getAttribute('role'),
          title: htmlElement.getAttribute('title'),
          id: htmlElement.id || null,
          className: htmlElement.className
            ? String(htmlElement.className)
            : null,
          placeholder: htmlElement.getAttribute('placeholder'),
          name: htmlElement.getAttribute('name'),
          disabled:
            'disabled' in htmlElement
              ? Boolean((htmlElement as HTMLButtonElement).disabled)
              : htmlElement.getAttribute('aria-disabled') === 'true',
          parentTagName: parent?.tagName ?? null,
          parentText: clip(parent?.innerText || parent?.textContent, limits.text),
          closestInteractiveTagName: interactive?.tagName ?? null,
          closestInteractiveAriaLabel:
            interactive?.getAttribute('aria-label') ?? null,
          closestInteractiveRole: interactive?.getAttribute('role') ?? null,
          closestInteractiveOuterHtml: outerHtml,
          ariaLabelledBy: htmlElement.getAttribute('aria-labelledby'),
          ariaDescribedBy: htmlElement.getAttribute('aria-describedby'),
          associatedLabel: labels || null,
          associatedControlTagName: associatedControl,
          inIframe: window !== window.top,
          inShadowDom: root instanceof ShadowRoot,
        };
      },
      { html: OUTER_HTML_LIMIT, text: TEXT_LIMIT },
    );

    const aria = await readAriaSnapshot(target);
    const closestAria =
      info.closestInteractiveTagName &&
      info.closestInteractiveTagName !== info.tagName
        ? await readAriaSnapshot(
            target.locator(
              'xpath=ancestor-or-self::*[self::button or self::a or self::summary or self::input or self::select or self::textarea or @role="button" or @role="link" or @role="menuitem"][1]',
            ),
          )
        : aria;

    return {
      ...info,
      accessibleName: aria.name,
      accessibleRole: aria.role,
      ariaSnapshot: aria.snapshot,
      closestInteractiveAccessibleName: closestAria.name,
      closestInteractiveAccessibleRole: closestAria.role,
      closestInteractiveAriaSnapshot: closestAria.snapshot,
    };
  } catch {
    return null;
  }
}

async function readAriaSnapshot(target: Locator): Promise<{
  name: string | null;
  role: string | null;
  snapshot: unknown;
}> {
  if (typeof target.ariaSnapshotJSON !== 'function') {
    return { name: null, role: null, snapshot: null };
  }

  try {
    const snapshot = await target.ariaSnapshotJSON({
      depth: 3,
      timeout: 1_000,
    });
    const clipped = clipJson(snapshot, ARIA_SNAPSHOT_LIMIT);
    const node = firstAriaNode(snapshot);
    return {
      name: typeof node?.name === 'string' ? node.name : null,
      role: typeof node?.role === 'string' ? node.role : null,
      snapshot: clipped,
    };
  } catch {
    return { name: null, role: null, snapshot: null };
  }
}

function firstAriaNode(
  snapshot: unknown,
): { name?: unknown; role?: unknown } | null {
  if (Array.isArray(snapshot)) {
    const first = snapshot[0];
    return first && typeof first === 'object'
      ? (first as { name?: unknown; role?: unknown })
      : null;
  }

  if (snapshot && typeof snapshot === 'object') {
    return snapshot as { name?: unknown; role?: unknown };
  }

  return null;
}

async function collectFromContext(
  context: Page | Frame,
  inIframe: boolean,
): Promise<{ elements: InteractiveElementInfo[]; shadowRootCount: number }> {
  return context.evaluate(
    ({ limit, htmlLimit, textLimit, iframe }) => {
      const selector = [
        'button',
        'a',
        'input',
        'select',
        'textarea',
        'summary',
        '[role="button"]',
        '[role="link"]',
        '[role="menuitem"]',
        '[role="textbox"]',
      ].join(',');

      const clip = (value: string | null | undefined, max: number) => {
        if (!value) {
          return null;
        }
        const trimmed = value.replace(/\s+/g, ' ').trim();
        if (!trimmed) {
          return null;
        }
        return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
      };

      const describe = (
        element: Element,
        shadow: boolean,
      ): InteractiveElementInfo => {
        const htmlElement = element as HTMLElement;
        const parent = htmlElement.parentElement;
        const isPassword =
          htmlElement instanceof HTMLInputElement &&
          htmlElement.type === 'password';
        return {
          tagName: htmlElement.tagName,
          text: isPassword
            ? null
            : clip(htmlElement.innerText || htmlElement.textContent, textLimit),
          ariaLabel: htmlElement.getAttribute('aria-label'),
          role: htmlElement.getAttribute('role'),
          placeholder: htmlElement.getAttribute('placeholder'),
          title: htmlElement.getAttribute('title'),
          id: htmlElement.id || null,
          className: htmlElement.className
            ? String(htmlElement.className)
            : null,
          disabled:
            'disabled' in htmlElement
              ? Boolean((htmlElement as HTMLButtonElement).disabled)
              : htmlElement.getAttribute('aria-disabled') === 'true',
          parentTagName: parent?.tagName ?? null,
          parentText: clip(parent?.innerText || parent?.textContent, textLimit),
          outerHtml: clip(
            isPassword
              ? htmlElement.outerHTML.replace(/\svalue="[^"]*"/gi, '')
              : htmlElement.outerHTML,
            htmlLimit,
          ),
          inIframe: iframe,
          inShadowDom: shadow,
        };
      };

      const elements: InteractiveElementInfo[] = [];
      let shadowRootCount = 0;

      const visit = (root: Document | ShadowRoot, shadow: boolean) => {
        for (const element of root.querySelectorAll(selector)) {
          if (elements.length >= limit * 3) {
            return;
          }
          elements.push(describe(element, shadow));
        }

        for (const host of root.querySelectorAll('*')) {
          if (host.shadowRoot) {
            shadowRootCount += 1;
            visit(host.shadowRoot, true);
          }
        }
      };

      visit(document, false);
      return { elements, shadowRootCount };
    },
    {
      limit: INTERACTIVE_LIMIT,
      htmlLimit: OUTER_HTML_LIMIT,
      textLimit: TEXT_LIMIT,
      iframe: inIframe,
    },
  );
}

function createBaseLocator(page: Page, candidate: LocatorCandidateRef): Locator {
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

function findFailure(
  failures: LocatorExecutionFailure[],
  candidate: LocatorCandidateRef,
): LocatorExecutionFailure | undefined {
  return [...failures]
    .reverse()
    .find(
      (item) =>
        item.strategy === candidate.strategy &&
        item.selector === candidate.selector &&
        item.roleName === candidate.roleName,
    );
}

function scoreInteractive(
  element: InteractiveElementInfo,
  hints: string[],
): number {
  const haystack = [
    element.tagName,
    element.text,
    element.ariaLabel,
    element.role,
    element.placeholder,
    element.title,
    element.id,
  ]
    .filter((value): value is string => Boolean(value))
    .join(' ')
    .toLowerCase();

  return hints.reduce((score, hint) => {
    const needle = hint.trim().toLowerCase();
    return needle && haystack.includes(needle) ? score + 1 : score;
  }, 0);
}

function clipJson(value: unknown, limit: number): unknown {
  const text = JSON.stringify(value);
  if (!text || text.length <= limit) {
    return value;
  }

  return `${text.slice(0, limit)}…`;
}
