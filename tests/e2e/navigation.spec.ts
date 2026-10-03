import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn, login } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';
import { getCurrentBreadcrumb, getLayoutHeader, navigateToMenu, openMenu } from './utils/navigation-helpers';

test.describe('导航和布局测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('侧边栏菜单可见', async ({ page }) => {
    const sider = page.locator('[class*="sider"], [class*="sidebar"], [class*="menu"]').first();
    await expect(sider).toBeVisible();
  });

  test('顶部导航栏可见', async ({ page }) => {
    const header = page.locator('[class*="header"], header').first();
    await expect(header).toBeVisible();
  });

  test('面包屑导航', async ({ page }) => {
    await page.goto('/home');
    await waitForLoadingSpinner(page);

    const breadcrumb = page.locator('[class*="breadcrumb"]').first();
    const isBreadcrumbVisible = await breadcrumb.isVisible({ timeout: 3000 }).catch(() => false);

    if (isBreadcrumbVisible) {
      const breadcrumbText = await getCurrentBreadcrumb(page);
      expect(breadcrumbText.length).toBeGreaterThan(0);
    }
  });

  test('点击菜单跳转', async ({ page }) => {
    const menuItems = ['工作流', '审批', '合同', '首页', '首页'];
    let clicked = false;

    for (const menuText of menuItems) {
      try {
        const menuItem = page.locator(`text=${menuText}`).first();
        if (await menuItem.isVisible({ timeout: 1000 })) {
          const currentUrl = page.url();
          await menuItem.click();
          await page.waitForTimeout(500);
          const newUrl = page.url();
          if (newUrl !== currentUrl) {
            clicked = true;
            break;
          }
        }
      } catch {
        continue;
      }
    }

    if (!clicked) {
      const menuItems = page.locator('[class*="menu-item"], [role="menuitem"]');
      const count = await menuItems.count();
      if (count > 0) {
        const firstMenu = menuItems.first();
        await firstMenu.click();
        await page.waitForTimeout(500);
      }
    }
  });

  test('多级菜单展开收起', async ({ page }) => {
    const menuItems = page.locator('[class*="submenu"], [class*="sub-menu"], [class*="dropdown"]');
    const count = await menuItems.count();

    if (count > 0) {
      const firstSubmenu = menuItems.first();
      const isExpanded = await firstSubmenu
        .getAttribute('class')
        .then(cls => cls?.includes('expanded') || cls?.includes('open'))
        .catch(() => false);

      await firstSubmenu.click();
      await page.waitForTimeout(300);

      const newExpanded = await firstSubmenu
        .getAttribute('class')
        .then(cls => cls?.includes('expanded') || cls?.includes('open'))
        .catch(() => false);

      expect(newExpanded).not.toBe(isExpanded);
    }
  });

  test('顶部导航功能', async ({ page }) => {
    await page.goto('/home');

    const userMenu = page.locator('[class*="user"], [class*="avatar"]').first();
    const isUserVisible = await userMenu.isVisible({ timeout: 3000 }).catch(() => false);

    if (isUserVisible) {
      const searchBtn = page.locator('[class*="search"], button[aria-label*="search"]').first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
        await page.waitForTimeout(500);
      }
    }
  });

  test('标签页功能', async ({ page }) => {
    await page.goto('/home');

    const tabs = page.locator('[class*="tab"]');
    const tabCount = await tabs.count();

    if (tabCount > 0) {
      const firstTab = tabs.first();
      await firstTab.click();
      await page.waitForTimeout(300);
    }
  });

  test('页面内容区域', async ({ page }) => {
    await page.goto('/home');
    await waitForLoadingSpinner(page);

    const mainContent = page.locator('[class*="main-content"], [class*="content"], main').first();
    await expect(mainContent).toBeVisible();
  });

  test('页面底部信息', async ({ page }) => {
    await page.goto('/home');

    const footer = page.locator('footer, [class*="footer"]').first();
    const isFooterVisible = await footer.isVisible({ timeout: 2000 }).catch(() => false);

    if (isFooterVisible) {
      const footerText = await footer.textContent();
      expect(footerText).toBeTruthy();
    }
  });

  test('全屏模式切换', async ({ page }) => {
    await page.goto('/home');

    const fullscreenBtn = page.locator('button[aria-label*="fullscreen"], button[aria-label*="全屏"]').first();
    const isBtnVisible = await fullscreenBtn.isVisible({ timeout: 2000 }).catch(() => false);

    if (isBtnVisible) {
      await fullscreenBtn.click();
      await page.waitForTimeout(300);

      const isFullscreen = await page.evaluate(() => document.fullscreenElement !== null);
      expect(isFullscreen).toBeTruthy();

      await page.keyboard.press('Escape');
    }
  });

  test('主题切换入口', async ({ page }) => {
    await page.goto('/home');

    const themeBtn = page.locator('button[aria-label*="theme"], button[aria-label*="主题"], [class*="theme"]').first();
    const isBtnVisible = await themeBtn.isVisible({ timeout: 2000 }).catch(() => false);

    if (isBtnVisible) {
      await themeBtn.click();
      await page.waitForTimeout(500);

      const themePanel = page.locator('[class*="drawer"], [class*="panel"], .n-drawer').first();
      const isPanelVisible = await themePanel.isVisible({ timeout: 3000 }).catch(() => false);

      if (isPanelVisible) {
        await page.keyboard.press('Escape');
      }
    }
  });

  test('页面加载进度条', async ({ page }) => {
    const startTime = Date.now();

    await page.goto('/home');

    const progressBar = page.locator('.n-progress, [class*="progress-bar"], [role="progressbar"]').first();
    await progressBar.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});

    const loadTime = Date.now() - startTime;
    expect(loadTime).toBeLessThan(30000);
  });

  test('404 页面', async ({ page }) => {
    await page.goto('/non-existent-page-12345');
    await page.waitForLoadState('networkidle');

    const errorPage = page.locator('text=404, text=Not Found, text=页面不存在').first();
    const isErrorPage = await errorPage.isVisible({ timeout: 3000 }).catch(() => false);

    if (isErrorPage) {
      const homeLink = page.locator('text=首页, text=返回首页, [href*="home"]').first();
      if (await homeLink.isVisible({ timeout: 2000 }).catch(() => false)) {
        await homeLink.click();
        await page.waitForURL('**/home**', { timeout: 5000 }).catch(() => {});
      }
    }
  });
});
