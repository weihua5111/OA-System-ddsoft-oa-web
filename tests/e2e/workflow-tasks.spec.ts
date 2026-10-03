/**
 * 流程任务 E2E 测试
 * @description 测试工作流任务中心、流程定义、流程发起全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 流程任务页面对象 */
class WorkflowTaskPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/workflow/task');
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('[class*="task"], [class*="workflow"], [class*="process"]', { timeout: 10000 })
      .catch(() => {});
  }

  async switchTab(tabName: string) {
    const tab = this.page.locator(`.n-tabs-tab:has-text("${tabName}"), [class*="tab"]:has-text("${tabName}")`).first();
    if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await tab.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstTask() {
    const firstRow = this.page.locator('tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async submitTask() {
    const submitBtn = this.page
      .locator('button:has-text("提交"), button:has-text("同意"), button:has-text("办理"), button:has-text("通过")')
      .first();
    if (await submitBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await submitBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async withdrawTask() {
    const withdrawBtn = this.page.locator('button:has-text("撤回"), button:has-text("撤销")').first();
    if (await withdrawBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await withdrawBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async urgeTask() {
    const urgeBtn = this.page.locator('button:has-text("催办"), button:has-text("提醒")').first();
    if (await urgeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await urgeBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('流程任务中心 - 待办任务', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('待办任务列表加载', async ({ page }) => {
    const taskPage = new WorkflowTaskPage(page);
    await taskPage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('切换到我已办理', async ({ page }) => {
    const taskPage = new WorkflowTaskPage(page);
    await taskPage.goto();
    await taskPage.switchTab('已办理');
    await waitForLoadingSpinner(page);
  });

  test('切换到我申请的', async ({ page }) => {
    const taskPage = new WorkflowTaskPage(page);
    await taskPage.goto();
    await taskPage.switchTab('我申请的');
    await waitForLoadingSpinner(page);
  });

  test('切换到抄送', async ({ page }) => {
    const taskPage = new WorkflowTaskPage(page);
    await taskPage.goto();
    await taskPage.switchTab('抄送');
    await waitForLoadingSpinner(page);
  });

  test('搜索流程任务', async ({ page }) => {
    const taskPage = new WorkflowTaskPage(page);
    await taskPage.goto();
    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('请假');
      await page.waitForTimeout(1000);
      await searchInput.fill('');
    }
  });

  test('办理流程任务', async ({ page }) => {
    const taskPage = new WorkflowTaskPage(page);
    await taskPage.goto();
    await taskPage.clickFirstTask();
    const detailPanel = page.locator('[class*="detail"], [class*="task-detail"], form, .n-form').first();
    const isPanelVisible = await detailPanel.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isPanelVisible).toBeTruthy();
    await taskPage.submitTask();
  });
});

test.describe('流程定义管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('流程定义列表加载', async ({ page }) => {
    await page.goto('/workflow/definition');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data-table"]')
      .first()
      .isVisible({ timeout: 8000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('流程分类树加载', async ({ page }) => {
    await page.goto('/workflow/definition');
    await waitForLoadingSpinner(page);
    const tree = page.locator('.n-tree, [class*="tree"], [class*="category"]').first();
    const isTreeVisible = await tree.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTreeVisible).toBeTruthy();
  });

  test('新建流程定义', async ({ page }) => {
    await page.goto('/workflow/definition');
    await waitForLoadingSpinner(page);
    const createBtn = page
      .locator('button:has-text("新建"), button:has-text("新建流程"), button:has-text("创建")')
      .first();
    if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createBtn.click();
      await waitForModalOpen(page);
    }
  });

  test('流程定义搜索', async ({ page }) => {
    await page.goto('/workflow/definition');
    await waitForLoadingSpinner(page);
    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="名称"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('请假');
      await page.waitForTimeout(1000);
    }
  });

  test('流程编辑器', async ({ page }) => {
    await page.goto('/workflow/definition');
    await waitForLoadingSpinner(page);
    const editorBtn = page
      .locator('button:has-text("设计"), button:has-text("编辑器"), button:has-text("Edit")')
      .first();
    if (await editorBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editorBtn.click();
      await waitForLoadingSpinner(page);
      const editor = page.locator('[class*="designer"], [class*="bpmn"], [class*="canvas"]').first();
      await expect(editor).toBeVisible({ timeout: 8000 });
    }
  });
});

test.describe('流程发起', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('发起流程页面加载', async ({ page }) => {
    await page.goto('/workflow/start');
    await waitForLoadingSpinner(page);
    const processList = page.locator('[class*="process"], [class*="flow"], [class*="category"], .n-card').first();
    const isVisible = await processList.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('选择流程类型', async ({ page }) => {
    await page.goto('/workflow/start');
    await waitForLoadingSpinner(page);
    const categoryItem = page.locator('[class*="category-item"], [class*="process-item"], .n-card').first();
    if (await categoryItem.isVisible({ timeout: 5000 }).catch(() => false)) {
      await categoryItem.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('填写流程表单并提交', async ({ page }) => {
    await page.goto('/workflow/start');
    await waitForLoadingSpinner(page);
    const firstItem = page.locator('[class*="process-item"], [class*="flow-item"]').first();
    if (await firstItem.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstItem.click();
      await waitForLoadingSpinner(page);
      const form = page.locator('form, .n-form, [class*="form"]').first();
      if (await form.isVisible({ timeout: 5000 }).catch(() => false)) {
        const submitBtn = page
          .locator('button:has-text("提交"), button:has-text("发起"), button:has-text("申请")')
          .first();
        if (await submitBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
          await submitBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });
});

test.describe('流程监控', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('流程监控页面加载', async ({ page }) => {
    await page.goto('/workflow/monitor');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('[class*="monitor"], [class*="chart"], [class*="statistics"]')
      .first()
      .isVisible({ timeout: 8000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('流程统计图表', async ({ page }) => {
    await page.goto('/workflow/monitor');
    await waitForLoadingSpinner(page);
    const chart = page.locator('[class*="chart"], [class*="echarts"], [class*="statistics"]').first();
    const isChartVisible = await chart.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isChartVisible).toBeTruthy();
  });
});
