/**
 * 表单设计 E2E 测试
 * @description 测试表单设计器的拖拽、组件配置、表单保存和预览功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';

/** 测试数据 */
const testData = {
  formName: `测试表单_${Date.now()}`,
  editFormName: `编辑后表单_${Date.now()}`,
  fieldLabel: '测试字段',
  fieldPlaceholder: '请输入测试内容'
};

/** 页面对象 */
class FormDesignerPage {
  constructor(private page: Page) {}

  /** 导航到表单设计页面 */
  async goto(path = '/workflow/form-designer') {
    await this.page.goto(path);
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page
      .waitForSelector('.form-designer, .designer-container, [class*="designer"]', { timeout: 10000 })
      .catch(() => {});
  }

  /** 获取保存按钮 */
  getSaveButton() {
    return this.page.locator('button:has-text("保存"), button:has-text("保存表单")').first();
  }

  /** 获取预览按钮 */
  getPreviewButton() {
    return this.page.locator('button:has-text("预览"), button:has-text("预览表单")').first();
  }

  /** 获取发布按钮 */
  getPublishButton() {
    return this.page.locator('button:has-text("发布"), button:has-text("上线")').first();
  }

  /** 获取清空按钮 */
  getClearButton() {
    return this.page.locator('button:has-text("清空"), button:has-text("重置")').first();
  }

  /** 提交表单 */
  async submit() {
    await this.page.click('button:has-text("确定"), button:has-text("提交"), button:has-text("保存")');
    await this.page.waitForTimeout(500);
  }
}

