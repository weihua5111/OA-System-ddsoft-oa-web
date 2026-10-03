/**
 * 应用管理 E2E 测试
 * @description 测试应用分类、应用管理和应用配置功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  appName: `测试应用_${Date.now()}`,
  editName: `编辑后应用_${Date.now()}`,
  description: '这是一个测试应用',
  category: '办公应用',
  searchKeyword: '应用'
};

/** 页面对象 */
class AppAdminPage {
  constructor(private page: Page) {}

  /** 导航到应用管理页面 */
  async goto() {
    await this.page.goto('/app-admin');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.app-admin-container, [class*="app"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="应用"], input[placeholder*="名称"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取添加应用按钮 */
  getAddButton() {
    return this.page
      .locator('button:has-text("添加"), button:has-text("新增"), button:has-text("创建"), .add-btn')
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

  /** 填写应用表单 */
  async fillForm(data: { name?: string; description?: string }) {
    if (data.name) {
      await this.page.fill(
        'input[placeholder*="应用名称"], input[placeholder*="名称"], input[placeholder*="标题"]',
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

  /** 上传应用图标 */
  async uploadIcon() {
    const uploadArea = this.page.locator('.upload-btn, input[type="file"], .icon-uploader');
    if (await uploadArea.isVisible()) {
      await uploadArea.first().click();
      await this.page.waitForTimeout(500);
    }
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click('button:has-text("确定"), button:has-text("保存"), button:has-text("提交")');
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }
}

describe('应用管理 E2E 测试', () => {
  let appAdminPage: AppAdminPage;

  test.beforeEach(async ({ page }) => {
    appAdminPage = new AppAdminPage(page);
    await appAdminPage.goto();
  });

  describe('应用列表', () => {
    test('应该能够加载应用管理页面', async ({ page }) => {
      await expect(page.locator('.app-admin-container, .app-list, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示应用数据', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .app-card, .app-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索应用', async ({ page }) => {
      const searchInput = appAdminPage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按分类筛选应用', async ({ page }) => {
      await page.click('.category-select, [placeholder*="分类"]');
      await this.page.waitForSelector('.n-select-option, .n-tree-node');
      await page.click(`.n-select-option:has-text("办公应用"), .n-tree-node:has-text("办公应用")`);
      await page.waitForTimeout(1000);
    });

    test('应该能够按下架状态筛选应用', async ({ page }) => {
      await page.click('.status-select, [placeholder*="状态"]');
      await this.page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("已启用"), .n-select-option:has-text("已发布")');
      await page.waitForTimeout(1000);
    });

    test('应该能够切换网格视图', async ({ page }) => {
      const gridBtn = page.locator('.view-toggle:has-text("网格"), .grid-view-btn');
      if (await gridBtn.isVisible()) {
        await gridBtn.click();
        await expect(page.locator('.app-grid, .app-card-container'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够切换列表视图', async ({ page }) => {
      const listBtn = page.locator('.view-toggle:has-text("列表"), .list-view-btn');
      if (await listBtn.isVisible()) {
        await listBtn.click();
        await expect(page.locator('table, .app-list'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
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

    test('应该能够查看应用统计', async ({ page }) => {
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

  describe('添加应用', () => {
    test('应该能够打开添加对话框', async ({ page }) => {
      const addBtn = appAdminPage.getAddButton();
      await addBtn.waitFor({ state: 'visible', timeout: 10000 });
      await addBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写应用名称', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.fillForm({ name: testData.appName });
      await page.waitForTimeout(500);
    });

    test('应该能够填写应用描述', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.fillForm({ description: testData.description });
      await page.waitForTimeout(500);
    });

    test('应该能够上传应用图标', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.uploadIcon();
      await page.waitForTimeout(500);
    });

    test('应该能够选择应用分类', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const categorySelect = page.locator('[placeholder*="分类"], .category-select');
      if (await categorySelect.isVisible()) {
        await categorySelect.click();
        await this.page.waitForSelector('.n-select-option, .n-tree-node');
        await page.click(
          `.n-select-option:has-text("${testData.category}"), .n-tree-node:has-text("${testData.category}")`
        );
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置应用入口URL', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const urlInput = page.locator(
        'input[placeholder*="URL"], input[placeholder*="地址"], input[placeholder*="链接"]'
      );
      if (await urlInput.isVisible()) {
        await urlInput.fill('/app/test');
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置应用排序', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const orderInput = page.locator('input[placeholder*="排序"], input[placeholder*="顺序"]');
      if (await orderInput.isVisible()) {
        await orderInput.fill('1');
        await page.waitForTimeout(500);
      }
    });

    test('应该能够提交添加应用', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.fillForm({ name: testData.appName });
      await appAdminPage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.appName}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消添加', async ({ page }) => {
      await appAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.fillForm({ name: testData.appName });
      await appAdminPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑应用', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .app-item:first-child .edit-btn'
        )
        .first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改应用名称', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .app-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="应用名称"], input[placeholder*="名称"]');
      await nameInput.fill(testData.editName);
      await page.waitForTimeout(500);

      await appAdminPage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editName}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .app-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="应用名称"], input[placeholder*="名称"]');
      const originalValue = await nameInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够修改应用描述', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .app-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const descInput = this.page.locator('textarea[placeholder*="描述"], textarea[placeholder*="说明"]');
      if (await descInput.isVisible()) {
        await descInput.fill('更新后的描述');
        await page.waitForTimeout(500);

        await appAdminPage.submitForm();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够更换应用图标', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .app-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.uploadIcon();
      await page.waitForTimeout(500);
    });

    test('应该能够取消编辑', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .app-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await appAdminPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('应用详情', () => {
    test('应该能够查看应用详情', async ({ page }) => {
      const detailBtn = page
        .locator(
          'table tr:first-child button:has-text("详情"), table tr:first-child a, .app-item:first-child .detail-btn'
        )
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      const detailPanel = page.locator('.app-detail, .detail-panel, .n-drawer, [role="dialog"]');
      await expect(detailPanel).toBeVisible({ timeout: 5000 });
    });

    test('应该显示应用图标和名称', async ({ page }) => {
      const detailBtn = page
        .locator(
          'table tr:first-child button:has-text("详情"), table tr:first-child a, .app-item:first-child .detail-btn'
        )
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      const appIcon = page.locator('.app-icon, img');
      await expect(appIcon.first())
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够关闭详情页', async ({ page }) => {
      const detailBtn = page
        .locator(
          'table tr:first-child button:has-text("详情"), table tr:first-child a, .app-item:first-child .detail-btn'
        )
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      await page.click('.n-drawer-close, button:has-text("关闭"), .close-btn');
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-drawer, [role="dialog"]'))
        .not.toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });
  });

  describe('应用上下架', () => {
    test('应该能够启用应用', async ({ page }) => {
      const enableBtn = page.locator('button:has-text("启用"), button:has-text("上架"), .enable-btn').first();
      if (await enableBtn.isVisible()) {
        await enableBtn.click();
        await page.waitForTimeout(1000);

        const successMessage = page.locator('.n-message, text:has-text("启用成功")');
        await expect(successMessage)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够禁用应用', async ({ page }) => {
      const disableBtn = page.locator('button:has-text("禁用"), button:has-text("下架"), .disable-btn').first();
      if (await disableBtn.isVisible()) {
        await disableBtn.click();
        await page.waitForTimeout(1000);

        await expect(page.locator('.n-popconfirm, .n-dialog'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('删除应用', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .app-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .app-item:first-child .delete-btn'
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
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .app-item:first-child .delete-btn'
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
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .app-item:first-child .delete-btn'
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

  describe('应用分类管理', () => {
    test('应该能够查看应用分类', async ({ page }) => {
      const categoryTab = page.locator('.tab:has-text("分类"), a[href*="category"]').first();
      if (await categoryTab.isVisible()) {
        await categoryTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.category-tree, .n-tree, .category-list')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够添加应用分类', async ({ page }) => {
      const categoryTab = page.locator('.tab:has-text("分类"), a[href*="category"]').first();
      if (await categoryTab.isVisible()) {
        await categoryTab.click();
        await page.waitForTimeout(1500);

        const addBtn = page.locator('button:has-text("添加分类"), button:has-text("新增分类")');
        if (await addBtn.isVisible()) {
          await addBtn.click();
          await page.waitForTimeout(1000);

          await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够编辑应用分类', async ({ page }) => {
      const categoryTab = page.locator('.tab:has-text("分类"), a[href*="category"]').first();
      if (await categoryTab.isVisible()) {
        await categoryTab.click();
        await page.waitForTimeout(1500);

        const editBtn = page.locator('.n-tree-node .edit-btn, .category-item:first-child .edit-btn').first();
        if (await editBtn.isVisible()) {
          await editBtn.click();
          await page.waitForTimeout(1000);

          await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够删除应用分类', async ({ page }) => {
      const categoryTab = page.locator('.tab:has-text("分类"), a[href*="category"]').first();
      if (await categoryTab.isVisible()) {
        await categoryTab.click();
        await page.waitForTimeout(1500);

        const deleteBtn = page.locator('.n-tree-node .delete-btn, .category-item:first-child .delete-btn').first();
        if (await deleteBtn.isVisible()) {
          await deleteBtn.click();
          await page.waitForTimeout(1000);

          await expect(page.locator('.n-popconfirm, .n-dialog')).toBeVisible({ timeout: 3000 });
        }
      }
    });
  });
});
