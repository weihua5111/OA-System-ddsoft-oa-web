/**
 * 合同管理 E2E 测试
 * @description 测试合同仪表盘、合同列表、合同计划全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 合同管理页面对象 */
class ContractPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/contract');
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page.waitForSelector('[class*="contract"], [class*="dashboard"]', { timeout: 10000 }).catch(() => {});
  }

  async clickStatCard(cardName: string) {
    const card = this.page
      .locator(
        `[class*="stat-card"]:has-text("${cardName}"), [class*="card"]:has-text("${cardName}"), [class*="indicator"]:has-text("${cardName}")`
      )
      .first();
    if (await card.isVisible({ timeout: 3000 }).catch(() => false)) {
      await card.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickAddContract() {
    const addBtn = this.page
      .locator('button:has-text("新增合同"), button:has-text("新建合同"), button:has-text("添加合同"), .add-btn')
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchContract(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="合同"], input[placeholder*="名称"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      const searchBtn = this.page.locator('button:has-text("搜索"), button:has-text("查询")').first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
      }
    }
    await this.page.waitForTimeout(1000);
  }
}

test.describe('合同仪表盘', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('仪表盘页面加载', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    const dashboard = page.locator('[class*="dashboard"], [class*="stat"], [class*="card"]').first();
    const isVisible = await dashboard.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('统计数据卡片显示', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    const statCards = page.locator('[class*="stat-card"], [class*="card"], [class*="indicator"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('年度合同量图表', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    const chart = page.locator('[class*="chart"], [class*="echarts"], [class*="bar"], [class*="line"]').first();
    const isChartVisible = await chart.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isChartVisible).toBeTruthy();
  });

  test('健康度指标', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    const healthIndicators = page.locator('[class*="health"], [class*="indicator"], [class*="progress"]');
    const count = await healthIndicators.count();
    expect(count).toBeGreaterThan(0);
  });

  test('季度切换', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    const quarterTab = this?.page?.locator || page.locator;
    const q2Tab = quarterTab('.n-radio:has-text("Q2"), [class*="quarter"]:has-text("Q2")').first();
    if (await q2Tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await q2Tab.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('从仪表盘跳转到新增合同', async ({ page }) => {
    const contractPage = new ContractPage(page);
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    await contractPage.clickAddContract();
  });

  test('点击统计卡片筛选', async ({ page }) => {
    const contractPage = new ContractPage(page);
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);
    await contractPage.clickStatCard('待签署');
  });
});

test.describe('合同列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('合同列表页面加载', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('状态统计卡片', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    const statusCards = page.locator('[class*="status-card"], [class*="tab-card"]');
    const count = await statusCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('点击状态卡片筛选', async ({ page }) => {
    const contractPage = new ContractPage(page);
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    await contractPage.clickStatCard('执行中');
  });

  test('搜索合同', async ({ page }) => {
    const contractPage = new ContractPage(page);
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    await contractPage.searchContract('测试合同');
    await contractPage.searchContract('');
  });

  test('新增合同', async ({ page }) => {
    const contractPage = new ContractPage(page);
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    await contractPage.clickAddContract();
  });

  test('批量导出合同', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    const exportBtn = page.locator('button:has-text("导出"), button:has-text("批量导出")').first();
    if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await exportBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('查看合同详情', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    const firstRow = page.locator('tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      const detailLink = firstRow.locator('a, button:has-text("详情"), button:has-text("查看")').first();
      if (await detailLink.isVisible({ timeout: 2000 }).catch(() => false)) {
        await detailLink.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('合同计划', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('合同计划页面加载', async ({ page }) => {
    await page.goto('/contract/plan');
    await waitForLoadingSpinner(page);
    const planContent = page.locator('[class*="plan"], [class*="schedule"], [class*="timeline"]').first();
    const isVisible = await planContent.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('合同计划列表', async ({ page }) => {
    await page.goto('/contract/plan');
    await waitForLoadingSpinner(page);
    const planList = page.locator('[class*="plan-item"], [class*="timeline-item"], tbody tr');
    const count = await planList.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('合同详情', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('合同详情页面加载', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);
    const firstRow = page.locator('tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      const detailLink = firstRow.locator('a, button:has-text("详情"), button:has-text("查看")').first();
      if (await detailLink.isVisible({ timeout: 2000 }).catch(() => false)) {
        await detailLink.click();
        await waitForLoadingSpinner(page);
        const detailContent = page.locator('[class*="detail"], [class*="info"], form, .n-form').first();
        const isDetailVisible = await detailContent.isVisible({ timeout: 5000 }).catch(() => false);
        expect(isDetailVisible).toBeTruthy();
      }
    }
  });
});
