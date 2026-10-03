/**
 * OA项目 E2E 测试
 * @description 测试项目账目、会议、统计、成员、数据中台、工时、任务画像、签到、值班管理等功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：项目账目 */
class ProjectAccountPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/account');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：项目会议 */
class ProjectConferencePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/conference');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：项目统计 */
class ProjectStatisticsPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/statistics');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：项目成员 */
class ProjectMembersPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/members');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：数据中台 */
class ProjectDcHomePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/dc-home');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：项目工时 */
class ProjectTaskTimePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/task-time');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：任务画像 */
class MissionProfilePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/mission-profile');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：签到 */
class ProjectCheckingInPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/checking-in');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：值班管理 */
class DutyManagementPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/duty-management');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：学习 */
class ProjectLearningPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/learning');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：评论 */
class ProjectCommentPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/comment');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：网格设计 */
class GridDesignPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/project/grid-design');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('OA项目功能测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /project/account =====
  test.describe('/project/account 项目账目', () => {
    test('页面加载测试 - 项目账目页面应该正常加载', async ({ page }) => {
      const pg = new ProjectAccountPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="account"], [class*="finance"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 账目表格展示', async ({ page }) => {
      await page.goto('/project/account');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 账目筛选功能', async ({ page }) => {
      await page.goto('/project/account');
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

  // ===== /project/conference =====
  test.describe('/project/conference 项目会议', () => {
    test('页面加载测试 - 项目会议页面应该正常加载', async ({ page }) => {
      const pg = new ProjectConferencePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="conference"], [class*="meeting"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 会议列表展示', async ({ page }) => {
      await page.goto('/project/conference');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 会议日历视图', async ({ page }) => {
      await page.goto('/project/conference');
      await waitForLoadingSpinner(page);
      const calBtn = page.locator('button:has-text("日历"), [class*="calendar"]').first();
      const isBtnVisible = await calBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await calBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /project/statistics =====
  test.describe('/project/statistics 项目统计', () => {
    test('页面加载测试 - 项目统计页面应该正常加载', async ({ page }) => {
      const pg = new ProjectStatisticsPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="statistics"], [class*="stat"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 统计数据图表展示', async ({ page }) => {
      await page.goto('/project/statistics');
      await waitForLoadingSpinner(page);
      const chartSelector = '[class*="chart"], [class*="graph"], .n-chart, .n-data-table';
      const isVisible = await page
        .locator(chartSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isVisible).toBeTruthy();
    });

    test('边界条件测试 - 统计时间范围切换', async ({ page }) => {
      await page.goto('/project/statistics');
      await waitForLoadingSpinner(page);
      const datePicker = page.locator('.n-date-picker, [class*="date-picker"], [placeholder*="日期"]').first();
      const isDateVisible = await datePicker.isVisible({ timeout: 3000 }).catch(() => false);
      if (isDateVisible) {
        await datePicker.click();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
      }
    });
  });

  // ===== /project/members =====
  test.describe('/project/members 项目成员', () => {
    test('页面加载测试 - 项目成员页面应该正常加载', async ({ page }) => {
      const pg = new ProjectMembersPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="member"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 成员列表展示', async ({ page }) => {
      await page.goto('/project/members');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="member-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 添加项目成员', async ({ page }) => {
      await page.goto('/project/members');
      await waitForLoadingSpinner(page);
      const addBtn = page
        .locator('button:has-text("添加"), button:has-text("新增成员"), button:has-text("邀请")')
        .first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /project/dc-home =====
  test.describe('/project/dc-home 项目数据中台', () => {
    test('页面加载测试 - 数据中台页面应该正常加载', async ({ page }) => {
      const pg = new ProjectDcHomePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="dc-home"], [class*="data"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 数据概览展示', async ({ page }) => {
      await page.goto('/project/dc-home');
      await waitForLoadingSpinner(page);
      const chartSelector = '[class*="chart"], [class*="graph"], .n-card';
      const isChartVisible = await page
        .locator(chartSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isChartVisible).toBeTruthy();
    });

    test('边界条件测试 - 数据中台Tab切换', async ({ page }) => {
      await page.goto('/project/dc-home');
      await waitForLoadingSpinner(page);
      const tabs = page.locator('.n-tabs-tab, [class*="tab"]');
      const tabCount = await tabs.count();
      if (tabCount > 1) {
        await tabs.nth(1).click();
        await page.waitForTimeout(500);
        await tabs.first().click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /project/task-time =====
  test.describe('/project/task-time 项目工时', () => {
    test('页面加载测试 - 项目工时页面应该正常加载', async ({ page }) => {
      const pg = new ProjectTaskTimePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="task-time"], [class*="hours"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 工时表格展示', async ({ page }) => {
      await page.goto('/project/task-time');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 工时统计功能', async ({ page }) => {
      await page.goto('/project/task-time');
      await waitForLoadingSpinner(page);
      const statsSelector = '.n-card, [class*="stat"]';
      const isStatsVisible = await page
        .locator(statsSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isStatsVisible).toBeTruthy();
    });
  });

  // ===== /project/mission-profile =====
  test.describe('/project/mission-profile 任务画像', () => {
    test('页面加载测试 - 任务画像页面应该正常加载', async ({ page }) => {
      const pg = new MissionProfilePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="mission"], [class*="profile"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 画像图表展示', async ({ page }) => {
      await page.goto('/project/mission-profile');
      await waitForLoadingSpinner(page);
      const chartSelector = '[class*="chart"], [class*="graph"], .n-card';
      const isChartVisible = await page
        .locator(chartSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isChartVisible).toBeTruthy();
    });

    test('边界条件测试 - 任务筛选', async ({ page }) => {
      await page.goto('/project/mission-profile');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="筛选"]').first();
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

  // ===== /project/checking-in =====
  test.describe('/project/checking-in 签到', () => {
    test('页面加载测试 - 签到页面应该正常加载', async ({ page }) => {
      const pg = new ProjectCheckingInPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="checking"], [class*="sign"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 签到按钮可用', async ({ page }) => {
      await page.goto('/project/checking-in');
      await waitForLoadingSpinner(page);
      const signBtn = page
        .locator('button:has-text("签到"), button:has-text("打卡"), button:has-text("签到打卡")')
        .first();
      const isBtnVisible = await signBtn.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isBtnVisible).toBeTruthy();
    });

    test('边界条件测试 - 签到记录展示', async ({ page }) => {
      await page.goto('/project/checking-in');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="record"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });
  });

  // ===== /project/duty-management =====
  test.describe('/project/duty-management 值班管理', () => {
    test('页面加载测试 - 值班管理页面应该正常加载', async ({ page }) => {
      const pg = new DutyManagementPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="duty"], [class*="oncall"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 值班表展示', async ({ page }) => {
      await page.goto('/project/duty-management');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="schedule"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 值班日历视图', async ({ page }) => {
      await page.goto('/project/duty-management');
      await waitForLoadingSpinner(page);
      const calBtn = page.locator('button:has-text("日历"), [class*="calendar"]').first();
      const isBtnVisible = await calBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await calBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /project/learning =====
  test.describe('/project/learning 学习', () => {
    test('页面加载测试 - 学习页面应该正常加载', async ({ page }) => {
      const pg = new ProjectLearningPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="learning"], [class*="study"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 学习资源展示', async ({ page }) => {
      await page.goto('/project/learning');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 学习记录筛选', async ({ page }) => {
      await page.goto('/project/learning');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="筛选"], [placeholder*="类型"]').first();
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

  // ===== /project/comment =====
  test.describe('/project/comment 评论', () => {
    test('页面加载测试 - 评论页面应该正常加载', async ({ page }) => {
      const pg = new ProjectCommentPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="comment"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 评论列表展示', async ({ page }) => {
      await page.goto('/project/comment');
      await waitForLoadingSpinner(page);
      const listSelector = '[class*="comment"], [class*="data-table"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 评论回复功能', async ({ page }) => {
      await page.goto('/project/comment');
      await waitForLoadingSpinner(page);
      const replyBtn = page.locator('button:has-text("回复"), [class*="reply"]').first();
      const isBtnVisible = await replyBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await replyBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /project/grid-design =====
  test.describe('/project/grid-design 网格设计', () => {
    test('页面加载测试 - 网格设计页面应该正常加载', async ({ page }) => {
      const pg = new GridDesignPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="grid"], [class*="design"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 网格编辑器展示', async ({ page }) => {
      await page.goto('/project/grid-design');
      await waitForLoadingSpinner(page);
      const editorSelector = '[class*="grid"], [class*="design-area"], .n-card';
      const isEditorVisible = await page
        .locator(editorSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isEditorVisible).toBeTruthy();
    });

    test('边界条件测试 - 网格添加功能', async ({ page }) => {
      await page.goto('/project/grid-design');
      await waitForLoadingSpinner(page);
      const addBtn = page
        .locator('button:has-text("添加"), button:has-text("新增网格"), button:has-text("创建")')
        .first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });
});
