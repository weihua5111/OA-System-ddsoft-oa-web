import type { Page, Locator } from '@playwright/test';

export async function waitForSelector(
  page: Page,
  selector: string,
  options?: { timeout?: number; state?: 'visible' | 'hidden' | 'attached' }
): Promise<Locator> {
  const timeout = options?.timeout ?? 10000;
  const state = options?.state ?? 'visible';

  await page.waitForSelector(selector, { state, timeout });
  return page.locator(selector);
}

export async function waitForPageLoad(page: Page, timeout = 30000): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout });
}

export async function waitForUrl(page: Page, pattern: string | RegExp, timeout = 30000): Promise<void> {
  await page.waitForURL(pattern, { timeout });
}

export async function waitForElementVisible(
  page: Page,
  selector: string,
  timeout = 10000
): Promise<Locator> {
  await page.waitForSelector(selector, { state: 'visible', timeout });
  return page.locator(selector);
}

export async function waitForElementHidden(
  page: Page,
  selector: string,
  timeout = 10000
): Promise<void> {
  await page.waitForSelector(selector, { state: 'hidden', timeout });
}

export async function waitForResponse(
  page: Page,
  urlPattern: string | RegExp,
  options?: { timeout?: number }
): Promise<import('@playwright/test').Response> {
  const timeout = options?.timeout ?? 15000;
  return page.waitForResponse(urlPattern, { timeout });
}

export async function clickAndWaitForNavigation(
  page: Page,
  selector: string,
  timeout = 30000
): Promise<void> {
  await Promise.all([page.waitForNavigation({ timeout }), page.click(selector)]);
}

export async function fillAndWaitForResponse(
  page: Page,
  inputSelector: string,
  value: string,
  responsePattern: string | RegExp,
  timeout = 15000
): Promise<void> {
  const [response] = await Promise.all([
    waitForResponse(page, responsePattern, { timeout }),
    page.fill(inputSelector, value)
  ]);
  await response;
}

export async function retryUntil(
  action: () => Promise<void>,
  condition: (page: Page) => Promise<boolean>,
  page: Page,
  maxAttempts = 3,
  delayMs = 1000
): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    await action();
    const passed = await condition(page);
    if (passed) return;
    if (i < maxAttempts - 1) {
      await page.waitForTimeout(delayMs);
    }
  }
}

export async function waitForModalOpen(page: Page, modalSelector = '.n-modal'): Promise<void> {
  await page.waitForSelector(modalSelector, { state: 'visible', timeout: 5000 }).catch(() => {});
}

export async function waitForModalClose(page: Page, modalSelector = '.n-modal'): Promise<void> {
  await page.waitForSelector(modalSelector, { state: 'hidden', timeout: 5000 }).catch(() => {});
}

export async function waitForNotification(page: Page): Promise<string> {
  await page.waitForSelector('.n-notification, .n-message, [class*="notification"]', {
    state: 'visible',
    timeout: 5000
  });
  const notificationText = await page.textContent('.n-notification, .n-message, [class*="notification"]');
  return notificationText ?? '';
}

export async function waitForLoadingSpinner(page: Page): Promise<void> {
  const spinnerSelector = '.n-spin, .n-skeleton, [class*="loading"], [class*="spinner"]';
  await page.waitForSelector(spinnerSelector, { state: 'hidden', timeout: 15000 }).catch(() => {});
}