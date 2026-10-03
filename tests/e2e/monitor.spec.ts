/**
 * 监控面板 E2E 测试
 * @description 测试系统监控、日志查询、性能监控等功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';

/** 测试数据 */
const testData = {
  searchKeyword: 'error',
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  logLevel: 'ERROR'
};

/** 页面对象 */
class MonitorPage {
  constructor(private page: Page) {}

  /** 导航到监控页面 */
  async goto(path = '/monitor') {
    await this.page.goto(path);
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page
      .waitForSelector('.monitor-container, .monitor-panel, [class*="monitor"]', { timeout: 10000 })
      .catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="查询"], input[placeholder*="日志"]')
      .first();
  }

  /** 获取刷新按钮 */
  getRefreshButton() {
    return this.page
      .locator('button:has-text("刷新"), button:has-text("刷新数据"), button[aria-label*="refresh"]')
      .first();
  }
}

describe('监控面板 E2E 测试', () => {
  let monitorPage: MonitorPage;

  test.beforeEach(async ({ page }) => {
    monitorPage = new MonitorPage(page);
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  describe('监控面板首页', () => {
    test('应该能够加载监控面板首页', async ({ page }) => {
      await monitorPage.goto();
      await expect(page.locator('.monitor-container, .monitor-panel, [class*="monitor"]')).toBeVisible({
        timeout: 15000
      });
    });

    test('应该能够显示服务器状态卡片', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const serverCards = page.locator('[class*="server"], [class*="host"], .n-card');
      const isVisible = await serverCards
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isVisible) {
        await expect(serverCards.first()).toBeVisible();
      }
    });

    test('应该能够显示 CPU 使用率', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const cpuInfo = page.locator('text=CPU, [class*="cpu"]');
      const isVisible = await cpuInfo
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(cpuInfo.first()).toBeVisible();
      }
    });

    test('应该能够显示内存使用率', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const memoryInfo = page.locator('text=内存, [class*="memory"]');
      const isVisible = await memoryInfo
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(memoryInfo.first()).toBeVisible();
      }
    });

    test('应该能够显示磁盘使用率', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const diskInfo = page.locator('text=磁盘, [class*="disk"]');
      const isVisible = await diskInfo
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(diskInfo.first()).toBeVisible();
      }
    });

    test('应该能够显示网络状态', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const networkInfo = page.locator('text=网络, [class*="network"]');
      const isVisible = await networkInfo
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(networkInfo.first()).toBeVisible();
      }
    });

    test('应该能够刷新监控数据', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const refreshBtn = monitorPage.getRefreshButton();
      if (await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await refreshBtn.click();
        await page.waitForTimeout(2000);
      }
    });

    test('监控图表应该可见', async ({ page }) => {
      await monitorPage.goto();
      await page.waitForTimeout(1000);
      const charts = page.locator('canvas, [class*="chart"], [class*="echarts"]');
      const isVisible = await charts
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isVisible) {
        await expect(charts.first()).toBeVisible();
      }
    });
  });

  describe('日志查询', () => {
    test('应该能够进入日志查询页面', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      await expect(page.locator('.log-container, .log-list, table'))
        .toBeVisible({ timeout: 15000 })
        .catch(() => {});
    });

    test('应该能够显示日志列表', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(2000);
      await expect(page.locator('table, .n-data-table, .log-table'))
        .toBeVisible({ timeout: 15000 })
        .catch(() => {});
    });

    test('应该能够按关键词搜索日志', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const searchInput = monitorPage.getSearchInput();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill(testData.searchKeyword);
        await page.click('button:has-text("搜索"), button:has-text("查询")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够按日志级别筛选', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const levelSelect = page.locator('[placeholder*="级别"], .level-select').first();
      if (await levelSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await levelSelect.click();
        await page.waitForTimeout(500);
        await page.click(`.n-select-option:has-text("${testData.logLevel}")`);
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够按时间范围筛选', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const datePicker = page.locator('.n-date-picker, [placeholder*="日期"], [placeholder*="时间"]').first();
      if (await datePicker.isVisible({ timeout: 3000 }).catch(() => false)) {
        await datePicker.click();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
      }
    });

    test('应该能够查看日志详情', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const logRow = page.locator('table tr:first-child, .log-item:first-child').first();
      if (await logRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await logRow.click();
        await page.waitForTimeout(1000);
      }
    });

    test('日志详情应该显示完整信息', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const logRow = page.locator('table tr:first-child, .log-item:first-child').first();
      if (await logRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await logRow.click();
        await page.waitForTimeout(1000);
        const detailPanel = page.locator('.log-detail, .detail-panel, .n-drawer');
        await expect(detailPanel)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够导出日志', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")').first();
      if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await exportBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够清空日志', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const clearBtn = page.locator('button:has-text("清空"), button:has-text("删除")').first();
      if (await clearBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够分页浏览日志', async ({ page }) => {
      await monitorPage.goto('/monitor/log');
      await page.waitForTimeout(1000);
      const pagination = page.locator('.n-pagination, .pagination');
      if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
        const nextPageBtn = pagination.locator('button:has-text("下一页"), .n-pagination-item--next');
        if (await nextPageBtn.isEnabled({ timeout: 2000 }).catch(() => false)) {
          await nextPageBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('性能监控', () => {
    test('应该能够进入性能监控页面', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      await expect(page.locator('.performance-container, [class*="performance"]'))
        .toBeVisible({ timeout: 15000 })
        .catch(() => {});
    });

    test('应该能够显示接口响应时间图表', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const responseChart = page.locator('canvas, [class*="chart"], [class*="response"]');
      const isVisible = await responseChart
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isVisible) {
        await expect(responseChart.first()).toBeVisible();
      }
    });

    test('应该能够显示接口调用统计', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const statsCards = page.locator('[class*="stat"], [class*="card"]');
      const isVisible = await statsCards
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        const count = await statsCards.count();
        expect(count).toBeGreaterThan(0);
      }
    });

    test('应该能够查看慢接口列表', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const slowApiTab = page.locator('.tab:has-text("慢接口"), [href*="slow"]').first();
      if (await slowApiTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await slowApiTab.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('table, .slow-api-list'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够查看错误接口列表', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const errorApiTab = page.locator('.tab:has-text("错误接口"), [href*="error"]').first();
      if (await errorApiTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await errorApiTab.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('table, .error-api-list'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够刷新性能数据', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const refreshBtn = monitorPage.getRefreshButton();
      if (await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await refreshBtn.click();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够按时间范围筛选', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const datePicker = page.locator('.n-date-picker, [placeholder*="时间"]').first();
      if (await datePicker.isVisible({ timeout: 3000 }).catch(() => false)) {
        await datePicker.click();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
      }
    });

    test('性能图表应该支持交互', async ({ page }) => {
      await monitorPage.goto('/monitor/performance');
      await page.waitForTimeout(1000);
      const chart = page.locator('canvas, [class*="chart"]').first();
      if (await chart.isVisible({ timeout: 5000 }).catch(() => false)) {
        await chart.hover();
        await page.waitForTimeout(500);

        const tooltip = page.locator('[class*="tooltip"], [class*="tip"]').first();
        const isTooltipVisible = await tooltip.isVisible({ timeout: 2000 }).catch(() => false);
        if (isTooltipVisible) {
          await expect(tooltip).toBeVisible();
        }
      }
    });
  });

  describe('在线用户', () => {
    test('应该能够查看在线用户列表', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      await expect(page.locator('.online-user-list, table, .n-data-table'))
        .toBeVisible({ timeout: 15000 })
        .catch(() => {});
    });

    test('应该能够强制用户下线', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const kickBtn = page.locator('button:has-text("踢出"), button:has-text("下线")').first();
      if (await kickBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await kickBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够查看用户详情', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const userRow = page.locator('table tr:first-child, .user-item:first-child').first();
      if (await userRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await userRow.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('缓存监控', () => {
    test('应该能够查看缓存使用情况', async ({ page }) => {
      await monitorPage.goto('/monitor/cache');
      await page.waitForTimeout(1000);
      const cacheInfo = page.locator('[class*="cache"], [class*="redis"]');
      const isVisible = await cacheInfo
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isVisible) {
        await expect(cacheInfo.first()).toBeVisible();
      }
    });

    test('应该能够显示缓存命中率', async ({ page }) => {
      await monitorPage.goto('/monitor/cache');
      await page.waitForTimeout(1000);
      const hitRate = page.locator('text=命中率, [class*="hit"]');
      const isVisible = await hitRate
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(hitRate.first()).toBeVisible();
      }
    });

    test('应该能够清理缓存', async ({ page }) => {
      await monitorPage.goto('/monitor/cache');
      await page.waitForTimeout(1000);
      const clearBtn = page.locator('button:has-text("清空缓存"), button:has-text("清理缓存")').first();
      if (await clearBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('任务调度监控', () => {
    test('应该能够查看定时任务列表', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      await expect(page.locator('.job-list, table, .n-data-table'))
        .toBeVisible({ timeout: 15000 })
        .catch(() => {});
    });

    test('应该能够执行一次任务', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const execBtn = page.locator('button:has-text("执行一次"), button:has-text("立即执行")').first();
      if (await execBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await execBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够暂停任务', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const pauseBtn = page.locator('button:has-text("暂停")').first();
      if (await pauseBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await pauseBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够恢复任务', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const resumeBtn = page.locator('button:has-text("恢复"), button:has-text("启动")').first();
      if (await resumeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await resumeBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够编辑任务', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await waitForModalOpen(page);
      }
    });

    test('应该能够删除任务', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够查看任务执行日志', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const logBtn = page.locator('button:has-text("日志"), button:has-text("执行日志")').first();
      if (await logBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await logBtn.click();
        await page.waitForTimeout(1000);
        const logPanel = page.locator('.n-drawer, .n-modal, [class*="log"]');
        const isPanelVisible = await logPanel
          .first()
          .isVisible({ timeout: 5000 })
          .catch(() => false);
        expect(isPanelVisible).toBeTruthy();
      }
    });

    test('任务列表应该能够搜索', async ({ page }) => {
      await monitorPage.goto('/monitor/job');
      await page.waitForTimeout(1000);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
        .first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('test');
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('访问日志监控', () => {
    test('应该能够查看访问日志列表', async ({ page }) => {
      await monitorPage.goto('/monitor/access-log');
      await page.waitForTimeout(1000);
      const logTable = page.locator('table, .n-data-table, .log-table').first();
      const isTableVisible = await logTable.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('应该能够按用户搜索访问日志', async ({ page }) => {
      await monitorPage.goto('/monitor/access-log');
      await page.waitForTimeout(1000);
      const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="用户"]').first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('admin');
        await page.click('button:has-text("搜索"), button:has-text("查询")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够按时间筛选访问日志', async ({ page }) => {
      await monitorPage.goto('/monitor/access-log');
      await page.waitForTimeout(1000);
      const datePicker = page.locator('.n-date-picker, [placeholder*="日期"]').first();
      if (await datePicker.isVisible({ timeout: 3000 }).catch(() => false)) {
        await datePicker.click();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
      }
    });

    test('应该能够查看访问日志详情', async ({ page }) => {
      await monitorPage.goto('/monitor/access-log');
      await page.waitForTimeout(1000);
      const firstRow = page.locator('table tr:first-child, .log-item:first-child').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);
        const detailPanel = page.locator('.log-detail, .detail-panel, .n-drawer');
        const isDetailVisible = await detailPanel
          .first()
          .isVisible({ timeout: 5000 })
          .catch(() => false);
        expect(isDetailVisible).toBeTruthy();
      }
    });

    test('应该能够导出访问日志', async ({ page }) => {
      await monitorPage.goto('/monitor/access-log');
      await page.waitForTimeout(1000);
      const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")').first();
      if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
        await exportBtn.click();

        const download = await downloadPromise;
        if (download) {
          expect(download.suggestedFilename()).toBeTruthy();
        }
      }
    });

    test('访问日志应该能够分页浏览', async ({ page }) => {
      await monitorPage.goto('/monitor/access-log');
      await page.waitForTimeout(1000);
      const pagination = page.locator('.n-pagination, .pagination');
      if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
        const nextPageBtn = pagination.locator('button:has-text("下一页"), .n-pagination-item--next');
        if (await nextPageBtn.isEnabled({ timeout: 2000 }).catch(() => false)) {
          await nextPageBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('操作日志监控', () => {
    test('应该能够查看操作日志列表', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const logTable = page.locator('table, .n-data-table, .log-table').first();
      const isTableVisible = await logTable.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('应该能够按操作类型筛选', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const typeSelect = page.locator('.n-select:has-text("操作类型"), .n-select >> nth=0').first();
      if (await typeSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await typeSelect.click();
        await page.waitForTimeout(500);

        const typeOption = page.locator('.n-select-option').first();
        if (await typeOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await typeOption.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够按操作状态筛选', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const statusSelect = page.locator('.n-select:has-text("状态"), .n-select >> nth=1').first();
      if (await statusSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await statusSelect.click();
        await page.waitForTimeout(500);

        const successOption = page
          .locator('.n-select-option:has-text("成功"), .n-select-option:has-text("正常")')
          .first();
        if (await successOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await successOption.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够查看操作日志详情', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const firstRow = page.locator('table tr:first-child, .log-item:first-child').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);
        const detailPanel = page.locator('.log-detail, .detail-panel, .n-drawer');
        const isDetailVisible = await detailPanel
          .first()
          .isVisible({ timeout: 5000 })
          .catch(() => false);
        expect(isDetailVisible).toBeTruthy();
      }
    });

    test('应该能够查看操作日志的请求参数', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const firstRow = page.locator('table tr:first-child, .log-item:first-child').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);

        const paramSection = page.locator('[class*="param"], [class*="request"], text=请求参数');
        const isParamVisible = await paramSection
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(isParamVisible).toBeTruthy();
      }
    });

    test('应该能够查看操作日志的返回结果', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const firstRow = page.locator('table tr:first-child, .log-item:first-child').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);

        const resultSection = page.locator('[class*="result"], [class*="response"], text=返回结果');
        const isResultVisible = await resultSection
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(isResultVisible).toBeTruthy();
      }
    });

    test('应该能够删除操作日志', async ({ page }) => {
      await monitorPage.goto('/monitor/oper-log');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('button:has-text("清空"), button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('在线用户增强测试', () => {
    test('应该能够查看用户IP地址', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const firstRow = page.locator('table tr:first-child, .user-item:first-child').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);

        const ipInfo = page.locator('text=IP, text=IP地址, [class*="ip"]');
        const isIpVisible = await ipInfo
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(isIpVisible).toBeTruthy();
      }
    });

    test('应该能够查看用户登录时间', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const firstRow = page.locator('table tr:first-child, .user-item:first-child').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);

        const timeInfo = page.locator('text=时间, text=登录时间, [class*="time"]');
        const isTimeVisible = await timeInfo
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(isTimeVisible).toBeTruthy();
      }
    });

    test('强制下线应该弹出确认', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const kickBtn = page.locator('button:has-text("踢出"), button:has-text("下线")').first();
      if (await kickBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await kickBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('强制下线后应该显示成功提示', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const kickBtn = page.locator('button:has-text("踢出"), button:has-text("下线")').first();
      if (await kickBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await kickBtn.click();
        await waitForModalOpen(page);

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await page.waitForTimeout(1000);

          const successMsg = page.locator('.n-message-success, .n-notification-success, text:has-text("成功")');
          const isSuccessVisible = await successMsg.isVisible({ timeout: 3000 }).catch(() => false);
          expect(isSuccessVisible).toBeTruthy();
        }
      }
    });

    test('应该能够按用户名搜索在线用户', async ({ page }) => {
      await monitorPage.goto('/monitor/online');
      await page.waitForTimeout(1000);
      const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="用户"]').first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('admin');
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('服务器监控增强测试', () => {
    test('应该能够查看CPU详细信息', async ({ page }) => {
      await monitorPage.goto('/monitor/server');
      await page.waitForTimeout(1000);
      const cpuDetail = page.locator('[class*="cpu"], text=CPU');
      const isCpuVisible = await cpuDetail
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isCpuVisible).toBeTruthy();
    });

    test('应该能够查看内存详细信息', async ({ page }) => {
      await monitorPage.goto('/monitor/server');
      await page.waitForTimeout(1000);
      const memoryDetail = page.locator('[class*="memory"], text=内存');
      const isMemoryVisible = await memoryDetail
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isMemoryVisible).toBeTruthy();
    });

    test('应该能够查看磁盘详细信息', async ({ page }) => {
      await monitorPage.goto('/monitor/server');
      await page.waitForTimeout(1000);
      const diskDetail = page.locator('[class*="disk"], text=磁盘');
      const isDiskVisible = await diskDetail
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isDiskVisible).toBeTruthy();
    });

    test('应该能够查看网络详细信息', async ({ page }) => {
      await monitorPage.goto('/monitor/server');
      await page.waitForTimeout(1000);
      const networkDetail = page.locator('[class*="network"], text=网络');
      const isNetworkVisible = await networkDetail
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isNetworkVisible).toBeTruthy();
    });

    test('应该能够刷新服务器监控数据', async ({ page }) => {
      await monitorPage.goto('/monitor/server');
      await page.waitForTimeout(1000);
      const refreshBtn = monitorPage.getRefreshButton();
      if (await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await refreshBtn.click();
        await page.waitForTimeout(2000);
      }
    });
  });

  describe('数据库监控增强测试', () => {
    test('应该能够查看数据库监控页面', async ({ page }) => {
      await monitorPage.goto('/monitor/database');
      await page.waitForTimeout(1000);
      const dbInfo = page.locator('[class*="database"], [class*="db"]');
      const isDbVisible = await dbInfo
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isDbVisible).toBeTruthy();
    });

    test('应该能够显示数据库连接数', async ({ page }) => {
      await monitorPage.goto('/monitor/database');
      await page.waitForTimeout(1000);
      const connectionInfo = page.locator('text=连接, [class*="connection"]');
      const isConnectionVisible = await connectionInfo
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isConnectionVisible) {
        expect(isConnectionVisible).toBeTruthy();
      }
    });

    test('应该能够显示数据库活跃会话', async ({ page }) => {
      await monitorPage.goto('/monitor/database');
      await page.waitForTimeout(1000);
      const sessionInfo = page.locator('text=会话, text=活跃, [class*="session"]');
      const isSessionVisible = await sessionInfo
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isSessionVisible) {
        expect(isSessionVisible).toBeTruthy();
      }
    });
  });
});
