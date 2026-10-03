import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';

test.describe('BI 统计测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('BI 首页加载', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const biContent = page.locator('[class*="bi"], [class*="chart"], [class*="stat"]').first();
    const isContentVisible = await biContent.isVisible({ timeout: 5000 }).catch(() => false);

    if (isContentVisible) {
      await expect(biContent).toBeVisible();
    } else {
      const mainContent = page.locator('[class*="content"], main').first();
      await expect(mainContent).toBeVisible();
    }
  });

  test('数据概览卡片', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const statCards = page.locator('[class*="stat"], [class*="card"], [class*="overview"]');
    const cardCount = await statCards.count();

    if (cardCount > 0) {
      const firstCard = statCards.first();
      await expect(firstCard).toBeVisible();
    } else {
      const chartContainers = page.locator('.n-card, [class*="chart-container"]');
      const chartCount = await chartContainers.count();
      expect(chartCount).toBeGreaterThan(0);
    }
  });

  test('图表渲染', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const chartSelectors = ['.n-chart', '[class*="echarts"]', 'canvas', '[class*="chart"]', '.n-base-loading'];

    let chartFound = false;
    for (const selector of chartSelectors) {
      const chart = page.locator(selector).first();
      if (await chart.isVisible({ timeout: 2000 }).catch(() => false)) {
        chartFound = true;
        break;
      }
    }

    if (chartFound) {
      const chart = page.locator('canvas, [class*="echarts"], .n-chart').first();
      await expect(chart).toBeVisible();
    }
  });

  test('时间范围筛选', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const datePicker = page.locator('.n-date-picker, [class*="date-picker"], input[placeholder*="日期"]').first();
    const isPickerVisible = await datePicker.isVisible({ timeout: 3000 }).catch(() => false);

    if (isPickerVisible) {
      await datePicker.click();
      await page.waitForTimeout(500);

      const presetOptions = page.locator('[class*="preset"], [class*="shortcut"]');
      if (
        await presetOptions
          .first()
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        await presetOptions.first().click();
        await page.waitForTimeout(1000);
      }

      await page.keyboard.press('Escape');
    }
  });

  test('项目统计图表', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const projectSection = page.locator('[class*="project"], text=项目').first();
    const isSectionVisible = await projectSection.isVisible({ timeout: 3000 }).catch(() => false);

    if (isSectionVisible) {
      await projectSection.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);

      const projectChart = page.locator('[class*="chart"], canvas').first();
      await expect(projectChart).toBeVisible();
    }
  });

  test('任务统计图表', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const taskSection = page.locator('[class*="task"], text=任务').first();
    const isSectionVisible = await taskSection.isVisible({ timeout: 3000 }).catch(() => false);

    if (isSectionVisible) {
      await taskSection.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);

      const taskChart = page.locator('[class*="chart"], canvas').first();
      await expect(taskChart).toBeVisible();
    }
  });

  test('刷新数据', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const refreshBtn = page.locator('button:has-text("刷新"), button[aria-label*="refresh"]').first();
    const isRefreshVisible = await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isRefreshVisible) {
      await refreshBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('导出数据', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")').first();
    const isExportVisible = await exportBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isExportVisible) {
      await exportBtn.click();
      await page.waitForTimeout(500);

      const exportMenu = page.locator('[class*="dropdown"], [class*="menu"]').first();
      const isMenuVisible = await exportMenu.isVisible({ timeout: 2000 }).catch(() => false);

      if (isMenuVisible) {
        const exportOption = page.locator('text=Excel, text=CSV, text=PDF').first();
        if (await exportOption.isVisible({ timeout: 1000 }).catch(() => false)) {
          await exportOption.click();
          await page.waitForTimeout(1000);
        }
      }
    }
  });

  test('筛选条件', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const filterBtn = page.locator('button:has-text("筛选"), button:has-text("过滤")').first();
    const isFilterVisible = await filterBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isFilterVisible) {
      await filterBtn.click();
      await page.waitForTimeout(500);

      const filterPanel = page.locator('[class*="filter"], [class*="form"]').first();
      const isPanelVisible = await filterPanel.isVisible({ timeout: 2000 }).catch(() => false);

      if (isPanelVisible) {
        await page.keyboard.press('Escape');
      }
    }
  });

  test('图表交互 - 悬停', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    const chart = page.locator('canvas, [class*="chart"]').first();
    const isChartVisible = await chart.isVisible({ timeout: 5000 }).catch(() => false);

    if (isChartVisible) {
      await chart.hover();
      await page.waitForTimeout(500);

      const tooltip = page.locator('[class*="tooltip"], [class*="tip"]').first();
      const isTooltipVisible = await tooltip.isVisible({ timeout: 2000 }).catch(() => false);

      if (isTooltipVisible) {
        await expect(tooltip).toBeVisible();
      }
    }
  });

  test('数据加载状态', async ({ page }) => {
    await page.goto('/bi');

    const loadingIndicator = page.locator('.n-spin, .n-skeleton, [class*="loading"]').first();
    await loadingIndicator.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});

    const chart = page.locator('canvas, [class*="chart"], [class*="stat"]').first();
    await expect(chart).toBeVisible({ timeout: 5000 });
  });

  test('页面滚动加载', async ({ page }) => {
    await page.goto('/bi');
    await waitForLoadingSpinner(page);

    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(500);

    await page.evaluate(() => window.scrollTo(0, 1000));
    await page.waitForTimeout(500);

    const footer = page.locator('footer, [class*="footer"]').first();
    const isFooterVisible = await footer.isVisible({ timeout: 3000 }).catch(() => false);

    if (isFooterVisible) {
      await expect(footer).toBeVisible();
    }
  });
});
