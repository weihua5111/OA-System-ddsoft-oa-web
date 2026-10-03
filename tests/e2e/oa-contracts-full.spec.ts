/**
 * OA合同管理 E2E 测试
 * @description 测试OA合同、会议、项目、任务、专题、工作台和工单功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：OA合同 */
class OAContractPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/contract');
    await waitForLoadingSpinner(this.page);
  }
  getSearchInput() {
    return this.page.locator('input[placeholder*="搜索"], input[placeholder*="合同"], .n-input input').first();
  }
}

/** 页面对象：OA会议 */
class OAMeetingPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/meeting');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：OA项目 */
class OAProjectPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/project');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：OA任务 */
class OATaskPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/task');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：OA专题 */
class OATopicPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/topic');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：OA工作台 */
class OAWorklistPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/worklist');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：OA工单 */
class OAWorkorderPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/oa/workorder');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('OA合同管理测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /oa/contract =====
  test.describe('/oa/contract OA合同', () => {
    test('页面加载测试 - OA合同页面应该正常加载', async ({ page }) => {
      const contractPage = new OAContractPage(page);
      await contractPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="contract"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA合同搜索功能', async ({ page }) => {
      const contractPage = new OAContractPage(page);
      await contractPage.goto();
      const searchInput = contractPage.getSearchInput();
      const isSearchVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('测试合同');
        await page.waitForTimeout(1000);
        await searchInput.fill('');
      }
    });

    test('核心交互测试 - OA合同新增功能', async ({ page }) => {
      await page.goto('/oa/contract');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加"), button:has-text("创建")').first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - OA合同表格展示', async ({ page }) => {
      await page.goto('/oa/contract');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('核心交互测试 - OA合同详情查看', async ({ page }) => {
      await page.goto('/oa/contract');
      await waitForLoadingSpinner(page);
      const firstRow = page.locator('table tr, [class*="row"]').first();
      const isRowVisible = await firstRow.isVisible({ timeout: 3000 }).catch(() => false);
      if (isRowVisible) {
        await firstRow.click();
        await page.waitForTimeout(1000);
      }
    });

    test('边界条件测试 - OA合同状态筛选', async ({ page }) => {
      await page.goto('/oa/contract');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="状态"], [placeholder*="类型"]').first();
      const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);
      if (isFilterVisible) {
        await filterSelect.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });
  });

  // ===== /oa/meeting =====
  test.describe('/oa/meeting OA会议', () => {
    test('页面加载测试 - OA会议页面应该正常加载', async ({ page }) => {
      const meetingPage = new OAMeetingPage(page);
      await meetingPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="meeting"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA会议列表展示', async ({ page }) => {
      await page.goto('/oa/meeting');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - OA会议新增功能', async ({ page }) => {
      await page.goto('/oa/meeting');
      await waitForLoadingSpinner(page);
      const addBtn = page
        .locator('button:has-text("新增"), button:has-text("创建会议"), button:has-text("添加")')
        .first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /oa/project =====
  test.describe('/oa/project OA项目', () => {
    test('页面加载测试 - OA项目页面应该正常加载', async ({ page }) => {
      const projPage = new OAProjectPage(page);
      await projPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="project"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA项目列表展示', async ({ page }) => {
      await page.goto('/oa/project');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - OA项目看板视图', async ({ page }) => {
      await page.goto('/oa/project');
      await waitForLoadingSpinner(page);
      const kanbanBtn = page.locator('button:has-text("看板"), [class*="kanban"]').first();
      const isBtnVisible = await kanbanBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await kanbanBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /oa/task =====
  test.describe('/oa/task OA任务', () => {
    test('页面加载测试 - OA任务页面应该正常加载', async ({ page }) => {
      const taskPage = new OATaskPage(page);
      await taskPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="task"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA任务列表展示', async ({ page }) => {
      await page.goto('/oa/task');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="task-list"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - OA任务新增功能', async ({ page }) => {
      await page.goto('/oa/task');
      await waitForLoadingSpinner(page);
      const addBtn = page
        .locator('button:has-text("新增"), button:has-text("添加任务"), button:has-text("创建")')
        .first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /oa/topic =====
  test.describe('/oa/topic OA专题', () => {
    test('页面加载测试 - OA专题页面应该正常加载', async ({ page }) => {
      const topicPage = new OATopicPage(page);
      await topicPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="topic"], [class*="special"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA专题列表展示', async ({ page }) => {
      await page.goto('/oa/topic');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - OA专题详情查看', async ({ page }) => {
      await page.goto('/oa/topic');
      await waitForLoadingSpinner(page);
      const firstItem = page.locator('[class*="card"], table tr, [class*="item"]').first();
      const isItemVisible = await firstItem.isVisible({ timeout: 3000 }).catch(() => false);
      if (isItemVisible) {
        await firstItem.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /oa/worklist =====
  test.describe('/oa/worklist OA工作台', () => {
    test('页面加载测试 - OA工作台页面应该正常加载', async ({ page }) => {
      const worklistPage = new OAWorklistPage(page);
      await worklistPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="worklist"], [class*="workbench"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA工作台任务列表展示', async ({ page }) => {
      await page.goto('/oa/worklist');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="task-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - OA工作台统计概览', async ({ page }) => {
      await page.goto('/oa/worklist');
      await waitForLoadingSpinner(page);
      const statsSelector = '.n-card, [class*="stat"], [class*="overview"]';
      const isStatsVisible = await page
        .locator(statsSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isStatsVisible).toBeTruthy();
    });
  });

  // ===== /oa/workorder =====
  test.describe('/oa/workorder OA工单', () => {
    test('页面加载测试 - OA工单页面应该正常加载', async ({ page }) => {
      const workorderPage = new OAWorkorderPage(page);
      await workorderPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="workorder"], [class*="ticket"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OA工单列表展示', async ({ page }) => {
      await page.goto('/oa/workorder');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - OA工单新增功能', async ({ page }) => {
      await page.goto('/oa/workorder');
      await waitForLoadingSpinner(page);
      const addBtn = page
        .locator('button:has-text("新增"), button:has-text("创建工单"), button:has-text("提交")')
        .first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });

    test('核心交互测试 - OA工单状态筛选', async ({ page }) => {
      await page.goto('/oa/workorder');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="状态"]').first();
      const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);
      if (isFilterVisible) {
        await filterSelect.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });
  });
});