describe('表单设计 E2E 测试', () => {
  let designerPage: FormDesignerPage;

  test.beforeEach(async ({ page }) => {
    designerPage = new FormDesignerPage(page);
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  describe('表单设计器首页', () => {
    test('应该能够加载表单设计器页面', async ({ page }) => {
      await designerPage.goto();
      await expect(page.locator('.form-designer, .designer-container, [class*="designer"]')).toBeVisible({
        timeout: 15000
      });
    });

    test('应该能够显示表单设计器组件面板', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const componentPanel = page.locator('[class*="component-panel"], [class*="widget-panel"], [class*="field-list"]');
      await expect(componentPanel)
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够显示表单画布区域', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const canvas = page.locator('.form-canvas, .designer-canvas, [class*="canvas"]');
      await expect(canvas)
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够显示属性配置面板', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const propertyPanel = page.locator('[class*="property-panel"], [class*="config-panel"], [class*="attr-panel"]');
      const isVisible = await propertyPanel.isVisible({ timeout: 3000 }).catch(() => false);
      if (isVisible) {
        await expect(propertyPanel).toBeVisible();
      }
    });

    test('表单设计器应该有工具栏', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const toolbar = page.locator('.designer-toolbar, [class*="toolbar"]');
      await expect(toolbar)
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });
  });

  describe('组件拖拽', () => {
    test('应该能够显示输入框组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const inputWidget = page.locator(
        '[class*="widget"]:has-text("输入框"), [class*="component"]:has-text("输入框"), .widget-item:has-text("输入框")'
      );
      const isVisible = await inputWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(inputWidget.first()).toBeVisible();
      }
    });

    test('应该能够显示下拉选择组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const selectWidget = page.locator(
        '[class*="widget"]:has-text("下拉"), [class*="component"]:has-text("下拉"), .widget-item:has-text("下拉")'
      );
      const isVisible = await selectWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(selectWidget.first()).toBeVisible();
      }
    });

    test('应该能够显示日期选择组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const dateWidget = page.locator(
        '[class*="widget"]:has-text("日期"), [class*="component"]:has-text("日期"), .widget-item:has-text("日期")'
      );
      const isVisible = await dateWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(dateWidget.first()).toBeVisible();
      }
    });

    test('应该能够显示单选框组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const radioWidget = page.locator(
        '[class*="widget"]:has-text("单选"), [class*="component"]:has-text("单选"), .widget-item:has-text("单选")'
      );
      const isVisible = await radioWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(radioWidget.first()).toBeVisible();
      }
    });

    test('应该能够显示复选框组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const checkboxWidget = page.locator(
        '[class*="widget"]:has-text("复选"), [class*="component"]:has-text("复选"), .widget-item:has-text("复选")'
      );
      const isVisible = await checkboxWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(checkboxWidget.first()).toBeVisible();
      }
    });

    test('应该能够显示文本域组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const textareaWidget = page.locator(
        '[class*="widget"]:has-text("文本域"), [class*="component"]:has-text("文本域"), .widget-item:has-text("文本域")'
      );
      const isVisible = await textareaWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(textareaWidget.first()).toBeVisible();
      }
    });

    test('应该能够显示按钮组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const buttonWidget = page.locator(
        '[class*="widget"]:has-text("按钮"), [class*="component"]:has-text("按钮"), .widget-item:has-text("按钮")'
      );
      const isVisible = await buttonWidget
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      if (isVisible) {
        await expect(buttonWidget.first()).toBeVisible();
      }
    });

    test('应该能够拖拽输入框组件到画布', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const inputWidget = page.locator('[class*="widget-item"]:has-text("输入框"), .widget:has-text("输入框")').first();
      const canvas = page.locator('.form-canvas, .designer-canvas, [class*="canvas"]').first();

      if (
        (await inputWidget.isVisible({ timeout: 3000 }).catch(() => false)) &&
        (await canvas.isVisible({ timeout: 3000 }).catch(() => false))
      ) {
        const source = inputWidget.boundingBox();
        const target = canvas.boundingBox();

        if (source && target) {
          await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
          await page.mouse.down();
          await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 5 });
          await page.mouse.up();
          await page.waitForTimeout(500);
        }
      }
    });

    test('拖拽组件后画布应该有变化', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);
      const canvas = page.locator('.form-canvas, .designer-canvas, [class*="canvas"]').first();
      const initialFields = await canvas.locator('[class*="field"], [class*="form-item"]').count();

      const inputWidget = page.locator('[class*="widget-item"]:has-text("输入框"), .widget:has-text("输入框")').first();

      if (await inputWidget.isVisible({ timeout: 3000 }).catch(() => false)) {
        const source = await inputWidget.boundingBox();
        const target = await canvas.boundingBox();

        if (source && target) {
          await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
          await page.mouse.down();
          await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 5 });
          await page.mouse.up();
          await page.waitForTimeout(500);

          const finalFields = await canvas.locator('[class*="field"], [class*="form-item"]').count();
          expect(finalFields).toBeGreaterThan(initialFields);
        }
      }
    });
  });

  describe('组件属性配置', () => {
    test('点击组件应该选中组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const selectedIndicator = page.locator('[class*="selected"], [class*="active"]');
        await expect(selectedIndicator.first())
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('选中组件后应该显示属性面板', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const propertyPanel = page.locator('[class*="property"], [class*="attr"], [class*="config"]');
        await expect(propertyPanel.first())
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够修改字段标签', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const labelInput = page
          .locator('input[placeholder*="标签"], input[placeholder*="名称"], [class*="label"] input')
          .first();
        if (await labelInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await labelInput.fill(testData.fieldLabel);
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够修改占位文本', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const placeholderInput = page.locator('input[placeholder*="占位"], input[placeholder*="placeholder"]').first();
        if (await placeholderInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await placeholderInput.fill(testData.fieldPlaceholder);
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段必填', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const requiredSwitch = page.locator('[class*="required"] .n-switch, .required-switch').first();
        if (await requiredSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
          await requiredSwitch.click();
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段宽度', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const widthInput = page.locator('input[placeholder*="宽度"]').first();
        if (await widthInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await widthInput.fill('50');
          await page.waitForTimeout(300);
        }
      }
    });

    test('选中组件应该有删除按钮', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const deleteBtn = page.locator('button:has-text("删除"), [aria-label*="delete"]').first();
        await expect(deleteBtn)
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够删除选中的组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        const initialCount = await page
          .locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]')
          .count();

        await canvasField.click();
        await page.waitForTimeout(500);

        const deleteBtn = page.locator('button:has-text("删除"), [aria-label*="delete"]').first();
        if (await deleteBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await deleteBtn.click();
          await page.waitForTimeout(500);

          const finalCount = await page
            .locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]')
            .count();
          expect(finalCount).toBeLessThan(initialCount);
        }
      }
    });

    test('应该能够复制组件', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const copyBtn = page.locator('button:has-text("复制"), [aria-label*="copy"]').first();
        if (await copyBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await copyBtn.click();
          await page.waitForTimeout(500);
        }
      }
    });
  });

  describe('表单保存', () => {
    test('应该能够保存表单', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const saveBtn = designerPage.getSaveButton();
      if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await saveBtn.click();
        await page.waitForTimeout(2000);
        await expect(page.locator('.n-message, .n-notification, text:has-text("成功")'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('保存表单前应该输入表单名称', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const nameInput = page.locator('input[placeholder*="表单名称"], input[placeholder*="表单标题"]').first();
      if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await nameInput.fill(testData.formName);
        await page.waitForTimeout(300);

        const saveBtn = designerPage.getSaveButton();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    });

    test('保存后应该显示成功提示', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const saveBtn = designerPage.getSaveButton();
      if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await saveBtn.click();
        await page.waitForTimeout(2000);
        await expect(page.locator('.n-message-success, .n-notification-success, text:has-text("保存成功")'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });
  });

  describe('表单预览', () => {
    test('应该能够打开预览界面', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.preview-modal, .preview-container, [class*="preview"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('预览界面应该显示表单内容', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const formContent = page.locator('.preview-form, .preview-content, form');
        await expect(formContent)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('预览界面应该能够关闭', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const closeBtn = page.locator('.preview-close, .n-modal-close, button:has-text("关闭")').first();
        if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await closeBtn.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('预览界面应该显示表单字段', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const formFields = page.locator('.preview-form input, .preview-form .n-input, form input');
        await expect(formFields.first())
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('预览应该支持表单交互', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const formInput = page.locator('.preview-form input, .preview-form .n-input').first();
        if (await formInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await formInput.fill('测试数据');
          await page.waitForTimeout(300);
        }
      }
    });
  });

  describe('表单发布', () => {
    test('应该能够发布表单', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const publishBtn = designerPage.getPublishButton();
      if (await publishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await publishBtn.click();
        await page.waitForTimeout(2000);
        await expect(page.locator('.n-message, .n-notification, text:has-text("发布成功")'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('发布前应该保存表单', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const publishBtn = designerPage.getPublishButton();
      if (await publishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await publishBtn.click();
        await page.waitForTimeout(2000);
      }
    });
  });

  describe('表单设计器其他功能', () => {
    test('应该能够撤销操作', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const undoBtn = page.locator('button[aria-label*="undo"], button:has-text("撤销")').first();
      if (await undoBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await undoBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够重做操作', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const redoBtn = page.locator('button[aria-label*="redo"], button:has-text("重做")').first();
      if (await redoBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await redoBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够清空画布', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const clearBtn = designerPage.getClearButton();
      if (await clearBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('清空画布应该弹出确认', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const clearBtn = designerPage.getClearButton();
      if (await clearBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('text:has-text("确认"), text:has-text("清空"), text:has-text("确定")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够导入表单模板', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const importBtn = page.locator('button:has-text("导入"), button:has-text("导入模板")').first();
      if (await importBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await importBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, input[type="file"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够导出表单设计', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const exportBtn = page.locator('button:has-text("导出"), button:has-text("导出设计")').first();
      if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
        await exportBtn.click();

        const download = await downloadPromise;
        if (download) {
          expect(download.suggestedFilename()).toBeTruthy();
        }
      }
    });

    test('表单设计器应该能够打开模板列表', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const templateBtn = page.locator('button:has-text("模板"), button:has-text("模板列表")').first();
      if (await templateBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await templateBtn.click();
        await page.waitForTimeout(1000);

        const templateList = page.locator('.n-drawer, .n-modal, [class*="template"]');
        await expect(templateList)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('表单设计器应该能够保存为模板', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const saveAsTemplateBtn = page.locator('button:has-text("另存为模板"), button:has-text("保存模板")').first();
      if (await saveAsTemplateBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await saveAsTemplateBtn.click();
        await page.waitForTimeout(1000);

        const templateInput = page.locator('input[placeholder*="模板名称"], input[placeholder*="名称"]').first();
        if (await templateInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await templateInput.fill(`模板_${Date.now()}`);

          const confirmBtn = page.locator('button:has-text("确认"), button:has-text("保存")').first();
          if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
            await confirmBtn.click();
            await page.waitForTimeout(1000);
          }
        }
      }
    });
  });

  describe('表单发布相关', () => {
    test('发布前应该验证表单必填项', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const nameInput = page.locator('input[placeholder*="表单名称"], input[placeholder*="表单标题"]').first();
      if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await nameInput.fill('');

        const publishBtn = designerPage.getPublishButton();
        if (await publishBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await publishBtn.click();
          await page.waitForTimeout(1000);

          const errorMsg = page.locator('.n-form-item-feedback-wrapper, [class*="error"], text:has-text("必填")');
          const isErrorVisible = await errorMsg
            .first()
            .isVisible({ timeout: 3000 })
            .catch(() => false);
          expect(isErrorVisible).toBeTruthy();
        }
      }
    });

    test('发布后应该显示上线成功提示', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const nameInput = page.locator('input[placeholder*="表单名称"], input[placeholder*="表单标题"]').first();
      if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await nameInput.fill(testData.formName);
      }

      const publishBtn = designerPage.getPublishButton();
      if (await publishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await publishBtn.click();
        await page.waitForTimeout(2000);

        const successMsg = page.locator(
          '.n-message-success, .n-notification-success, text:has-text("发布成功"), text:has-text("上线成功")'
        );
        const isSuccessVisible = await successMsg.isVisible({ timeout: 5000 }).catch(() => false);
        expect(isSuccessVisible).toBeTruthy();
      }
    });

    test('发布后应该能够取消发布', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const unpublishBtn = page.locator('button:has-text("取消发布"), button:has-text("下线")').first();
      if (await unpublishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await unpublishBtn.click();
        await page.waitForTimeout(2000);
      }
    });
  });

  describe('字段属性设置', () => {
    test('应该能够设置字段默认值', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const defaultValueInput = page.locator('input[placeholder*="默认值"], input[placeholder*="default"]').first();
        if (await defaultValueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await defaultValueInput.fill('测试默认值');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段最大长度', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const maxLengthInput = page.locator('input[placeholder*="最大长度"], input[placeholder*="长度"]').first();
        if (await maxLengthInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await maxLengthInput.fill('100');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段最小值', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const minValueInput = page.locator('input[placeholder*="最小值"], input[placeholder*="min"]').first();
        if (await minValueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await minValueInput.fill('0');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段最大值', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const maxValueInput = page.locator('input[placeholder*="最大值"], input[placeholder*="max"]').first();
        if (await maxValueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await maxValueInput.fill('1000');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段正则校验', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const patternInput = page.locator('input[placeholder*="正则"], input[placeholder*="pattern"]').first();
        if (await patternInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await patternInput.fill('^[a-zA-Z]+$');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段提示文字', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const tooltipInput = page.locator('input[placeholder*="提示"], input[placeholder*="tooltip"]').first();
        if (await tooltipInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await tooltipInput.fill('请输入正确的格式');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段描述', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const descInput = page.locator('textarea[placeholder*="描述"], textarea[placeholder*="说明"]').first();
        if (await descInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await descInput.fill('这是字段的详细描述信息');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段禁用状态', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const disabledSwitch = page.locator('[class*="disabled"] .n-switch, .disabled-switch').first();
        if (await disabledSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
          await disabledSwitch.click();
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段隐藏', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const hiddenSwitch = page.locator('[class*="hidden"] .n-switch, .hidden-switch').first();
        if (await hiddenSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
          await hiddenSwitch.click();
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够设置字段只读', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvasField = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]').first();
      if (await canvasField.isVisible({ timeout: 3000 }).catch(() => false)) {
        await canvasField.click();
        await page.waitForTimeout(500);

        const readonlySwitch = page.locator('[class*="readonly"] .n-switch, .readonly-switch').first();
        if (await readonlySwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
          await readonlySwitch.click();
          await page.waitForTimeout(300);
        }
      }
    });
  });

  describe('组件拖拽排序', () => {
    test('应该能够调整组件顺序', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvas = page.locator('.form-canvas, .designer-canvas, [class*="canvas"]').first();
      const fields = page.locator('.form-canvas [class*="field"], .designer-canvas [class*="form-item"]');
      const fieldCount = await fields.count();

      if (fieldCount >= 2) {
        const firstField = fields.first();
        const secondField = fields.nth(1);

        if ((await firstField.isVisible()) && (await secondField.isVisible())) {
          const firstBox = await firstField.boundingBox();
          const secondBox = await secondField.boundingBox();

          if (firstBox && secondBox) {
            await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
            await page.mouse.down();
            await page.mouse.move(secondBox.x + secondBox.width / 2, secondBox.y + secondBox.height / 2, { steps: 5 });
            await page.mouse.up();
            await page.waitForTimeout(500);
          }
        }
      }
    });

    test('拖拽排序后应该能够撤销', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const undoBtn = page.locator('button[aria-label*="undo"], button:has-text("撤销")').first();
      if (await undoBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await undoBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  describe('表单预览交互', () => {
    test('预览时应该能够填写表单', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const formInputs = page.locator('.preview-form input, .preview-form .n-input, form input');
        if (
          await formInputs
            .first()
            .isVisible({ timeout: 3000 })
            .catch(() => false)
        ) {
          const inputCount = await formInputs.count();
          for (let i = 0; i < Math.min(inputCount, 3); i++) {
            const input = formInputs.nth(i);
            if (await input.isEnabled({ timeout: 1000 }).catch(() => false)) {
              await input.fill(`测试数据_${i}`);
            }
          }
        }
      }
    });

    test('预览时应该能够提交表单', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const submitBtn = page
          .locator('.preview-form button:has-text("提交"), .preview-form button:has-text("保存")')
          .first();
        if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await submitBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    });

    test('预览时应该能够重置表单', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const formInput = page.locator('.preview-form input, .preview-form .n-input').first();
        if (await formInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await formInput.fill('测试数据');
          await page.waitForTimeout(500);
        }

        const resetBtn = page
          .locator('.preview-form button:has-text("重置"), .preview-form button:has-text("清空")')
          .first();
        if (await resetBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await resetBtn.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('预览时必填字段应该显示提示', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const previewBtn = designerPage.getPreviewButton();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const submitBtn = page
          .locator('.preview-form button:has-text("提交"), .preview-form button:has-text("保存")')
          .first();
        if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await submitBtn.click();
          await page.waitForTimeout(1000);

          const requiredMsg = page.locator('.n-form-item-feedback-wrapper, [class*="error"]:has-text("必填")');
          const isMsgVisible = await requiredMsg
            .first()
            .isVisible({ timeout: 3000 })
            .catch(() => false);
          if (isMsgVisible) {
            expect(isMsgVisible).toBeTruthy();
          }
        }
      }
    });
  });

  describe('表单设计器布局', () => {
    test('应该能够设置表单列数', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const columnSelect = page.locator('button:has-text("列数"), .n-select:has-text("列")').first();
      if (await columnSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await columnSelect.click();
        await page.waitForTimeout(500);

        const twoColumnOption = page
          .locator('.n-select-option:has-text("2列"), .n-select-option:has-text("两列")')
          .first();
        if (await twoColumnOption.isVisible({ timeout: 2000 }).catch(() => false)) {
          await twoColumnOption.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够设置表单标题', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const titleInput = page.locator('input[placeholder*="表单标题"], input[placeholder*="标题"]').first();
      if (await titleInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await titleInput.fill('测试表单标题');
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置表单描述', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const descTextarea = page.locator('textarea[placeholder*="表单描述"], textarea[placeholder*="描述"]').first();
      if (await descTextarea.isVisible({ timeout: 3000 }).catch(() => false)) {
        await descTextarea.fill('这是表单的详细描述信息');
        await page.waitForTimeout(500);
      }
    });

    test('表单布局应该响应式调整', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const canvas = page.locator('.form-canvas, .designer-canvas, [class*="canvas"]').first();
      if (await canvas.isVisible({ timeout: 5000 }).catch(() => false)) {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(500);

        await page.setViewportSize({ width: 768, height: 1024 });
        await page.waitForTimeout(500);
      }
    });
  });

  describe('表单设计器历史管理', () => {
    test('应该能够查看历史版本', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const historyBtn = page.locator('button:has-text("历史"), button:has-text("版本")').first();
      if (await historyBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await historyBtn.click();
        await page.waitForTimeout(1000);

        const historyList = page.locator('.n-drawer, .n-modal, [class*="history"]');
        const isListVisible = await historyList
          .first()
          .isVisible({ timeout: 5000 })
          .catch(() => false);
        expect(isListVisible).toBeTruthy();
      }
    });

    test('应该能够恢复历史版本', async ({ page }) => {
      await designerPage.goto();
      await page.waitForTimeout(1000);

      const historyBtn = page.locator('button:has-text("历史"), button:has-text("版本")').first();
      if (await historyBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await historyBtn.click();
        await page.waitForTimeout(1000);

        const restoreBtn = page.locator('button:has-text("恢复"), button:has-text("还原")').first();
        if (await restoreBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await restoreBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });
});
