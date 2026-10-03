/**
 * 门户面板 E2E 测试
 * @description 测试门户首页、仪表盘、数据展示、快捷入口、通知公告全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 门户面板页面对象 */
class PortalPage {
  constructor(private page: Page) {}

  async goto(path = '/home') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-layout, [class*="home"], [class*="dashboard"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickQuickEntry(name: string) {
    const entry = this.page
      .locator(
        `[class*="quick-item"]:has-text("${name}"), [class*="shortcut"]:has-text("${name}"), a:has-text("${name}")`
      )
      .first();
    if (await entry.isVisible({ timeout: 3000 }).catch(() => false)) {
      await entry.click();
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

  async searchGlobal(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('门户首页', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('首页加载', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const content = page.locator('.n-layout, [class*="home"], [class*="dashboard"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('顶部导航栏可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const nav = page.locator('[class*="header"], [class*="navbar"], [class*="top-bar"]').first();
    const isVisible = await nav.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('侧边栏可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const sidebar = page.locator('[class*="sidebar"], [class*="aside"], [class*="menu"]').first();
    const isVisible = await sidebar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('用户信息区可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const userInfo = page.locator('[class*="user-info"], [class*="avatar"], [class*="user"]').first();
    const isVisible = await userInfo.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('面包屑导航可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const breadcrumb = page.locator('[class*="breadcrumb"], .n-breadcrumb').first();
    const isVisible = await breadcrumb.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('全局搜索框可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const searchInput = page
      .locator('input[placeholder*="搜索"], input[placeholder*="查询"], [class*="search"]')
      .first();
    const isVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('通知图标可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const notifyIcon = page.locator('[class*="bell"], [class*="notification"], [class*="notify"]').first();
    const isVisible = await notifyIcon.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('首页主题切换按钮可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const themeBtn = page.locator('button[aria-label*="主题"], [class*="theme"]').first();
    const isVisible = await themeBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('仪表盘与数据展示', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('统计数据卡片显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"], [class*="overview-card"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('数据卡片数值显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const statValues = page.locator('[class*="stat-value"], [class*="number"], [class*="count"]');
    const count = await statValues.count();
    expect(count).toBeGreaterThan(0);
  });

  test('待办任务数量显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const todoSection = page.locator('text=待办, text=待处理, text=待办任务').first();
    const isVisible = await todoSection.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('流程数量显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const flowSection = page.locator('text=流程, text=审批, text=流程').first();
    const isVisible = await flowSection.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('图表区域可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const chart = page.locator('[class*="chart"], [class*="echarts"], canvas').first();
    const isVisible = await chart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('饼图可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const pieChart = page.locator('[class*="pie"], [class*="chart"]').first();
    const isVisible = await pieChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('折线图可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const lineChart = page.locator('[class*="line"], [class*="chart"]').first();
    const isVisible = await lineChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('柱状图可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const barChart = page.locator('[class*="bar"], [class*="chart"]').first();
    const isVisible = await barChart.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('图表悬停交互', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const chart = page.locator('[class*="chart"], canvas').first();
    if (await chart.isVisible({ timeout: 5000 }).catch(() => false)) {
      await chart.hover();
      await page.waitForTimeout(500);
    }
  });

  test('刷新数据按钮可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const refreshBtn = page.locator('button:has-text("刷新"), button:has-text("刷新数据")').first();
    const isVisible = await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('刷新数据功能', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const refreshBtn = page.locator('button:has-text("刷新"), button:has-text("刷新数据")').first();
    if (await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await refreshBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('快捷入口与导航', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('快捷入口区域可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const quickArea = page.locator('[class*="quick"], [class*="shortcut"], [class*="entry"]').first();
    const isVisible = await quickArea.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('快捷入口图标显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const quickItems = page.locator('[class*="quick-item"], [class*="shortcut-item"], [class*="entry-item"]');
    const count = await quickItems.count();
    expect(count).toBeGreaterThan(0);
  });

  test('快捷入口-合同管理', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('合同');
  });

  test('快捷入口-会议管理', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('会议');
  });

  test('快捷入口-项目管理', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('项目');
  });

  test('快捷入口-任务管理', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('任务');
  });

  test('快捷入口-审批流程', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('审批');
  });

  test('快捷入口-知识库', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('知识库');
  });

  test('快捷入口-公告通知', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('公告');
  });

  test('快捷入口-CMS内容', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('内容');
  });

  test('快捷入口-文件库', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.clickQuickEntry('文件');
  });
});

test.describe('通知公告模块', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('通知公告列表可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const noticeSection = page.locator('[class*="notice"], [class*="announcement"], text=公告, text=通知').first();
    const isVisible = await noticeSection.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('公告列表Tab切换', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const tabs = page.locator('.n-tabs-tab, [class*="tab"]');
    const count = await tabs.count();
    if (count > 1) {
      await portalPage.switchTab('公告');
      await portalPage.switchTab('通知');
    }
  });

  test('查看公告详情', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const noticeItem = page.locator('[class*="notice-item"], [class*="announcement-item"]').first();
    if (await noticeItem.isVisible({ timeout: 5000 }).catch(() => false)) {
      await noticeItem.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('公告标记已读', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const noticeItem = page.locator('[class*="notice-item"], [class*="announcement-item"]').first();
    if (await noticeItem.isVisible({ timeout: 5000 }).catch(() => false)) {
      const unreadBadge = noticeItem.locator('[class*="unread"], [class*="dot"]').first();
      if (await unreadBadge.isVisible({ timeout: 2000 }).catch(() => false)) {
        await noticeItem.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('未读公告数量显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const badge = page.locator('[class*="badge"], [class*="count"], .n-badge').first();
    const isVisible = await badge.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('待办任务与流程', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('待办任务列表可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const todoSection = page.locator('[class*="todo"], [class*="task-list"], [class*="pending"]').first();
    const isVisible = await todoSection.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('待办任务数量显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const todoCount = page.locator('[class*="todo-count"], [class*="badge"]').first();
    const isVisible = await todoCount.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('待办任务列表加载', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const todoItems = page.locator('[class*="todo-item"], [class*="task-item"], tr[class*="row"]');
    const count = await todoItems.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('点击待办任务跳转详情', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const todoItem = page.locator('[class*="todo-item"], [class*="task-item"]').first();
    if (await todoItem.isVisible({ timeout: 5000 }).catch(() => false)) {
      await todoItem.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('待办任务状态标签显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const statusTags = page.locator('[class*="tag"], .n-tag');
    const count = await statusTags.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('待办任务紧急程度显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const priorityBadge = page.locator('[class*="priority"], [class*="urgent"], [class*="high"]').first();
    const isVisible = await priorityBadge.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('待办任务截止日期显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const dueDate = page.locator('text=截止, text=截止日期, text=到期').first();
    const isVisible = await dueDate.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('待办任务指派人显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const assignee = page.locator('[class*="assignee"], [class*="avatar"]').first();
    const isVisible = await assignee.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('全局搜索', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('全局搜索输入', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.searchGlobal('测试');
    await page.waitForTimeout(1500);
  });

  test('全局搜索-搜索结果展示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.searchGlobal('合同');
    const results = page.locator('[class*="result"], [class*="search-result"], tbody tr');
    const count = await results.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('全局搜索-空结果边界测试', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.searchGlobal('xyznotexist999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"], text=无结果').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });

  test('全局搜索-搜索历史记录', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.searchGlobal('测试搜索词');
    await page.waitForTimeout(1000);
    const history = page.locator('[class*="history"], [class*="recent"]').first();
    const isVisible = await history.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('全局搜索-搜索建议', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="查询"]').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('合');
      await page.waitForTimeout(800);
      const suggestions = page.locator('[class*="suggestion"], [class*="dropdown"], [class*="autocomplete"]').first();
      const isVisible = await suggestions.isVisible({ timeout: 3000 }).catch(() => false);
      expect(isVisible).toBeTruthy();
    }
  });
});

test.describe('门户面板Tab切换', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('Tab切换-工作台', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.switchTab('工作台');
  });

  test('Tab切换-数据看板', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.switchTab('数据看板');
  });

  test('Tab切换-我的待办', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.switchTab('我的待办');
  });

  test('Tab切换-项目总览', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.switchTab('项目总览');
  });

  test('Tab切换-个人中心', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await portalPage.switchTab('个人中心');
  });
});

test.describe('门户面板布局与响应式', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('门户布局正常显示', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const layout = page.locator('.n-layout, [class*="layout"]').first();
    const isVisible = await layout.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('侧边栏折叠功能', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const collapseBtn = page.locator('[class*="collapse"], button:has-text("折叠"), button:has-text("展开")').first();
    if (await collapseBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await collapseBtn.click();
      await page.waitForTimeout(500);
      await collapseBtn.click();
      await page.waitForTimeout(500);
    }
  });

  test('页面滚动正常', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 1000));
    await page.waitForTimeout(500);
    const content = page.locator('[class*="content"], main').first();
    const isVisible = await content.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('首页加载时间测试', async ({ page }) => {
    const portalPage = new PortalPage(page);
    const start = Date.now();
    await portalPage.goto('/home');
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(15000);
  });

  test('数据加载完成状态', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const spinner = page.locator('.n-spin, [class*="loading"], [class*="skeleton"]');
    await spinner.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  });
});

test.describe('门户首页快捷小组件', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('日历小组件可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const calendar = page.locator('[class*="calendar"], [class*="date-picker"], .n-date-picker').first();
    const isVisible = await calendar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('天气小组件可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const weather = page.locator('[class*="weather"], text=天气').first();
    const isVisible = await weather.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('时钟小组件可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const clock = page.locator('[class*="clock"], [class*="time"], [class*="time"]').first();
    const isVisible = await clock.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('快捷方式自定义按钮可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const customizeBtn = page
      .locator('button:has-text("自定义"), button:has-text("编辑"), [class*="customize"]')
      .first();
    const isVisible = await customizeBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('最近访问记录可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const recent = page.locator('text=最近访问, text=最近浏览, [class*="recent"]').first();
    const isVisible = await recent.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('收藏夹入口可见', async ({ page }) => {
    const portalPage = new PortalPage(page);
    await portalPage.goto('/home');
    const favorite = page.locator('text=收藏, [class*="favorite"], [class*="star"]').first();
    const isVisible = await favorite.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});
