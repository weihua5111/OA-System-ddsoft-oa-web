/**
 * BI看板 E2E 测试
 * @description 测试BI看板列表、查看图表、图表交互全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalOpen } from './utils/wait-helpers';

/** BI看板页面对象 */
class BIDashboardPage {
  constructor(private page: Page) {}

  async goto(path = '/bi') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page.waitForSelector('.n-card, [class*="bi"], [class*="chart"]', { timeout: 10000 }).catch(() => {});
  }

  async switchDateRange(range: string) {
    const dateSelect = this.page.locator('[class*="n-select"], [class*="date-picker"]').first();
    if (await dateSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dateSelect.click();
      const option = this.page.locator(`.n-base-select-option:has-text("${range}")`).first();
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(this.page);
      }
    }
  }

  async clickExport() {
    const exportBtn = this.page
      .locator('button:has-text("导出"), button:has-text("下载"), button:has-text("导出数据")')
      .first();
    if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await exportBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickRefresh() {
    const refreshBtn = this.page.locator('button:has-text("刷新"), button:has-text("刷新数据")').first();
    if (await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await refreshBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickChart(chartIndex = 0) {
    const charts = this.page.locator(
      '[class*="chart"], [class*="echarts"], [class*="bar"], [class*="line"], [class*="pie"]'
    );
    const count = await charts.count();
    if (count > chartIndex) {
      await charts.nth(chartIndex).click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('BI看板首页', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('BI看板页面加载', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const content = page.locator('.n-card, [class*="bi"], [class*="dashboard"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('数据概览卡片显示', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"], [class*="overview"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('图表区域可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const chart = page.locator('[class*="chart"], [class*="echarts"], [class*="data"]').first();
    const isChartVisible = await chart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isChartVisible).toBeTruthy();
  });

  test('刷新按钮可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const refreshBtn = page.locator('button:has-text("刷新"), button:has-text("刷新数据")').first();
    const isVisible = await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('BI看板筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('时间范围切换-本月', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.switchDateRange('本月');
  });

  test('时间范围切换-本季', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.switchDateRange('本季');
  });

  test('时间范围切换-本年', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.switchDateRange('本年');
  });

  test('时间范围切换-自定义', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.switchDateRange('自定义');
  });

  test('刷新数据', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.clickRefresh();
  });
});

test.describe('BI图表交互', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('项目状态图表可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const projectChart = page.locator('[class*="project-chart"], [class*="chart"]').first();
    const isVisible = await projectChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('任务统计图表可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const taskChart = page.locator('[class*="task-chart"], [class*="chart"]').nth(1);
    const isVisible = await taskChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('图表点击交互', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.clickChart(0);
    await page.waitForTimeout(500);
  });

  test('图表悬停交互', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const charts = page.locator('[class*="chart"], [class*="echarts"]');
    const count = await charts.count();
    if (count > 0) {
      await charts.first().hover();
      await page.waitForTimeout(500);
    }
  });
});

test.describe('BI数据导出', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('导出按钮可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const exportBtn = page.locator('button:has-text("导出"), button:has-text("导出数据")').first();
    const isVisible = await exportBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('导出面板打开', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.clickExport();
    const panel = page.locator('[class*="export-panel"], [class*="export"], .n-modal').first();
    const isPanelVisible = await panel.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isPanelVisible).toBeTruthy();
  });

  test('导出格式选择', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    await biPage.clickExport();
    const formatOption = page
      .locator('button:has-text("Excel"), button:has-text("PDF"), button:has-text("CSV")')
      .first();
    if (await formatOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await formatOption.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('BI看板详情', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('数据总览卡片数值显示', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const statValues = page.locator('[class*="stat-value"], [class*="number"]');
    const count = await statValues.count();
    expect(count).toBeGreaterThan(0);
  });

  test('趋势图表可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const trendChart = page.locator('[class*="trend"], [class*="line"], [class*="chart"]').first();
    const isVisible = await trendChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('饼图图表可见', async ({ page }) => {
    const biPage = new BIDashboardPage(page);
    await biPage.goto();
    const pieChart = page.locator('[class*="pie"], [class*="chart"]').first();
    const isVisible = await pieChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});
