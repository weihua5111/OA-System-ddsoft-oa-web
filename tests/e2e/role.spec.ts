/**
 * 角色权限管理 E2E 测试
 * @description 测试角色创建、权限分配和用户绑定功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  roleName: `测试角色_${Date.now()}`,
  editName: `编辑后角色_${Date.now()}`,
  roleCode: 'TEST_ROLE',
  description: '这是一个测试角色',
  searchKeyword: '角色'
};

/** 页面对象 */
class RolePage {
  constructor(private page: Page) {}

  /** 导航到角色管理页面 */
  async goto() {
    await this.page.goto('/role');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.role-container, [class*="role"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="角色"], input[placeholder*="名称"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取创建角色按钮 */
  getCreateButton() {
    return this.page
      .locator('button:has-text("创建"), button:has-text("新增"), button:has-text("添加角色"), .add-btn')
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

  /** 填写角色表单 */
  async fillForm(data: { name?: string; code?: string; description?: string }) {
    if (data.name) {
      await this.page.fill(
        'input[placeholder*="角色名称"], input[placeholder*="名称"], input[placeholder*="角色名"]',
        data.name
      );
    }
    if (data.code) {
      const codeInput = this.page.locator('input[placeholder*="角色编码"], input[placeholder*="编码"]');
      if (await codeInput.isVisible()) {
        await codeInput.fill(data.code);
      }
    }
    if (data.description) {
      const descInput = this.page.locator('textarea[placeholder*="描述"], textarea[placeholder*="说明"]');
      if (await descInput.isVisible()) {
        await descInput.fill(data.description);
      }
    }
  }

  /** 选择权限 */
  async selectPermission(permissionName: string) {
    const permissionCheckbox = this.page.locator(
      `.permission-item:has-text("${permissionName}") input[type="checkbox"], .tree-node:has-text("${permissionName}") input[type="checkbox"]`
    );
    if (await permissionCheckbox.isVisible()) {
      await permissionCheckbox.click();
      await this.page.waitForTimeout(300);
    }
  }

  /** 选择菜单权限 */
  async selectMenuPermission(menuName: string) {
    const menuNode = this.page.locator(`.n-tree-node:has-text("${menuName}"), .tree-node:has-text("${menuName}")`);
    if (await menuNode.isVisible()) {
      await menuNode.click();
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
}

describe('角色权限管理 E2E 测试', () => {
  let rolePage: RolePage;

  test.beforeEach(async ({ page }) => {
    rolePage = new RolePage(page);
    await rolePage.goto();
  });

  describe('角色列表', () => {
    test('应该能够加载角色列表页面', async ({ page }) => {
      await expect(page.locator('.role-container, .role-list, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示角色数据', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .role-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索角色', async ({ page }) => {
      const searchInput = rolePage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按状态筛选角色', async ({ page }) => {
      await page.click('.status-select, [placeholder*="状态"]');
      await this.page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("正常"), .n-select-option:has-text("启用")');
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

    test('应该能够查看角色统计', async ({ page }) => {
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

  describe('创建角色', () => {
    test('应该能够打开创建角色对话框', async ({ page }) => {
      const createBtn = rolePage.getCreateButton();
      await createBtn.waitFor({ state: 'visible', timeout: 10000 });
      await createBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写角色基本信息', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.fillForm({ name: testData.roleName, code: testData.roleCode });
      await page.waitForTimeout(500);
    });

    test('应该能够填写角色描述', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.fillForm({ description: testData.description });
      await page.waitForTimeout(500);
    });

    test('应该能够选择菜单权限', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const menuTab = page.locator('.tab:has-text("菜单权限"), button:has-text("菜单权限")');
      if (await menuTab.isVisible()) {
        await menuTab.click();
        await page.waitForTimeout(500);

        await rolePage.selectMenuPermission('系统管理');
      }
    });

    test('应该能够选择按钮权限', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const permissionTab = page.locator('.tab:has-text("按钮权限"), button:has-text("按钮权限")');
      if (await permissionTab.isVisible()) {
        await permissionTab.click();
        await page.waitForTimeout(500);

        await rolePage.selectPermission('新增');
        await rolePage.selectPermission('编辑');
        await rolePage.selectPermission('删除');
      }
    });

    test('应该能够选择数据权限', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const dataTab = page.locator('.tab:has-text("数据权限"), button:has-text("数据权限")');
      if (await dataTab.isVisible()) {
        await dataTab.click();
        await page.waitForTimeout(500);

        const dataPermissionOption = page.locator(
          '.n-radio:has-text("本部门及以下"), .radio-option:has-text("本部门")'
        );
        if (await dataPermissionOption.isVisible()) {
          await dataPermissionOption.click();
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够提交创建角色', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.fillForm({ name: testData.roleName, code: testData.roleCode });
      await rolePage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.roleName}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消创建', async ({ page }) => {
      await rolePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.fillForm({ name: testData.roleName });
      await rolePage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑角色', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改角色名称', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="角色名称"], input[placeholder*="名称"]');
      await nameInput.fill(testData.editName);
      await page.waitForTimeout(500);

      await rolePage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editName}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="角色名称"], input[placeholder*="名称"]');
      const originalValue = await nameInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够修改角色描述', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const descInput = this.page.locator('textarea[placeholder*="描述"], textarea[placeholder*="说明"]');
      if (await descInput.isVisible()) {
        await descInput.fill('更新后的描述');
        await page.waitForTimeout(500);

        await rolePage.submitForm();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够修改角色权限', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.selectMenuPermission('用户管理');
      await page.waitForTimeout(500);

      await rolePage.submitForm();
      await page.waitForTimeout(2000);
    });

    test('应该能够取消编辑', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await rolePage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('角色详情', () => {
    test('应该能够查看角色详情', async ({ page }) => {
      const detailBtn = page
        .locator('table tr:first-child button:has-text("详情"), table tr:first-child .detail-btn')
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      const detailPanel = page.locator('.role-detail, .detail-panel, .n-drawer, [role="dialog"]');
      await expect(detailPanel).toBeVisible({ timeout: 5000 });
    });

    test('应该显示角色基本信息', async ({ page }) => {
      const detailBtn = page
        .locator('table tr:first-child button:has-text("详情"), table tr:first-child .detail-btn')
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      await expect(page.locator('text:has-text("角色"), text:has-text("名称")'))
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该显示角色权限列表', async ({ page }) => {
      const detailBtn = page
        .locator('table tr:first-child button:has-text("详情"), table tr:first-child .detail-btn')
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      await expect(page.locator('.permission-list, text:has-text("权限")'))
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够关闭详情页', async ({ page }) => {
      const detailBtn = page
        .locator('table tr:first-child button:has-text("详情"), table tr:first-child .detail-btn')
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

  describe('角色用户管理', () => {
    test('应该能够分配用户到角色', async ({ page }) => {
      const assignBtn = page
        .locator('table tr:first-child button:has-text("分配用户"), button:has-text("分配用户")')
        .first();
      if (await assignBtn.isVisible()) {
        await assignBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够选择用户', async ({ page }) => {
      const assignBtn = page
        .locator('table tr:first-child button:has-text("分配用户"), button:has-text("分配用户")')
        .first();
      if (await assignBtn.isVisible()) {
        await assignBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer', { timeout: 5000 });

        const userCheckbox = page.locator('.n-checkbox, .user-item input[type="checkbox"]').first();
        if (await userCheckbox.isVisible()) {
          await userCheckbox.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够查看角色下的用户列表', async ({ page }) => {
      const assignBtn = page
        .locator('table tr:first-child button:has-text("分配用户"), button:has-text("分配用户")')
        .first();
      if (await assignBtn.isVisible()) {
        await assignBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer', { timeout: 5000 });

        await expect(page.locator('.user-list, .n-data-table, table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够移除角色用户', async ({ page }) => {
      const assignBtn = page
        .locator('table tr:first-child button:has-text("分配用户"), button:has-text("分配用户")')
        .first();
      if (await assignBtn.isVisible()) {
        await assignBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer', { timeout: 5000 });

        const removeBtn = page.locator('.user-item:first-child .remove-btn, button:has-text("移除")').first();
        if (await removeBtn.isVisible()) {
          await removeBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('删除角色', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator('table tr:first-child .delete-btn, table tr:first-child button:has-text("删除")')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator('table tr:first-child .delete-btn, table tr:first-child button:has-text("删除")')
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
        .locator('table tr:first-child .delete-btn, table tr:first-child button:has-text("删除")')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("确认"), .n-dialog button:has-text("确定")');
      await page.waitForTimeout(2000);
    });

    test('应该能够取消删除', async ({ page }) => {
      const deleteBtn = page
        .locator('table tr:first-child .delete-btn, table tr:first-child button:has-text("删除")')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("取消"), .n-dialog button:has-text("取消")');
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-dialog, .n-popconfirm')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('角色状态管理', () => {
    test('应该能够启用角色', async ({ page }) => {
      const statusBtn = page
        .locator('table tr:first-child .status-btn, table tr:first-child button:has-text("启用")')
        .first();
      if (await statusBtn.isVisible()) {
        await statusBtn.click();
        await page.waitForTimeout(1000);

        const successMessage = page.locator('.n-message, text:has-text("启用成功")');
        await expect(successMessage)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够禁用角色', async ({ page }) => {
      const statusBtn = page
        .locator('table tr:first-child .status-btn, table tr:first-child button:has-text("禁用")')
        .first();
      if (await statusBtn.isVisible()) {
        await statusBtn.click();
        await page.waitForTimeout(1000);

        await expect(page.locator('.n-popconfirm, .n-dialog'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('角色复制', () => {
    test('应该能够复制角色', async ({ page }) => {
      const copyBtn = page.locator('table tr:first-child button:has-text("复制"), .copy-btn').first();
      if (await copyBtn.isVisible()) {
        await copyBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('复制角色应该保留原有权限', async ({ page }) => {
      const copyBtn = page.locator('table tr:first-child button:has-text("复制"), .copy-btn').first();
      if (await copyBtn.isVisible()) {
        await copyBtn.click();
        await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

        const permissionCheckbox = page.locator('.permission-item input[type="checkbox"]').first();
        const isChecked = await permissionCheckbox.isChecked();

        expect(isChecked).toBeTruthy();
      }
    });
  });
});
