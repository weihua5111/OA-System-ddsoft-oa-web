/**
 * E2E 测试工具函数
 * @description 提供公共的测试辅助函数和 fixtures
 */
import type { Page } from '@playwright/test';
import { test as base, expect } from '@playwright/test';

/** 扩展的 Page 类型 */
interface ExtendedPage extends Page {
  /**
   * 等待元素可见并返回
   */
  waitAndClick: (selector: string, options?: { timeout?: number }) => Promise<void>;
  /**
   * 等待元素加载并返回
   */
  waitAndFill: (selector: string, value: string, options?: { timeout?: number }) => Promise<void>;
  /**
   * 等待下拉选项并选择
   */
  selectDropdownOption: (trigger: string, optionText: string) => Promise<void>;
  /**
   * 等待对话框并确认
   */
  confirmDialog: () => Promise<void>;
  /**
   * 等待对话框并取消
   */
  cancelDialog: () => Promise<void>;
  /**
   * 等待 Toast 消息
   */
  waitForToast: (message?: string, type?: 'success' | 'error' | 'warning') => Promise<void>;
  /**
   * 等待表格加载完成
   */
  waitForTableLoaded: () => Promise<void>;
  /**
   * 等待图表渲染完成
   */
  waitForChartRendered: () => Promise<void>;
}

/** 自定义 fixture */
const testFixtures = base.extend<{ extendedPage: ExtendedPage }>({
  extendedPage: async ({ page }, use) => {
    const extendedPage = page as ExtendedPage;

    extendedPage.waitAndClick = async (selector: string, options = {}) => {
      const { timeout = 10000 } = options;
      await page.waitForSelector(selector, { state: 'visible', timeout });
      await page.click(selector);
    };

    extendedPage.waitAndFill = async (selector: string, value: string, options = {}) => {
      const { timeout = 10000 } = options;
      await page.waitForSelector(selector, { state: 'visible', timeout });
      await page.fill(selector, value);
    };

    extendedPage.selectDropdownOption = async (trigger: string, optionText: string) => {
      await page.click(trigger);
      await page.waitForSelector('.n-select-menu, .n-tree, [role="listbox"]', { timeout: 5000 });
      await page.click(`.n-select-option:has-text("${optionText}"), [role="option"]:has-text("${optionText}")`);
    };

    extendedPage.confirmDialog = async () => {
      await page
        .waitForSelector('.n-dialog, .n-modal, .n-popconfirm, [role="dialog"]', { timeout: 3000 })
        .catch(() => {});
      await page.click(
        '.n-dialog button:has-text("确定"), .n-modal button:has-text("确定"), .n-popconfirm button:has-text("确认"), button:has-text("确认")'
      );
      await page.waitForTimeout(500);
    };

    extendedPage.cancelDialog = async () => {
      await page
        .waitForSelector('.n-dialog, .n-modal, .n-popconfirm, [role="dialog"]', { timeout: 3000 })
        .catch(() => {});
      await page.click(
        '.n-dialog button:has-text("取消"), .n-modal button:has-text("取消"), .n-popconfirm button:has-text("取消"), button:has-text("取消")'
      );
      await page.waitForTimeout(500);
    };

    extendedPage.waitForToast = async (message?: string, type: 'success' | 'error' | 'warning' = 'success') => {
      const typeMap = {
        success: '成功',
        error: '失败',
        warning: '警告'
      };
      const searchText = message || typeMap[type];
      await page
        .waitForSelector(
          `.n-message:has-text("${searchText}"), .n-notification:has-text("${searchText}"), text:has-text("${searchText}")`,
          { timeout: 5000 }
        )
        .catch(() => {});
    };

    extendedPage.waitForTableLoaded = async () => {
      await page.waitForLoadState('networkidle');
      await page.waitForSelector('.n-data-table, table', { timeout: 15000 });
      await page.waitForSelector('.n-spin', { state: 'hidden', timeout: 15000 }).catch(() => {});
    };

    extendedPage.waitForChartRendered = async () => {
      await page.waitForSelector('canvas, .echarts, [class*="chart"]', { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(1000);
    };

    await use(extendedPage);
  }
});

export { testFixtures as test, expect };
export type { ExtendedPage };
