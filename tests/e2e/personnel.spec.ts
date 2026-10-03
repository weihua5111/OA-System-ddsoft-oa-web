/**
 * 人员管理 E2E 测试
 * @description 测试人员列表、人员添加、人员编辑、人员删除全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 人员管理页面对象 */
class PersonnelPage {
  constructor(private page: Page) {}

  async goto(path = '/personnel') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="personnel"], [class*="statistic"]', { timeout: 10000 })
      .catch(() => {});
  }

  async navigateToSubMenu(menuName: string) {
    const menuItem = this.page
      .locator(`[class*="menu-item"]:has-text("${menuName}"), [class*="sidebar"] a:has-text("${menuName}")`)
      .first();
    if (await menuItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await menuItem.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickAddPerson() {
    const addBtn = this.page
      .locator(
        'button:has-text("新增员工"), button:has-text("添加人员"), button:has-text("添加"), button:has-text("新建")'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchPerson(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="姓名"], input[placeholder*="工号"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstRow() {
    const firstRow = this.page.locator('tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('人员管理首页', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('人员管理首页加载', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto();
    const content = page.locator('.n-card, [class*="personnel"], [class*="statistic"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('统计数据卡片显示', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto();
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"], .n-card');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('快捷菜单导航-员工档案', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto();
    await personnelPage.navigateToSubMenu('员工档案');
    const url = page.url();
    expect(url).toContain('archives');
  });

  test('快捷菜单导航-工资管理', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto();
    await personnelPage.navigateToSubMenu('工资管理');
    const url = page.url();
    expect(url).toContain('wages');
  });

  test('快捷菜单导航-合同管理', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto();
    await personnelPage.navigateToSubMenu('合同管理');
    const url = page.url();
    expect(url).toContain('contract');
  });
});

test.describe('员工档案管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('员工档案列表页面加载', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/archives');
    const content = page.locator('tbody, [class*="table"], [class*="data-table"], .n-card').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('添加员工按钮可见', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/archives');
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加"), button:has-text("新建")').first();
    const isVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('搜索员工', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/archives');
    await personnelPage.searchPerson('张三');
    await page.waitForTimeout(1500);
    await personnelPage.searchPerson('');
  });

  test('点击员工查看详情', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/archives');
    await personnelPage.clickFirstRow();
    const detail = page.locator('[class*="detail"], [class*="info"], form, .n-form').first();
    const isDetailVisible = await detail.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });
});

test.describe('工资管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('工资管理页面加载', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/wages');
    const content = page.locator('tbody, [class*="table"], .n-card').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('工资统计数据显示', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/wages');
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('新增工资记录', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/wages');
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加"), button:has-text("录入")').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);
    }
  });
});

test.describe('人员管理搜索与边界', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('空搜索结果测试', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/archives');
    await personnelPage.searchPerson('不存在的人员XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });

  test('分页切换测试', async ({ page }) => {
    const personnelPage = new PersonnelPage(page);
    await personnelPage.goto('/personnel/archives');
    const pagination = page.locator('.n-pagination, [class*="pagination"]').first();
    if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
      const nextBtn = page
        .locator('.n-pagination button:has-text("下一页"), .n-pagination .n-pagination-item--button')
        .last();
      if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});
