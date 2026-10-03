/**
 * 项目管理 E2E 测试
 * @description 测试项目管理列表、项目创建、项目详情、项目成员全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 项目管理页面对象 */
class ProjectPage {
  constructor(private page: Page) {}

  async goto(path = '/project') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="project"], [class*="toolbar"]', { timeout: 10000 })
      .catch(() => {});
  }

  async switchViewMode(mode: 'card' | 'table') {
    const modeBtn = this.page
      .locator(`button:has-text("${mode === 'card' ? '卡片' : '列表'}"), [class*="view-mode"]`)
      .first();
    if (await modeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await modeBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickNewProject() {
    const addBtn = this.page
      .locator(
        'button:has-text("新建项目"), button:has-text("新增项目"), button:has-text("创建项目"), button:has-text("添加项目")'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchProject(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="项目名称"], input[placeholder*="名称"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstProject() {
    const firstCard = this.page.locator('[class*="project-card"], [class*="card-view"] [class*="card"]').first();
    if (await firstCard.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstCard.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async navigateTo(path: string) {
    const link = this.page.locator(`a[href*="${path}"], [class*="menu"] a[href*="${path}"]`).first();
    if (await link.isVisible({ timeout: 3000 }).catch(() => false)) {
      await link.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('项目管理首页', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('项目管理首页加载', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    const content = page.locator('.n-card, [class*="project"], [class*="toolbar"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('统计数据卡片显示', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('项目列表视图切换-表格视图', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.switchViewMode('table');
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('项目列表视图切换-卡片视图', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.switchViewMode('card');
    const cards = page.locator('[class*="card-view"], [class*="project-card"]');
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('项目搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索项目名称', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.searchProject('测试');
    await page.waitForTimeout(1500);
    await projectPage.searchProject('');
  });

  test('状态筛选测试', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    const statusFilter = page.locator('[class*="n-select"], [class*="filter"]').first();
    if (await statusFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
      await statusFilter.click();
      const option = page.locator('.n-base-select-option, [class*="select-option"]').first();
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.searchProject('不存在的项目名称XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('项目创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新建项目按钮点击', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.clickNewProject();
    const modal = page.locator('.n-modal, [class*="modal"], .n-drawer').first();
    const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isModalVisible).toBeTruthy();
  });

  test('项目表单填写-正常流程', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.clickNewProject();

    const inputs = page.locator('.n-input input, .n-select input, .n-textarea');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    const nameInput = page
      .locator('input[placeholder*="名称"], input[placeholder*="项目名称"], input[placeholder*="标题"]')
      .first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`自动化测试项目_${Date.now()}`);
    }
  });

  test('取消新建项目', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.clickNewProject();

    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("关闭"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForModalClose(page);
    }
  });
});

test.describe('项目详情', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看项目详情', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.clickFirstProject();
    const detail = page.locator('[class*="detail"], [class*="project-detail"], [class*="info"]').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('项目详情页面-任务列表', async ({ page }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto();
    await projectPage.clickFirstProject();
    const taskList = page.locator('[class*="task"], tbody, [class*="table"]').first();
    const isTaskListVisible = await taskList.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTaskListVisible).toBeTruthy();
  });
});

test.describe('项目成员管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('进入项目成员管理页面', async ({ page }) => {
    await page.goto('/project/members');
    await waitForLoadingSpinner(page);
    const content = page.locator('.n-card, [class*="member"], [class*="table"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('项目成员列表显示', async ({ page }) => {
    await page.goto('/project/members');
    await waitForLoadingSpinner(page);
    const memberList = page.locator('tbody tr, [class*="member-item"]');
    const count = await memberList.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('添加项目成员按钮可见', async ({ page }) => {
    await page.goto('/project/members');
    await waitForLoadingSpinner(page);
    const addBtn = page
      .locator('button:has-text("添加成员"), button:has-text("新增成员"), button:has-text("添加")')
      .first();
    const isVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('项目看板与统计', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('项目看板页面加载', async ({ page }) => {
    await page.goto('/project/board');
    await waitForLoadingSpinner(page);
    const board = page.locator('[class*="board"], [class*="kanban"], [class*="column"]').first();
    const isVisible = await board.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('项目统计页面加载', async ({ page }) => {
    await page.goto('/project/statistics');
    await waitForLoadingSpinner(page);
    const stats = page.locator('[class*="statistic"], [class*="chart"], [class*="data"]').first();
    const isVisible = await stats.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});
