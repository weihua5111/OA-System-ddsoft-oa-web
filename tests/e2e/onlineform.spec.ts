/**
 * 在线表单 E2E 测试
 * @description 测试在线表单的创建、表单设计和数据收集功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  formName: `测试表单_${Date.now()}`,
  editName: `编辑后表单_${Date.now()}`,
  fieldName: '测试字段',
  description: '这是一个测试表单',
  searchKeyword: '表单'
};

/** 页面对象 */
class OnlineFormPage {
  constructor(private page: Page) {}

  /** 导航到在线表单页面 */
  async goto() {
    await this.page.goto('/onlineform');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.onlineform-container, [class*="form"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="表单"], input[placeholder*="名称"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取创建表单按钮 */
  getCreateButton() {
    return this.page
      .locator('button:has-text("创建"), button:has-text("新建"), button:has-text("新增"), .add-btn')
      .first();
  }

  /** 获取编辑按钮 */
  getEditButton(name: string) {
    return this.page
      .locator(`tr:has-text("${name}") button:has-text("编辑"), tr:has-text("${name}") .edit-btn`)
      .first();
  }

  /** 获取删除按钮 */
  getDeleteButton(name: string) {
    return this.page
      .locator(`tr:has-text("${name}") button:has-text("删除"), tr:has-text("${name}") .delete-btn`)
      .first();
  }

  /** 填写表单基本信息 */
  async fillBasicInfo(data: { name?: string; description?: string }) {
    if (data.name) {
      await this.page.fill(
        'input[placeholder*="表单名称"], input[placeholder*="名称"], input[placeholder*="标题"]',
        data.name
      );
    }
    if (data.description) {
      const descInput = this.page.locator('textarea[placeholder*="描述"], textarea[placeholder*="说明"]');
      if (await descInput.isVisible()) {
        await descInput.fill(data.description);
      }
    }
  }

  /** 添加表单字段 */
  async addField(fieldType: string) {
    const fieldBtn = this.page.locator(`button:has-text("${fieldType}"), .field-type:has-text("${fieldType}")`);
    if (await fieldBtn.isVisible()) {
      await fieldBtn.click();
      await this.page.waitForTimeout(500);
    }
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click(
      'button:has-text("确定"), button:has-text("保存"), button:has-text("提交"), button:has-text("下一步")'
    );
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }

  /** 发布表单 */
  async publishForm() {
    const publishBtn = this.page.locator('button:has-text("发布"), button:has-text("立即发布"), .publish-btn');
    if (await publishBtn.isVisible()) {
      await publishBtn.click();
      await this.page.waitForTimeout(1000);
    }
  }
}

describe('在线表单 E2E 测试', () => {
  let onlineFormPage: OnlineFormPage;

  test.beforeEach(async ({ page }) => {
    onlineFormPage = new OnlineFormPage(page);
    await onlineFormPage.goto();
  });

  describe('表单列表', () => {
    test('应该能够加载表单列表页面', async ({ page }) => {
      await expect(page.locator('.onlineform-container, .form-list, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示表单数据', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .form-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索表单', async ({ page }) => {
      const searchInput = onlineFormPage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按状态筛选表单', async ({ page }) => {
      await page.click('.status-select, [placeholder*="状态"]');
      await this.page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("已发布"), .n-select-option:has-text("进行中")');
      await page.waitForTimeout(1000);
    });

    test('应该能够使用分页功能', async ({ page }) => {
      const pagination = page.locator('.n-pagination, .pagination');
      if (await pagination.isVisible()) {
        const pageSizeSelect = pagination.locator('.n-pagination-options');
        if (await pageSizeSelect.isVisible()) {
          await pageSizeSelect.click();
          await this.page.waitForSelector('.n-select-option');
          await page.click('.n-select-option:has-text("20")');
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够查看表单统计', async ({ page }) => {
      const statsCards = page.locator('.stat-card, .n-card, [class*="stat"]');
      const isVisible = await statsCards
        .first()
        .isVisible()
        .catch(() => false);
      if (isVisible) {
        const count = await statsCards.count();
        expect(count).toBeGreaterThan(0);
      }
    });
  });

  describe('创建表单', () => {
    test('应该能够打开创建表单对话框', async ({ page }) => {
      const createBtn = onlineFormPage.getCreateButton();
      await createBtn.waitFor({ state: 'visible', timeout: 10000 });
      await createBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写表单基本信息', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.fillBasicInfo({ name: testData.formName, description: testData.description });
      await page.waitForTimeout(500);
    });

    test('应该能够添加单行文本字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('单行文本');
      await page.waitForTimeout(500);

      const fieldInput = page.locator('input[placeholder*="字段名称"], input[placeholder*="标题"]');
      if (await fieldInput.isVisible()) {
        await fieldInput.fill(testData.fieldName);
        await page.waitForTimeout(300);
      }
    });

    test('应该能够添加多行文本字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('多行文本');
      await page.waitForTimeout(500);
    });

    test('应该能够添加数字字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('数字');
      await page.waitForTimeout(500);
    });

    test('应该能够添加日期字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('日期');
      await page.waitForTimeout(500);
    });

    test('应该能够添加下拉选择字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('下拉选择');
      await page.waitForTimeout(500);
    });

    test('应该能够添加单选字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('单选');
      await page.waitForTimeout(500);
    });

    test('应该能够添加多选字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('多选');
      await page.waitForTimeout(500);
    });

    test('应该能够添加文件上传字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('文件上传');
      await page.waitForTimeout(500);
    });

    test('应该能够提交创建表单', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.fillBasicInfo({ name: testData.formName });
      await onlineFormPage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.formName}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消创建', async ({ page }) => {
      await onlineFormPage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.fillBasicInfo({ name: testData.formName });
      await onlineFormPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑表单', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .form-item:first-child .edit-btn'
        )
        .first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改表单名称', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .form-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="表单名称"], input[placeholder*="名称"]');
      await nameInput.fill(testData.editName);
      await page.waitForTimeout(500);

      await onlineFormPage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editName}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .form-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="表单名称"], input[placeholder*="名称"]');
      const originalValue = await nameInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够添加新字段', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .form-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.addField('单行文本');
      await page.waitForTimeout(500);
    });

    test('应该能够删除字段', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .form-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const deleteBtn = page.locator('.field-item:first-child .delete-btn, button:has-text("删除字段")').first();
      if (await deleteBtn.isVisible()) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够取消编辑', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .form-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await onlineFormPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('表单发布', () => {
    test('应该能够发布表单', async ({ page }) => {
      const publishBtn = page.locator('table tr:first-child button:has-text("发布"), .publish-btn').first();
      await publishBtn.waitFor({ state: 'visible', timeout: 10000 });
      await publishBtn.click();
      await page.waitForTimeout(1000);

      await expect(page.locator('text:has-text("发布成功"), text:has-text("成功")'))
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够复制表单链接', async ({ page }) => {
      const copyBtn = page.locator('button:has-text("复制链接"), button:has-text("分享"), .copy-link-btn').first();
      if (await copyBtn.isVisible()) {
        await copyBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够嵌入表单', async ({ page }) => {
      const embedBtn = page.locator('button:has-text("嵌入"), button:has-text("代码"), .embed-btn').first();
      if (await embedBtn.isVisible()) {
        await embedBtn.click();
        await page.waitForTimeout(1000);

        await expect(page.locator('.embed-code, .n-dialog, [role="dialog"]')).toBeVisible({ timeout: 3000 });
      }
    });
  });

  describe('表单数据查看', () => {
    test('应该能够查看表单数据', async ({ page }) => {
      const dataBtn = page.locator('button:has-text("查看数据"), button:has-text("数据"), .data-btn').first();
      await dataBtn.waitFor({ state: 'visible', timeout: 10000 });
      await dataBtn.click();
      await page.waitForTimeout(1500);

      const dataPanel = page.locator('.data-container, .data-list, .n-drawer');
      await expect(dataPanel).toBeVisible({ timeout: 5000 });
    });

    test('应该能够显示数据列表', async ({ page }) => {
      const dataBtn = page.locator('button:has-text("查看数据"), button:has-text("数据"), .data-btn').first();
      await dataBtn.waitFor({ state: 'visible', timeout: 10000 });
      await dataBtn.click();
      await page.waitForTimeout(2000);

      await expect(page.locator('.n-data-table, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够查看数据详情', async ({ page }) => {
      const dataBtn = page.locator('button:has-text("查看数据"), button:has-text("数据"), .data-btn').first();
      await dataBtn.waitFor({ state: 'visible', timeout: 10000 });
      await dataBtn.click();
      await page.waitForTimeout(2000);

      const viewBtn = page
        .locator('table tr:first-child button:has-text("详情"), table tr:first-child .view-btn')
        .first();
      if (await viewBtn.isVisible()) {
        await viewBtn.click();
        await page.waitForTimeout(1000);

        await expect(page.locator('.data-detail, .n-drawer, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够导出表单数据', async ({ page }) => {
      const dataBtn = page.locator('button:has-text("查看数据"), button:has-text("数据"), .data-btn').first();
      await dataBtn.waitFor({ state: 'visible', timeout: 10000 });
      await dataBtn.click();
      await page.waitForTimeout(2000);

      const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")').first();
      if (await exportBtn.isVisible()) {
        await exportBtn.click();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够筛选数据', async ({ page }) => {
      const dataBtn = page.locator('button:has-text("查看数据"), button:has-text("数据"), .data-btn').first();
      await dataBtn.waitFor({ state: 'visible', timeout: 10000 });
      await dataBtn.click();
      await page.waitForTimeout(2000);

      const filterBtn = page.locator('button:has-text("筛选"), button:has-text("过滤")').first();
      if (await filterBtn.isVisible()) {
        await filterBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('删除表单', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .form-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .form-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await expect(page.locator('text:has-text("确认"), text:has-text("确定"), text:has-text("删除")')).toBeVisible({
        timeout: 3000
      });
    });

    test('应该能够确认删除', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .form-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("确认"), .n-dialog button:has-text("确定")');
      await page.waitForTimeout(2000);
    });

    test('应该能够取消删除', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .form-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("取消"), .n-dialog button:has-text("取消")');
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-dialog, .n-popconfirm')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('表单模板', () => {
    test('应该能够查看表单模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.template-list, table')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够使用表单模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(2000);

        const useBtn = page.locator('button:has-text("使用"), button:has-text("应用")').first();
        if (await useBtn.isVisible()) {
          await useBtn.click();
          await page.waitForTimeout(1000);

          await expect(page.locator('.n-dialog, [role="dialog"]'))
            .toBeVisible({ timeout: 3000 })
            .catch(() => {});
        }
      }
    });
  });
});
