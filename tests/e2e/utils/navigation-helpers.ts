import type { Page } from '@playwright/test';

export const MENU_SELECTORS = {
  sider: '[class*="sider"], [class*="sidebar"], [class*="menu"]',
  menuItem: '[class*="menu-item"], [class*="menu-item"], [role="menuitem"]',
  menuItemByText: (text: string) => `text=${text}, button:has-text("${text}"), a:has-text("${text}")`,
  activeMenuItem: '[class*="menu-item"][class*="active"], [class*="menu-item"][class*="selected"]'
};

export const LAYOUT_SELECTORS = {
  header: '[class*="header"], header',
  main: '[class*="main-content"], main',
  content: '[class*="content"]',
  breadcrumb: '[class*="breadcrumb"]',
  tabs: '[class*="tabs"]'
};

export async function openMenu(page: Page, menuText: string): Promise<void> {
  const menuItem = page.locator(MENU_SELECTORS.menuItemByText(menuText)).first();
  await menuItem.click();
  await page.waitForLoadState('networkidle');
}

export async function navigateToMenu(page: Page, menuPath: string[]): Promise<void> {
  for (const menuText of menuPath) {
    await openMenu(page, menuText);
  }
}

export async function getCurrentBreadcrumb(page: Page): Promise<string[]> {
  const breadcrumbItems = page.locator(
    `${LAYOUT_SELECTORS.breadcrumb} [class*="breadcrumb-item"], ${LAYOUT_SELECTORS.breadcrumb} span`
  );
  const count = await breadcrumbItems.count();
  const items: string[] = [];
  for (let i = 0; i < count; i++) {
    const text = await breadcrumbItems.nth(i).textContent();
    if (text) items.push(text.trim());
  }
  return items;
}

export async function isMenuExpanded(page: Page, menuText: string): Promise<boolean> {
  const menuItem = page.locator(MENU_SELECTORS.menuItemByText(menuText)).first();
  const classAttribute = await menuItem.getAttribute('class');
  return classAttribute?.includes('expanded') ?? classAttribute?.includes('open') ?? false;
}

export async function collapseMenu(page: Page, menuText: string): Promise<void> {
  const isExpanded = await isMenuExpanded(page, menuText);
  if (isExpanded) {
    await page.locator(MENU_SELECTORS.menuItemByText(menuText)).click();
  }
}

export async function expandMenu(page: Page, menuText: string): Promise<void> {
  const isExpanded = await isMenuExpanded(page, menuText);
  if (!isExpanded) {
    await page.locator(MENU_SELECTORS.menuItemByText(menuText)).click();
  }
}

export async function getPageTitle(page: Page): Promise<string> {
  return page.title();
}

export async function getLayoutHeader(page: Page): Promise<string | null> {
  const header = page.locator(LAYOUT_SELECTORS.header).first();
  return header
    .isVisible()
    .then(() => header.textContent())
    .catch(() => null);
}

export async function scrollToTop(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

export async function scrollToBottom(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
}
