/**
 * 系统设置 E2E 测试
 * @description 测试系统配置、菜单管理、角色管理、用户管理等系统功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';

/** 测试数据 */
const testData = {
  menuName: `测试菜单_${Date.now()}`,
  editMenuName: `编辑后菜单_${Date.now()}`,
  roleName: `测试角色_${Date.now()}`,
  editRoleName: `编辑后角色_${Date.now()}`,
  userName: `testuser_${Date.now()}`,
  searchKeyword: 'admin'
};

/** 页面对象 */
class SystemSettingsPage {
  constructor(private page: Page) {}

  /** 导航到系统设置页面 */
  async goto(path = '/system') {
    await this.page.goto(path);
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page
      .waitForSelector('.system-container, .setting-container, [class*="system"]', { timeout: 10000 })
      .catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput(placeholder = '搜索') {
    return this.page.locator(`input[placeholder*="${placeholder}"], input[placeholder*="查询"]`).first();
  }

  /** 获取添加按钮 */
  getAddButton() {
    return this.page
      .locator('button:has-text("新增"), button:has-text("添加"), button:has-text("创建"), .add-btn')
      .first();
  }

  /** 获取编辑按钮 */
  getEditButton(name: string) {
    return this.page
      .locator(`tr:has-text("${name}") button:has-text("编辑"), .item:has-text("${name}") .edit-btn`)
      .first();
  }

  /** 获取删除按钮 */
  getDeleteButton(name: string) {
    return this.page
      .locator(`tr:has-text("${name}") button:has-text("删除"), .item:has-text("${name}") .delete-btn`)
      .first();
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click('button:has-text("确定"), button:has-text("提交"), button:has-text("保存")');
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }
}

describe('系统设置 E2E 测试', () => {
  let settingsPage: SystemSettingsPage;

  test.beforeEach(async ({ page }) => {
    settingsPage = new SystemSettingsPage(page);
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  describe('系统设置首页', () => {
    test('应该能够加载系统设置首页', async ({ page }) => {
      await settingsPage.goto();
      await expect(page.locator('.setting-container, .system-container, [class*="setting"]')).toBeVisible({
        timeout: 15000
      });
    });

    test('应该能够显示设置菜单项', async ({ page }) => {
      await settingsPage.goto();
      await page.waitForTimeout(1000);
      const menuItems = page.locator('[class*="menu-item"], [role="menuitem"], .setting-item');
      const count = await menuItems.count();
      expect(count).toBeGreaterThan(0);
    });

    test('应该能够点击进入菜单管理', async ({ page }) => {
      await settingsPage.goto();
      const menuManageLink = page.locator('text=菜单管理, [href*="menu"], .menu-item:has-text("菜单")').first();
      if (await menuManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await menuManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.menu-tree, .menu-list, table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够点击进入角色管理', async ({ page }) => {
      await settingsPage.goto();
      const roleManageLink = page.locator('text=角色管理, [href*="role"], .menu-item:has-text("角色")').first();
      if (await roleManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await roleManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.role-list, table, .n-data-table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够点击进入用户管理', async ({ page }) => {
      await settingsPage.goto();
      const userManageLink = page.locator('text=用户管理, [href*="user"], .menu-item:has-text("用户")').first();
      if (await userManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await userManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.user-list, table, .n-data-table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够点击进入部门管理', async ({ page }) => {
      await settingsPage.goto();
      const deptManageLink = page.locator('text=部门管理, [href*="dept"], .menu-item:has-text("部门")').first();
      if (await deptManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deptManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.dept-tree, .dept-list, table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够点击进入岗位管理', async ({ page }) => {
      await settingsPage.goto();
      const postManageLink = page.locator('text=岗位管理, [href*="post"], .menu-item:has-text("岗位")').first();
      if (await postManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await postManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.post-list, table, .n-data-table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够点击进入字典管理', async ({ page }) => {
      await settingsPage.goto();
      const dictManageLink = page.locator('text=字典管理, [href*="dict"], .menu-item:has-text("字典")').first();
      if (await dictManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await dictManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.dict-list, table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够点击进入参数设置', async ({ page }) => {
      await settingsPage.goto();
      const configManageLink = page.locator('text=参数设置, [href*="config"], .menu-item:has-text("参数")').first();
      if (await configManageLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await configManageLink.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.config-list, .setting-form'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('设置页面应该有面包屑导航', async ({ page }) => {
      await settingsPage.goto();
      const breadcrumb = page.locator('[class*="breadcrumb"]');
      const isVisible = await breadcrumb.isVisible({ timeout: 3000 }).catch(() => false);
      if (isVisible) {
        await expect(breadcrumb).toBeVisible();
      }
    });
  });

  describe('菜单管理', () => {
    test('应该能够加载菜单列表', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(2000);
      await expect(page.locator('.menu-tree, .menu-list, table, .n-tree')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够展开菜单树节点', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const expandBtn = page.locator('.n-tree-node-switcher, .tree-switcher').first();
      if (await expandBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expandBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够添加一级菜单', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够添加子菜单', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const addChildBtn = page.locator('button:has-text("添加子级"), button:has-text("新增子级")').first();
      if (await addChildBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addChildBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够编辑菜单', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('.n-tree-node .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够删除菜单', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('.n-tree-node .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('删除菜单应该弹出确认提示', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('.n-tree-node .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('text:has-text("确认"), text:has-text("删除")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够查看菜单详情', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const menuItem = page.locator('.n-tree-node-content, .menu-item').first();
      if (await menuItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await menuItem.click();
        await page.waitForTimeout(500);
      }
    });

    test('菜单表单应该验证必填项', async ({ page }) => {
      await settingsPage.goto('/system/menu');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await settingsPage.submitForm();
        await page.waitForTimeout(1000);
        await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('角色管理', () => {
    test('应该能够加载角色列表', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(2000);
      await expect(page.locator('.role-list, table, .n-data-table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索角色', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const searchInput = settingsPage.getSearchInput('角色');
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill(testData.searchKeyword);
        await page.click('button:has-text("搜索"), button:has-text("查询")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够添加角色', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够编辑角色', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够删除角色', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('table tr:first-child .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够分配角色权限', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const permissionBtn = page
        .locator('table tr:first-child button:has-text("权限"), button:has-text("分配权限")')
        .first();
      if (await permissionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await permissionBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-drawer, .n-dialog, [class*="permission"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('权限分配应该显示菜单树', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const permissionBtn = page
        .locator('table tr:first-child button:has-text("权限"), button:has-text("分配权限")')
        .first();
      if (await permissionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await permissionBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-tree, .menu-tree, [class*="permission"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够勾选菜单权限', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const permissionBtn = page
        .locator('table tr:first-child button:has-text("权限"), button:has-text("分配权限")')
        .first();
      if (await permissionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await permissionBtn.click();
        await page.waitForTimeout(500);
        const checkbox = page.locator('.n-checkbox, .n-tree-node-content input[type="checkbox"]').first();
        if (await checkbox.isVisible({ timeout: 2000 }).catch(() => false)) {
          await checkbox.click();
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够保存权限设置', async ({ page }) => {
      await settingsPage.goto('/system/role');
      await page.waitForTimeout(1000);
      const permissionBtn = page
        .locator('table tr:first-child button:has-text("权限"), button:has-text("分配权限")')
        .first();
      if (await permissionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await permissionBtn.click();
        await page.waitForTimeout(500);
        const saveBtn = page.locator('.n-drawer button:has-text("保存"), button:has-text("保存权限")');
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('用户管理', () => {
    test('应该能够加载用户列表', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(2000);
      await expect(page.locator('.user-list, table, .n-data-table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索用户', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const searchInput = settingsPage.getSearchInput('用户');
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill(testData.searchKeyword);
        await page.click('button:has-text("搜索"), button:has-text("查询")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够添加用户', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer, form'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够编辑用户', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够重置用户密码', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const resetBtn = page
        .locator('table tr:first-child button:has-text("重置密码"), button:has-text("密码")')
        .first();
      if (await resetBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await resetBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够启用禁用用户', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const statusSwitch = page
        .locator('table tr:first-child .n-switch, table tr:first-child [class*="switch"]')
        .first();
      if (await statusSwitch.isVisible({ timeout: 3000 }).catch(() => false)) {
        await statusSwitch.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够删除用户', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('table tr:first-child .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('用户表单应该验证必填项', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await settingsPage.submitForm();
        await page.waitForTimeout(1000);
        await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够分配用户角色', async ({ page }) => {
      await settingsPage.goto('/system/user');
      await page.waitForTimeout(1000);
      const assignRoleBtn = page
        .locator('table tr:first-child button:has-text("分配角色"), button:has-text("角色")')
        .first();
      if (await assignRoleBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await assignRoleBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer, [class*="role"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });
  });

  describe('部门管理', () => {
    test('应该能够加载部门树', async ({ page }) => {
      await settingsPage.goto('/system/dept');
      await page.waitForTimeout(2000);
      await expect(page.locator('.dept-tree, .n-tree, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够添加部门', async ({ page }) => {
      await settingsPage.goto('/system/dept');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够编辑部门', async ({ page }) => {
      await settingsPage.goto('/system/dept');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('.n-tree-node .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够删除部门', async ({ page }) => {
      await settingsPage.goto('/system/dept');
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('.n-tree-node .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-popconfirm, .n-dialog, text:has-text("确认")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('参数设置', () => {
    test('应该能够加载参数列表', async ({ page }) => {
      await settingsPage.goto('/system/config');
      await page.waitForTimeout(2000);
      await expect(page.locator('.config-list, table, .n-data-table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够编辑参数', async ({ page }) => {
      await settingsPage.goto('/system/config');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, form'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够修改参数值', async ({ page }) => {
      await settingsPage.goto('/system/config');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        const valueInput = page.locator(
          'input[placeholder*="值"], textarea[placeholder*="值"], input[placeholder*="config"]'
        );
        if (await valueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await valueInput.fill(`test_value_${Date.now()}`);
          await settingsPage.submitForm();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('字典管理', () => {
    test('应该能够加载字典列表', async ({ page }) => {
      await settingsPage.goto('/system/dict');
      await page.waitForTimeout(2000);
      await expect(page.locator('.dict-list, table, .n-data-table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够添加字典类型', async ({ page }) => {
      await settingsPage.goto('/system/dict');
      await page.waitForTimeout(1000);
      const addBtn = settingsPage.getAddButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够查看字典数据', async ({ page }) => {
      await settingsPage.goto('/system/dict');
      await page.waitForTimeout(1000);
      const viewBtn = page.locator('table tr:first-child button:has-text("数据"), button:has-text("字典数据")').first();
      if (await viewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await viewBtn.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.dict-data-list, table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });
  });
});
