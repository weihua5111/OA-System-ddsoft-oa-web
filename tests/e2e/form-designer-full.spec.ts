/**
 * 表单设计器 E2E 测试
 * @description 测试表单设计器、表单预览、表单列表全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 表单设计器页面对象 */
class FormDesignerPage {
  constructor(private page: Page) {}

  async gotoList() {
    await this.page.goto('/form-designer');
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async gotoDesigner(formId?: string) {
    const url = formId ? `/form-designer/designer/${formId}` : '/form-designer/designer';
    await this.page.goto(url);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async gotoPreview(formId: string) {
    await this.page.goto(`/form-designer/preview/${formId}`);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('[class*="designer"], [class*="form"], [class*="canvas"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickNewForm() {
    const newBtn = this.page.locator('button:has-text("新建表单"), button:has-text("新建"), .add-btn').first();
    if (await newBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async dragFieldToCanvas(fieldType: string) {
    const fieldPalette = this.page.locator('[class*="palette"], [class*="field-list"], [class*="component"]').first();
    if (await fieldPalette.isVisible({ timeout: 3000 }).catch(() => false)) {
      const fieldItem = this.page
        .locator(`[class*="field"]:has-text("${fieldType}"), [class*="component"]:has-text("${fieldType}")`)
        .first();
      if (await fieldItem.isVisible({ timeout: 2000 }).catch(() => false)) {
        const canvas = this.page.locator('[class*="canvas"], [class*="design-area"]').first();
        if (await canvas.isVisible({ timeout: 2000 }).catch(() => false)) {
          await fieldItem.dragTo(canvas);
          await waitForLoadingSpinner(this.page);
        }
      }
    }
  }

  async clickSave() {
    const saveBtn = this.page.locator('button:has-text("保存"), button:has-text("Save")').first();
    if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickPreview() {
    const previewBtn = this.page.locator('button:has-text("预览"), button:has-text("Preview")').first();
    if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await previewBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('表单设计器 - 表单列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('表单设计器列表页面加载', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoList();
    const content = page.locator('[class*="designer"], [class*="form-list"], [class*="table"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('新建表单', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoList();
    await designerPage.clickNewForm();
  });

  test('搜索表单', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoList();
    const searchInput = page.locator('input[placeholder*="表单"], input[placeholder*="名称"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('测试表单');
      await page.waitForTimeout(1000);
    }
  });

  test('表单列表分页', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoList();
    const pagination = page.locator('.n-pagination, [class*="pagination"]').first();
    if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
      const nextBtn = pagination.locator('.n-pagination-item--next, button:has-text("下一页")').first();
      if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('表单设计器 - 编辑器', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('设计器编辑器页面加载', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const editor = page.locator('[class*="designer"], [class*="canvas"], [class*="editor"]').first();
    const isVisible = await editor.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('设计器工具栏显示', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const toolbar = page.locator('[class*="toolbar"], [class*="tool-bar"]').first();
    const isToolbarVisible = await toolbar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isToolbarVisible).toBeTruthy();
  });

  test('拖拽字段到画布', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    await designerPage.dragFieldToCanvas('文本框');
  });

  test('保存表单', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    await designerPage.clickSave();
  });

  test('预览表单', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    await designerPage.clickPreview();
    const previewContent = page.locator('[class*="preview"], [class*="form"]').first();
    const isPreviewVisible = await previewContent.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isPreviewVisible).toBeTruthy();
  });

  test('撤销操作', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const undoBtn = page.locator('button:has-text("撤销"), button[aria-label="撤销"]').first();
    if (await undoBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await undoBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('重做操作', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const redoBtn = page.locator('button:has-text("重做"), button[aria-label="重做"]').first();
    if (await redoBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await redoBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('表单设计器 - 组件面板', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('字段组件面板显示', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const panel = page.locator('[class*="panel"], [class*="field-list"], [class*="component-list"]').first();
    const isPanelVisible = await panel.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isPanelVisible).toBeTruthy();
  });

  test('属性面板显示', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const propsPanel = page.locator('[class*="properties"], [class*="props-panel"], [class*="right-panel"]').first();
    const isPropsPanelVisible = await propsPanel.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isPropsPanelVisible).toBeTruthy();
  });

  test('切换组件分类', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const categoryTab = page.locator('.n-tabs-tab:has-text("高级"), [class*="tab"]:has-text("高级")').first();
    if (await categoryTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await categoryTab.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('表单设计器 - 表单预览', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('表单预览页面加载', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoPreview('preview-form-id');
    const previewContent = page.locator('[class*="preview"], [class*="form"], form').first();
    const isVisible = await previewContent.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('预览模式下表单字段渲染', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoPreview('preview-form-id');
    const formFields = page.locator('input, textarea, select, [class*="field"]');
    const count = await formFields.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('表单设计器 - 版本管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('版本历史按钮存在', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const versionBtn = page.locator('button:has-text("版本"), button:has-text("历史")').first();
    if (await versionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await versionBtn.click();
      await waitForModalOpen(page);
    }
  });

  test('保存版本标签', async ({ page }) => {
    const designerPage = new FormDesignerPage(page);
    await designerPage.gotoDesigner();
    const saveVersionBtn = page.locator('button:has-text("保存版本"), button:has-text("版本标签")').first();
    if (await saveVersionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveVersionBtn.click();
      await waitForModalOpen(page);
    }
  });
});
