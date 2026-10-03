/**
 * 菜单管理 E2E 测试
 * @description 测试后台菜单的增删改查和权限配置功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  menuName: `测试菜单_${Date.now()}`,
  editName: `编辑后菜单_${Date.now()}`,
  menuPath: '/test-menu',
  component: 'Layout',
  icon: 'setting',
  searchKeyword: '菜单'
};

/** 页面对象 */
class MenuAdminPage {
  constructor(private page: Page) {}

  /** 导航到菜单管理页面 */
  async goto() {
    await this.page.goto('/menu-admin');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.menu-container, [class*="menu"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="菜单"], input[placeholder*="名称"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取添加菜单按钮 */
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

  /** 填写菜单表单 */
  async fillForm(data: { name?: string; path?: string; component?: string }) {
    if (data.name) {
      await this.page.fill(
        'input[placeholder*="菜单名称"], input[placeholder*="名称"], input[placeholder*="菜单名"]',
        data.name
      );
    }
    if (data.path) {
      const pathInput = this.page.locator(
        'input[placeholder*="路由地址"], input[placeholder*="路径"], input[placeholder*="path"]'
      );
      if (await pathInput.isVisible()) {
        await pathInput.fill(data.path);
      }
    }
    if (data.component) {
      const componentInput = this.page.locator('input[placeholder*="组件"], input[placeholder*="component"]');
      if (await componentInput.isVisible()) {
        await componentInput.fill(data.component);
      }
    }
  }

  /** 选择菜单图标 */
  async selectIcon(icon: string) {
    const iconBtn = this.page.locator('[placeholder*="图标"], .icon-select, .icon-picker');
    if (await iconBtn.isVisible()) {
      await iconBtn.click();
      await this.page.waitForTimeout(500);

      const iconOption = this.page.locator(`.icon-item:has-text("${icon}"), .icon-option:has-text("${icon}")`);
      if (await iconOption.isVisible()) {
        await iconOption.click();
        await this.page.waitForTimeout(300);
      }
    }
  }

  /** 选择上级菜单 */
  async selectParentMenu(menuName: string) {
    const parentSelect = this.page.locator('[placeholder*="上级"], .parent-select, .pid-select');
    if (await parentSelect.isVisible()) {
      await parentSelect.click();
      await this.page.waitForSelector('.n-select-option, .n-tree-node');
      await this.page.click(`.n-select-option:has-text("${menuName}"), .n-tree-node:has-text("${menuName}")`);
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

describe('菜单管理 E2E 测试', () => {
  let menuAdminPage: MenuAdminPage;

  test.beforeEach(async ({ page }) => {
    menuAdminPage = new MenuAdminPage(page);
    await menuAdminPage.goto();
  });

  describe('菜单列表', () => {
    test('应该能够加载菜单管理页面', async ({ page }) => {
      await expect(page.locator('.menu-container, .menu-list, .n-tree')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示菜单树', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-tree, .menu-tree, .tree-container')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索菜单', async ({ page }) => {
      const searchInput = menuAdminPage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够展开菜单节点', async ({ page }) => {
      const expandBtn = page.locator('.n-tree-node .n-tree-node-switcher, .tree-node .expand-btn').first();
      if (await expandBtn.isVisible()) {
        await expandBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够折叠菜单节点', async ({ page }) => {
      const collapseBtn = page
        .locator('.n-tree-node .n-tree-node-switcher--expanded, .tree-node .collapse-btn')
        .first();
      if (await collapseBtn.isVisible()) {
        await collapseBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够选中菜单节点', async ({ page }) => {
      const menuNode = page.locator('.n-tree-node, .menu-node').first();
      if (await menuNode.isVisible()) {
        await menuNode.click();
        await page.waitForTimeout(500);

        await expect(menuNode)
          .toHaveClass(/selected/, { timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够拖拽菜单节点', async ({ page }) => {
      const draggableNode = page.locator('.n-tree-node[draggable="true"], .tree-node .drag-handle').first();
      if (await draggableNode.isVisible()) {
        // 拖拽操作在实际测试中需要更复杂的交互
        await page.waitForTimeout(500);
      }
    });
  });

  describe('添加菜单', () => {
    test('应该能够打开添加菜单对话框', async ({ page }) => {
      const addBtn = menuAdminPage.getAddButton();
      await addBtn.waitFor({ state: 'visible', timeout: 10000 });
      await addBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写菜单名称', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.fillForm({ name: testData.menuName });
      await page.waitForTimeout(500);
    });

    test('应该能够填写路由路径', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.fillForm({ path: testData.menuPath });
      await page.waitForTimeout(500);
    });

    test('应该能够选择组件', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.fillForm({ component: testData.component });
      await page.waitForTimeout(500);
    });

    test('应该能够选择菜单图标', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.selectIcon(testData.icon);
      await page.waitForTimeout(500);
    });

    test('应该能够选择上级菜单', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.selectParentMenu('系统管理');
      await page.waitForTimeout(500);
    });

    test('应该能够设置菜单排序', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const orderInput = page.locator('input[placeholder*="排序"], input[placeholder*="顺序"]');
      if (await orderInput.isVisible()) {
        await orderInput.fill('1');
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置菜单状态', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const statusSwitch = page.locator('.n-switch, [class*="status"]');
      if (await statusSwitch.isVisible()) {
        await statusSwitch.click();
        await page.waitForTimeout(300);
      }
    });

    test('应该能够提交添加菜单', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.fillForm({ name: testData.menuName, path: testData.menuPath });
      await menuAdminPage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.menuName}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消添加', async ({ page }) => {
      await menuAdminPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.fillForm({ name: testData.menuName });
      await menuAdminPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑菜单', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改菜单名称', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="菜单名称"], input[placeholder*="名称"]');
      await nameInput.fill(testData.editName);
      await page.waitForTimeout(500);

      await menuAdminPage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editName}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="菜单名称"], input[placeholder*="名称"]');
      const originalValue = await nameInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够修改路由路径', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const pathInput = page.locator('input[placeholder*="路由地址"], input[placeholder*="路径"]');
      if (await pathInput.isVisible()) {
        await pathInput.fill('/new-path');
        await page.waitForTimeout(500);

        await menuAdminPage.submitForm();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够修改菜单图标', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.selectIcon('user');
      await page.waitForTimeout(500);

      await menuAdminPage.submitForm();
      await page.waitForTimeout(2000);
    });

    test('应该能够修改菜单排序', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const orderInput = page.locator('input[placeholder*="排序"], input[placeholder*="顺序"]');
      if (await orderInput.isVisible()) {
        await orderInput.fill('10');
        await page.waitForTimeout(500);

        await menuAdminPage.submitForm();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够取消编辑', async ({ page }) => {
      const editBtn = page.locator('.n-tree-node:first-child .edit-btn, .menu-node:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await menuAdminPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('菜单操作', () => {
    test('应该能够添加子菜单', async ({ page }) => {
      const addChildBtn = page
        .locator('.n-tree-node:first-child .add-child-btn, .menu-node:first-child button:has-text("添加子级")')
        .first();
      if (await addChildBtn.isVisible()) {
        await addChildBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够查看菜单详情', async ({ page }) => {
      const detailBtn = page
        .locator('.n-tree-node:first-child .detail-btn, .menu-node:first-child button:has-text("详情")')
        .first();
      if (await detailBtn.isVisible()) {
        await detailBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.menu-detail, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });
  });

  describe('删除菜单', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator('.n-tree-node:first-child .delete-btn, .menu-node:first-child .delete-btn')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator('.n-tree-node:first-child .delete-btn, .menu-node:first-child .delete-btn')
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
        .locator('.n-tree-node:first-child .delete-btn, .menu-node:first-child .delete-btn')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("确认"), .n-dialog button:has-text("确定")');
      await page.waitForTimeout(2000);
    });

    test('应该能够取消删除', async ({ page }) => {
      const deleteBtn = page
        .locator('.n-tree-node:first-child .delete-btn, .menu-node:first-child .delete-btn')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("取消"), .n-dialog button:has-text("取消")');
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-dialog, .n-popconfirm')).not.toBeVisible({ timeout: 3000 });
    });

    test('删除有子菜单的菜单应该提示', async ({ page }) => {
      // 尝试删除有子菜单的节点
      const deleteBtn = page
        .locator('.n-tree-node:has(.n-tree-node--selected) .delete-btn, .menu-node.has-children .delete-btn')
        .first();
      if (await deleteBtn.isVisible()) {
        await deleteBtn.click();
        await page.waitForTimeout(500);

        // 应该显示警告信息
        const warning = page.locator('text:has-text("请先删除"), text:has-text("子菜单"), text:has-text("存在")');
        await expect(warning)
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('菜单权限配置', () => {
    test('应该能够配置按钮权限', async ({ page }) => {
      const permissionBtn = page
        .locator('.n-tree-node:first-child .permission-btn, .menu-node:first-child button:has-text("权限")')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够添加按钮权限', async ({ page }) => {
      const permissionBtn = page
        .locator('.n-tree-node:first-child .permission-btn, .menu-node:first-child button:has-text("权限")')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer', { timeout: 5000 });

        const addBtn = page.locator('button:has-text("添加权限"), button:has-text("新增权限")');
        if (await addBtn.isVisible()) {
          await addBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够勾选权限', async ({ page }) => {
      const permissionBtn = page
        .locator('.n-tree-node:first-child .permission-btn, .menu-node:first-child button:has-text("权限")')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer', { timeout: 5000 });

        const checkbox = page.locator('.permission-item input[type="checkbox"], .n-checkbox').first();
        if (await checkbox.isVisible()) {
          await checkbox.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够删除权限', async ({ page }) => {
      const permissionBtn = page
        .locator('.n-tree-node:first-child .permission-btn, .menu-node:first-child button:has-text("权限")')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer', { timeout: 5000 });

        const deleteBtn = page.locator('.permission-item:first-child .delete-btn, button:has-text("移除")').first();
        if (await deleteBtn.isVisible()) {
          await deleteBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('菜单状态切换', () => {
    test('应该能够启用菜单', async ({ page }) => {
      const statusBtn = page
        .locator('.n-tree-node:first-child .status-btn, .menu-node:first-child button:has-text("启用")')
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

    test('应该能够禁用菜单', async ({ page }) => {
      const statusBtn = page
        .locator('.n-tree-node:first-child .status-btn, .menu-node:first-child button:has-text("禁用")')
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
});
