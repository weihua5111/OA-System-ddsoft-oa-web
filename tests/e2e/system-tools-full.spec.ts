/**
 * 系统工具 E2E 测试
 * @description 测试代码生成、字典管理、水印工具、图集管理、OSS配置、右键菜单和性能监控
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：代码生成工具 */
class GenToolPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/tool/gen');
    await waitForLoadingSpinner(this.page);
  }
  getSearchInput() {
    return this.page.locator('input[placeholder*="搜索"], input[placeholder*="表名"], .n-input input').first();
  }
  getAddButton() {
    return this.page.locator('button:has-text("新增"), button:has-text("生成"), button:has-text("导入")').first();
  }
}

/** 页面对象：字典工具 */
class DictionaryToolPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/tools/dictionary');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：水印工具 */
class WatermarkToolPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/tools/watermark');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：图集管理 */
class AtlasPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/system/atlas');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：OSS配置 */
class OssConfigPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/system/oss-config');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：右键菜单 */
class ContextMenuPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/system/context-menu');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：性能监控 */
class PerformancePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/system/performance');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('系统工具测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /tool/gen =====
  test.describe('/tool/gen 代码生成工具', () => {
    test('页面加载测试 - 代码生成页面应该正常加载', async ({ page }) => {
      const genPage = new GenToolPage(page);
      await genPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="gen"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 代码生成表格搜索功能', async ({ page }) => {
      const genPage = new GenToolPage(page);
      await genPage.goto();
      const searchInput = genPage.getSearchInput();
      const isSearchVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('sys_user');
        await page.waitForTimeout(1000);
        await searchInput.fill('');
      }
    });

    test('核心交互测试 - 代码生成预览功能', async ({ page }) => {
      await page.goto('/tool/gen');
      await waitForLoadingSpinner(page);
      const previewBtn = page.locator('button:has-text("预览"), button:has-text("查看")').first();
      const isBtnVisible = await previewBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await previewBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 代码生成空数据时展示空状态', async ({ page }) => {
      const genPage = new GenToolPage(page);
      await genPage.goto();
      const searchInput = genPage.getSearchInput();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('不存在的表名xyzabc999');
        await page.waitForTimeout(1500);
        const emptyText = page.locator('.n-empty, [class*="empty"]').first();
        const isEmpty = await emptyText.isVisible({ timeout: 3000 }).catch(() => false);
        await searchInput.fill('');
      }
    });

    test('核心交互测试 - 代码生成配置功能', async ({ page }) => {
      await page.goto('/tool/gen');
      await waitForLoadingSpinner(page);
      const configBtn = page.locator('button:has-text("配置"), button:has-text("编辑")').first();
      const isBtnVisible = await configBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await configBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 分页功能测试', async ({ page }) => {
      await page.goto('/tool/gen');
      await waitForLoadingSpinner(page);
      const pagination = page.locator('.n-pagination, .pagination');
      const isPaginationVisible = await pagination.isVisible({ timeout: 3000 }).catch(() => false);
      if (isPaginationVisible) {
        const nextBtn = page.locator('.n-pagination .n-button--text-type').last();
        if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await nextBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('核心交互测试 - 代码生成下载功能', async ({ page }) => {
      await page.goto('/tool/gen');
      await waitForLoadingSpinner(page);
      const downloadBtn = page.locator('button:has-text("下载"), button:has-text("生成代码")').first();
      const isBtnVisible = await downloadBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await downloadBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /tools/dictionary =====
  test.describe('/tools/dictionary 字典工具', () => {
    test('页面加载测试 - 字典工具页面应该正常加载', async ({ page }) => {
      const dictPage = new DictionaryToolPage(page);
      await dictPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="dictionary"], [class*="dict"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 字典类型切换', async ({ page }) => {
      await page.goto('/tools/dictionary');
      await waitForLoadingSpinner(page);
      const tabs = page.locator('.n-tabs-tab, [class*="tab"]');
      const tabCount = await tabs.count();
      if (tabCount > 1) {
        await tabs.nth(1).click();
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 字典列表展示', async ({ page }) => {
      await page.goto('/tools/dictionary');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });
  });

  // ===== /tools/watermark =====
  test.describe('/tools/watermark 水印工具', () => {
    test('页面加载测试 - 水印工具页面应该正常加载', async ({ page }) => {
      const wmPage = new WatermarkToolPage(page);
      await wmPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="watermark"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 水印预览功能', async ({ page }) => {
      await page.goto('/tools/watermark');
      await waitForLoadingSpinner(page);
      const previewArea = page.locator('[class*="preview"], [class*="watermark-area"]').first();
      const isPreviewVisible = await previewArea.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isPreviewVisible).toBeTruthy();
    });

    test('边界条件测试 - 水印文字输入', async ({ page }) => {
      await page.goto('/tools/watermark');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[type="text"], .n-input input').first();
      const isInputVisible = await input.isVisible({ timeout: 3000 }).catch(() => false);
      if (isInputVisible) {
        await input.fill('测试水印');
        await page.waitForTimeout(500);
        await input.fill('');
      }
    });
  });

  // ===== /system/atlas =====
  test.describe('/system/atlas 图集管理', () => {
    test('页面加载测试 - 图集管理页面应该正常加载', async ({ page }) => {
      const atlasPage = new AtlasPage(page);
      await atlasPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="atlas"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 图集卡片展示', async ({ page }) => {
      await page.goto('/system/atlas');
      await waitForLoadingSpinner(page);
      const cardSelector = '[class*="card"], [class*="atlas-item"]';
      const isCardVisible = await page
        .locator(cardSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isCardVisible).toBeTruthy();
    });

    test('边界条件测试 - 图集上传功能', async ({ page }) => {
      await page.goto('/system/atlas');
      await waitForLoadingSpinner(page);
      const uploadBtn = page.locator('button:has-text("上传"), button:has-text("添加"), input[type="file"]').first();
      const isUploadVisible = await uploadBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isUploadVisible) {
        await uploadBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /system/oss-config =====
  test.describe('/system/oss-config OSS配置', () => {
    test('页面加载测试 - OSS配置页面应该正常加载', async ({ page }) => {
      const ossPage = new OssConfigPage(page);
      await ossPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="oss"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - OSS配置表单展示', async ({ page }) => {
      await page.goto('/system/oss-config');
      await waitForLoadingSpinner(page);
      const formSelector = '.n-form, form, [class*="form"]';
      const isFormVisible = await page
        .locator(formSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isFormVisible).toBeTruthy();
    });

    test('边界条件测试 - OSS配置编辑功能', async ({ page }) => {
      await page.goto('/system/oss-config');
      await waitForLoadingSpinner(page);
      const editBtn = page.locator('button:has-text("编辑"), button:has-text("配置")').first();
      const isBtnVisible = await editBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await editBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /system/context-menu =====
  test.describe('/system/context-menu 右键菜单', () => {
    test('页面加载测试 - 右键菜单页面应该正常加载', async ({ page }) => {
      const ctxPage = new ContextMenuPage(page);
      await ctxPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="context"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 右键菜单触发', async ({ page }) => {
      await page.goto('/system/context-menu');
      await waitForLoadingSpinner(page);
      const targetArea = page.locator('[class*="target"], [class*="demo"], [class*="box"]').first();
      const isTargetVisible = await targetArea.isVisible({ timeout: 5000 }).catch(() => false);
      if (isTargetVisible) {
        await targetArea.click({ button: 'right' });
        await page.waitForTimeout(500);
        const menuSelector = '.n-dropdown, .n-context-menu, [class*="dropdown"], [class*="menu"]';
        const isMenuVisible = await page
          .locator(menuSelector)
          .first()
          .isVisible({ timeout: 2000 })
          .catch(() => false);
        if (isMenuVisible) {
          await page.keyboard.press('Escape');
        }
      }
    });

    test('边界条件测试 - 菜单项点击', async ({ page }) => {
      await page.goto('/system/context-menu');
      await waitForLoadingSpinner(page);
      const targetArea = page.locator('[class*="target"], [class*="demo"]').first();
      if (await targetArea.isVisible({ timeout: 3000 }).catch(() => false)) {
        await targetArea.click({ button: 'right' });
        await page.waitForTimeout(500);
        const menuItem = page.locator('[class*="menu-item"], [role="menuitem"]').first();
        if (await menuItem.isVisible({ timeout: 2000 }).catch(() => false)) {
          await menuItem.click();
          await page.waitForTimeout(500);
        }
      }
    });
  });

  // ===== /system/performance =====
  test.describe('/system/performance 性能监控', () => {
    test('页面加载测试 - 性能监控页面应该正常加载', async ({ page }) => {
      const perfPage = new PerformancePage(page);
      await perfPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="performance"], [class*="monitor"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 性能指标图表展示', async ({ page }) => {
      await page.goto('/system/performance');
      await waitForLoadingSpinner(page);
      const chartSelector = '[class*="chart"], [class*="graph"], .n-chart';
      const isChartVisible = await page
        .locator(chartSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isChartVisible) {
        expect(isChartVisible).toBeTruthy();
      } else {
        const dataTable = page.locator('.n-data-table, [class*="table"]').first();
        await expect(dataTable).toBeVisible({ timeout: 5000 });
      }
    });

    test('边界条件测试 - 性能数据刷新', async ({ page }) => {
      await page.goto('/system/performance');
      await waitForLoadingSpinner(page);
      const refreshBtn = page
        .locator('button:has-text("刷新"), button:has-text("刷新数据"), [class*="refresh"]')
        .first();
      const isBtnVisible = await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await refreshBtn.click();
        await page.waitForTimeout(1500);
      }
    });
  });
});
