/**
 * 会议管理 E2E 测试
 * @description 测试会议列表、会议创建、编辑、取消全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 会议管理页面对象 */
class MeetingPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/meeting');
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="meeting"], [class*="toolbar"]', { timeout: 10000 })
      .catch(() => {});
  }

  async switchViewMode(mode: 'list' | 'card' | 'calendar') {
    const modeBtn = this.page
      .locator(
        `button:has-text("${mode === 'list' ? '列表' : mode === 'card' ? '卡片' : '日历'}"), [class*="view-mode"]`
      )
      .first();
    if (await modeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await modeBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickNewMeeting() {
    const addBtn = this.page
      .locator('button:has-text("新建会议"), button:has-text("新增会议"), button:has-text("创建会议")')
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchMeeting(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="会议名称"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstMeetingDetail() {
    const firstRow = this.page.locator('[class*="meeting-title-link"], tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async switchStatusTab(tabName: string) {
    const tab = this.page.locator(`.n-tabs-tab:has-text("${tabName}"), [class*="tab"]:has-text("${tabName}")`).first();
    if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await tab.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('会议列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('会议列表页面加载', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    const content = page.locator('.n-card, [class*="meeting"], [class*="toolbar"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('统计数据卡片显示', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    const tabPanes = page.locator('.n-tab-pane, [class*="status-tab"]');
    const count = await tabPanes.count();
    expect(count).toBeGreaterThan(0);
  });

  test('状态Tab切换-全部', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.switchStatusTab('全部');
  });

  test('状态Tab切换-未开始', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.switchStatusTab('未开始');
  });

  test('状态Tab切换-进行中', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.switchStatusTab('进行中');
  });

  test('状态Tab切换-已完成', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.switchStatusTab('已完成');
  });

  test('视图切换-卡片视图', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.switchViewMode('card');
    const cardView = page.locator('[class*="card-view"], [class*="meeting-card"]').first();
    const isCardVisible = await cardView.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isCardVisible).toBeTruthy();
  });

  test('视图切换-日历视图', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.switchViewMode('calendar');
    const calendarView = page.locator('[class*="calendar"], [class*="full-calendar"], [class*="schedule"]').first();
    const isCalendarVisible = await calendarView.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isCalendarVisible).toBeTruthy();
  });
});

test.describe('会议搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索会议名称', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.searchMeeting('测试会议');
    await page.waitForTimeout(1500);
    await meetingPage.searchMeeting('');
  });

  test('按会议室筛选', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    const roomSelect = page
      .locator('[class*="n-select"]:has-text("会议室"), [class*="n-select"]:has-text("选择会议室")')
      .first();
    if (await roomSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
      await roomSelect.click();
      const option = page.locator('.n-base-select-option, [class*="select-option"]').first();
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('空列表边界测试', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.searchMeeting('不存在的会议名称XYZ123');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('会议创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新建会议按钮点击', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.clickNewMeeting();
    const modal = page.locator('.n-modal, [class*="modal"], .n-drawer').first();
    const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isModalVisible).toBeTruthy();
  });

  test('会议表单填写', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.clickNewMeeting();

    const inputs = page.locator('.n-input input, .n-select input, .n-date-picker input');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    // 填写会议名称
    const nameInput = page
      .locator('input[placeholder*="名称"], input[placeholder*="标题"], input[placeholder*="主题"]')
      .first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`自动化测试会议_${Date.now()}`);
    }
  });

  test('取消新建会议', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.clickNewMeeting();

    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForModalClose(page);
    }
  });
});

test.describe('会议详情', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看会议详情', async ({ page }) => {
    const meetingPage = new MeetingPage(page);
    await meetingPage.goto();
    await meetingPage.clickFirstMeetingDetail();
    const detail = page.locator('[class*="detail"], [class*="meeting-detail"], form, .n-form').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });
});
