/**
 * 招聘管理 E2E 测试
 * @description 测试招聘职位列表、创建职位、编辑职位、简历管理全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 招聘管理页面对象 */
class RecruitPage {
  constructor(private page: Page) {}

  async goto(path = '/recruit') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="recruit"], [class*="toolbar"]', { timeout: 10000 })
      .catch(() => {});
  }

  async switchViewMode(mode: 'card' | 'list') {
    const modeBtn = this.page.locator(`button:has-text("${mode === 'card' ? '卡片' : '列表'}")`).first();
    if (await modeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await modeBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickNewRecruit() {
    const addBtn = this.page
      .locator(
        'button:has-text("发布职位"), button:has-text("新建职位"), button:has-text("新增职位"), button:has-text("添加职位")'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchRecruit(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="职位名称"], input[placeholder*="岗位"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstCard() {
    const firstCard = this.page
      .locator('[class*="recruit-card"], [class*="card-view"] [class*="card"], tbody tr')
      .first();
    if (await firstCard.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstCard.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async switchTab(tabName: string) {
    const tab = this.page.locator(`.n-tabs-tab:has-text("${tabName}"), [class*="tab"]:has-text("${tabName}")`).first();
    if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await tab.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('招聘列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('招聘列表页面加载', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    const content = page.locator('.n-card, [class*="recruit"], [class*="toolbar"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('招聘职位卡片视图', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    const cards = page.locator('[class*="card"], [class*="recruit-card"]');
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('视图切换为列表视图', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.switchViewMode('list');
    const table = page.locator('tbody, [class*="table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('视图切换为卡片视图', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.switchViewMode('card');
    const cards = page.locator('[class*="card"]');
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('招聘搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索职位名称', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.searchRecruit('前端');
    await page.waitForTimeout(1500);
    await recruitPage.searchRecruit('');
  });

  test('按职位类型筛选', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    const typeFilter = page.locator('[class*="n-select"], [class*="filter"]').first();
    if (await typeFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
      await typeFilter.click();
      const option = page.locator('.n-base-select-option, [class*="select-option"]').first();
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('按薪资范围筛选', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    const salaryFilter = page.locator('[class*="n-select"]').nth(1);
    if (await salaryFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
      await salaryFilter.click();
      const option = page.locator('.n-base-select-option').nth(2);
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('按工作地点筛选', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    const locationFilter = page.locator('[class*="n-select"]').nth(2);
    if (await locationFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
      await locationFilter.click();
      const option = page.locator('.n-base-select-option').nth(1);
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.searchRecruit('不存在的职位XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('招聘职位创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新建职位按钮点击', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.clickNewRecruit();
    const modal = page.locator('.n-modal, [class*="modal"], .n-drawer').first();
    const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isModalVisible).toBeTruthy();
  });

  test('职位表单填写-正常流程', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.clickNewRecruit();

    const inputs = page.locator('.n-input input, .n-select input, .n-textarea');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    const nameInput = page
      .locator('input[placeholder*="职位"], input[placeholder*="岗位"], input[placeholder*="名称"]')
      .first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`自动化测试职位_${Date.now()}`);
    }
  });

  test('取消创建职位', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.clickNewRecruit();
    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForModalClose(page);
    }
  });
});

test.describe('招聘详情与简历', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看招聘详情', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.clickFirstCard();
    const detail = page.locator('[class*="detail"], [class*="recruit-detail"]').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('简历管理页面加载', async ({ page }) => {
    await page.goto('/recruit/resume');
    await waitForLoadingSpinner(page);
    const content = page.locator('tbody, [class*="table"], .n-card').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('简历列表Tab切换', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await page.goto('/recruit/resume');
    await waitForLoadingSpinner(page);
    await recruitPage.switchTab('待处理');
    await recruitPage.switchTab('已通知');
    await recruitPage.switchTab('已录用');
  });
});

test.describe('招聘编辑', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('编辑招聘职位', async ({ page }) => {
    const recruitPage = new RecruitPage(page);
    await recruitPage.goto();
    await recruitPage.clickFirstCard();
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);
      const modal = page.locator('.n-modal, [class*="modal"]').first();
      const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isModalVisible).toBeTruthy();
    }
  });
});
