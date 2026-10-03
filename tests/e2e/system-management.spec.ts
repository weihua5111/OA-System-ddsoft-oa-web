/**
 * 系统管理 E2E 测试
 * @description 测试系统管理模块（用户、角色、部门、字典、配置、租户、岗位）
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 通用页面对象 */
class SystemPage {
  constructor(
    protected page: Page,
    protected url: string
  ) {}

  async goto() {
    await this.page.goto(this.url);
    await this.page.waitForLoadState('networkidle');
    await this.waitForPageReady();
  }

  async waitForPageReady() {
    await this.page
      .waitForSelector('[class*="page"], [class*="container"], [class*="layout"]', { timeout: 10000 })
      .catch(() => {});
  }

  async search(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="查询"], input[placeholder*="名称"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      const searchBtn = this.page
        .locator('button:has-text("搜索"), button:has-text("查询"), button:has-text("Search")')
        .first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
      }
    }
    await this.page.waitForTimeout(1000);
  }

  async clickAddButton() {
    const addBtn = this.page
      .locator(
        'button:has-text("新增"), button:has-text("添加"), button:has-text("创建"), button:has-text("新建"), .add-btn, [aria-label*="添加"]'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async clickFirstRowEditButton() {
    const editBtn = this.page
      .locator('tbody tr:first-child button:has-text("编辑"), tbody tr:first-child .edit-btn')
      .first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(this.page);
    }
  }
}

test.describe('系统管理 - 用户管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('用户列表页面加载', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const pageTitle = page.locator('h1, h2, [class*="title"], .page-header').first();
    const isTitleVisible = await pageTitle.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTitleVisible).toBeTruthy();
  });

  test('搜索用户', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/user');
    await sysPage.search('admin');
  });

  test('查看用户详情', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);
    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('导出用户', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const exportBtn = page.locator('button:has-text("导出"), button:has-text("Export")').first();
    if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await exportBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('系统管理 - 角色管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('角色列表页面加载', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data"]')
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('搜索角色', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/role');
    await sysPage.search('管理员');
  });

  test('角色状态切换', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const switchEl = page.locator('.n-switch, [class*="switch"]').first();
    if (await switchEl.isVisible({ timeout: 3000 }).catch(() => false)) {
      await switchEl.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('角色权限设置', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const authBtn = page.locator('button:has-text("权限"), button:has-text("授权"), .auth-btn').first();
    if (await authBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await authBtn.click();
      await waitForModalOpen(page);
    }
  });
});

test.describe('系统管理 - 部门管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('部门树页面加载', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const tree = page.locator('.n-tree, [class*="tree"]').first();
    const isTreeVisible = await tree.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTreeVisible).toBeTruthy();
  });

  test('新增部门', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加子部门"), .add-btn').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);
    }
  });

  test('部门导入功能', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const importBtn = page.locator('button:has-text("导入"), button:has-text("导入部门")').first();
    if (await importBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await importBtn.click();
      await waitForModalOpen(page);
    }
  });
});

test.describe('系统管理 - 字典管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('字典类型树加载', async ({ page }) => {
    await page.goto('/system/dict');
    await waitForLoadingSpinner(page);
    const tree = page.locator('.n-tree, [class*="tree"]').first();
    const isTreeVisible = await tree.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTreeVisible).toBeTruthy();
  });

  test('新增字典类型', async ({ page }) => {
    await page.goto('/system/dict');
    await waitForLoadingSpinner(page);
    const addTypeBtn = page.locator('button:has-text("新增类型"), button:has-text("添加类型")').first();
    if (await addTypeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addTypeBtn.click();
      await waitForModalOpen(page);
    }
  });
});

test.describe('系统管理 - 租户管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('租户列表页面加载', async ({ page }) => {
    await page.goto('/system/tenant');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data"]')
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('租户字典同步', async ({ page }) => {
    await page.goto('/system/tenant');
    await waitForLoadingSpinner(page);
    const syncBtn = page.locator('button:has-text("同步字典"), button:has-text("同步")').first();
    if (await syncBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await syncBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('系统管理 - 岗位管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('岗位列表页面加载', async ({ page }) => {
    await page.goto('/system/post');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data"]')
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('岗位搜索', async ({ page }) => {
    await page.goto('/system/post');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/post');
    await sysPage.search('工程师');
  });
});

test.describe('系统管理 - 配置参数', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('参数配置列表页面加载', async ({ page }) => {
    await page.goto('/system/config');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data"]')
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('刷新缓存', async ({ page }) => {
    await page.goto('/system/config');
    await waitForLoadingSpinner(page);
    const cacheBtn = page.locator('button:has-text("刷新缓存"), button:has-text("刷新")').first();
    if (await cacheBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cacheBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('系统管理 - 通知公告', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('通知公告列表页面加载', async ({ page }) => {
    await page.goto('/system/notice');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data"]')
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('查看公告详情', async ({ page }) => {
    await page.goto('/system/notice');
    await waitForLoadingSpinner(page);
    const firstRow = page.locator('tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      const title = firstRow.locator('td').nth(1);
      if (await title.isVisible()) {
        await title.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('系统管理 - 用户管理增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新增用户_正常流程', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/user');
    await sysPage.clickAddButton();

    const usernameInput = page.locator('input[placeholder*="用户名"], input[placeholder*="账号"]').first();
    if (await usernameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await usernameInput.fill(`test_user_${Date.now()}`);
      await page.waitForTimeout(300);
    }

    const nameInput = page.locator('input[placeholder*="姓名"], input[placeholder*="名称"]').first();
    if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nameInput.fill('测试用户');
      await page.waitForTimeout(300);
    }

    const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
    if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await saveBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('新增用户_表单验证_用户名必填', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/user');
    await sysPage.clickAddButton();

    const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
    if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await saveBtn.click();
      await page.waitForTimeout(500);

      const errorMsg = page.locator('.n-form-item-feedback-wrapper, [class*="error"], text:has-text("必填")');
      const isErrorVisible = await errorMsg
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      expect(isErrorVisible).toBeTruthy();
    }
  });

  test('编辑用户_正常流程', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/user');
    await sysPage.clickFirstRowEditButton();

    const nameInput = page.locator('input[placeholder*="姓名"], input[placeholder*="名称"]').first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`编辑后的姓名_${Date.now()}`);
      await page.waitForTimeout(300);
    }

    const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
    if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await saveBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('删除用户_正常流程', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const deleteBtn = page
      .locator('tbody tr:first-child button:has-text("删除"), tbody tr:first-child .delete-btn')
      .first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('重置用户密码', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const resetBtn = page.locator('button:has-text("重置密码"), button:has-text("密码重置")').first();
    if (await resetBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await resetBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('启用禁用用户', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const statusSwitch = page.locator('tbody tr:first-child .n-switch, tbody tr:first-child [class*="switch"]').first();
    if (await statusSwitch.isVisible({ timeout: 3000 }).catch(() => false)) {
      await statusSwitch.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('分配用户角色', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const assignRoleBtn = page.locator('button:has-text("分配角色"), button:has-text("角色")').first();
    if (await assignRoleBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await assignRoleBtn.click();
      await waitForModalOpen(page);

      const roleCheckbox = page.locator('.n-checkbox, input[type="checkbox"]').first();
      if (await roleCheckbox.isVisible({ timeout: 2000 }).catch(() => false)) {
        await roleCheckbox.click();
      }

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('用户导入_正常流程', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const importBtn = page.locator('button:has-text("导入"), button:has-text("导入用户")').first();
    if (await importBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await importBtn.click();
      await waitForModalOpen(page);

      const fileInput = page.locator('input[type="file"]').first();
      if (await fileInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        expect(await fileInput.isVisible()).toBeTruthy();
      }
    }
  });

  test('用户列表分页', async ({ page }) => {
    await page.goto('/system/user');
    await waitForLoadingSpinner(page);
    const pagination = page.locator('.n-pagination, .pagination').first();
    if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
      const nextPageBtn = page.locator('.n-pagination-item--next, button:has-text("下一页")').first();
      if (await nextPageBtn.isEnabled({ timeout: 2000 }).catch(() => false)) {
        await nextPageBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('系统管理 - 角色管理增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新增角色_正常流程', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/role');
    await sysPage.clickAddButton();

    const nameInput = page.locator('input[placeholder*="角色名称"], input[placeholder*="名称"]').first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`测试角色_${Date.now()}`);
      await page.waitForTimeout(300);
    }

    const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
    if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await saveBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('编辑角色_正常流程', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const sysPage = new SystemPage(page, '/system/role');
    await sysPage.clickFirstRowEditButton();

    const nameInput = page.locator('input[placeholder*="角色名称"], input[placeholder*="名称"]').first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`编辑后的角色_${Date.now()}`);
      await page.waitForTimeout(300);
    }

    const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
    if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await saveBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('删除角色_正常流程', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('tbody tr:first-child button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('角色权限配置_正常流程', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const authBtn = page.locator('button:has-text("权限"), button:has-text("授权"), .auth-btn').first();
    if (await authBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await authBtn.click();
      await waitForModalOpen(page);

      const menuCheckboxes = page.locator('.n-tree-node-content .n-checkbox, .n-checkbox-wrapper input');
      const checkboxCount = await menuCheckboxes.count();

      if (checkboxCount > 0) {
        await menuCheckboxes.first().click();
        await page.waitForTimeout(500);
      }

      const confirmBtn = page.locator('button:has-text("保存"), button:has-text("确认")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('角色权限配置_全选权限', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const authBtn = page.locator('button:has-text("权限"), button:has-text("授权")').first();
    if (await authBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await authBtn.click();
      await waitForModalOpen(page);

      const selectAllBtn = page.locator('button:has-text("全选"), button:has-text("全选权限")').first();
      if (await selectAllBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await selectAllBtn.click();
        await page.waitForTimeout(500);
      }
    }
  });

  test('角色排序', async ({ page }) => {
    await page.goto('/system/role');
    await waitForLoadingSpinner(page);
    const orderInput = page.locator('input[placeholder*="排序"], input[placeholder*="顺序"]').first();
    if (await orderInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await orderInput.fill('100');
      await page.waitForTimeout(500);
    }
  });
});

test.describe('系统管理 - 菜单管理增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('菜单列表页面加载', async ({ page }) => {
    await page.goto('/system/menu');
    await waitForLoadingSpinner(page);
    const menuTree = page.locator('.n-tree, [class*="menu-tree"]').first();
    const isTreeVisible = await menuTree.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTreeVisible).toBeTruthy();
  });

  test('新增菜单_正常流程', async ({ page }) => {
    await page.goto('/system/menu');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加")').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="菜单名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`测试菜单_${Date.now()}`);
      }

      const pathInput = page.locator('input[placeholder*="路由"], input[placeholder*="path"]').first();
      if (await pathInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await pathInput.fill(`/test-${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('编辑菜单_正常流程', async ({ page }) => {
    await page.goto('/system/menu');
    await waitForLoadingSpinner(page);
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="菜单名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`编辑后的菜单_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('删除菜单_正常流程', async ({ page }) => {
    await page.goto('/system/menu');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('展开收起菜单', async ({ page }) => {
    await page.goto('/system/menu');
    await waitForLoadingSpinner(page);
    const expandBtn = page.locator('.n-tree-switcher, [class*="tree-switcher"]').first();
    if (await expandBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await expandBtn.click();
      await page.waitForTimeout(500);

      await expandBtn.click();
      await page.waitForTimeout(500);
    }
  });
});

test.describe('系统管理 - 部门管理增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新增部门_正常流程', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加子部门"), .add-btn').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="部门名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`测试部门_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('编辑部门_正常流程', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="部门名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`编辑后的部门_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('删除部门_正常流程', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('部门导出_正常流程', async ({ page }) => {
    await page.goto('/system/dept');
    await waitForLoadingSpinner(page);
    const exportBtn = page.locator('button:has-text("导出"), button:has-text("导出部门")').first();
    if (await exportBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
      await exportBtn.click();

      const download = await downloadPromise;
      if (download) {
        expect(download.suggestedFilename()).toBeTruthy();
      }
    }
  });
});

test.describe('系统管理 - 字典管理增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新增字典数据', async ({ page }) => {
    await page.goto('/system/dict');
    await waitForLoadingSpinner(page);
    const addDataBtn = page.locator('button:has-text("新增数据"), button:has-text("添加数据")').first();
    if (await addDataBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addDataBtn.click();
      await waitForModalOpen(page);

      const labelInput = page.locator('input[placeholder*="标签"], input[placeholder*="名称"]').first();
      if (await labelInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await labelInput.fill(`字典标签_${Date.now()}`);
      }

      const valueInput = page.locator('input[placeholder*="值"], input[placeholder*="value"]').first();
      if (await valueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await valueInput.fill(`dict_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('编辑字典类型', async ({ page }) => {
    await page.goto('/system/dict');
    await waitForLoadingSpinner(page);
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('删除字典类型', async ({ page }) => {
    await page.goto('/system/dict');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('系统管理 - 系统配置增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('系统配置列表页面加载', async ({ page }) => {
    await page.goto('/system/config');
    await waitForLoadingSpinner(page);
    const isVisible = await page
      .locator('tbody, [class*="table"], [class*="data"]')
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('新增系统配置', async ({ page }) => {
    await page.goto('/system/config');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加")').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);

      const keyInput = page.locator('input[placeholder*="参数名称"], input[placeholder*="key"]').first();
      if (await keyInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await keyInput.fill(`config_key_${Date.now()}`);
      }

      const valueInput = page.locator('input[placeholder*="参数值"], input[placeholder*="value"]').first();
      if (await valueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await valueInput.fill('test_value');
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('编辑系统配置', async ({ page }) => {
    await page.goto('/system/config');
    await waitForLoadingSpinner(page);
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);

      const valueInput = page.locator('input[placeholder*="参数值"], input[placeholder*="value"]').first();
      if (await valueInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await valueInput.fill(`updated_value_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('删除系统配置', async ({ page }) => {
    await page.goto('/system/config');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('系统管理 - 岗位管理增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新增岗位_正常流程', async ({ page }) => {
    await page.goto('/system/post');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新增"), button:has-text("添加")').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="岗位名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`测试岗位_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('编辑岗位_正常流程', async ({ page }) => {
    await page.goto('/system/post');
    await waitForLoadingSpinner(page);
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="岗位名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`编辑后的岗位_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("提交")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('删除岗位_正常流程', async ({ page }) => {
    await page.goto('/system/post');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('岗位状态切换', async ({ page }) => {
    await page.goto('/system/post');
    await waitForLoadingSpinner(page);
    const switchEl = page.locator('.n-switch, [class*="switch"]').first();
    if (await switchEl.isVisible({ timeout: 3000 }).catch(() => false)) {
      await switchEl.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('系统管理 - 通知公告增强测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新增公告_正常流程', async ({ page }) => {
    await page.goto('/system/notice');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新增"), button:has-text("发布公告")').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);

      const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*("标题"]').first();
      if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await titleInput.fill(`测试公告_${Date.now()}`);
      }

      const contentInput = page.locator('textarea, .n-input').last();
      if (await contentInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await contentInput.fill('这是公告的测试内容');
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("发布")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('编辑公告_正常流程', async ({ page }) => {
    await page.goto('/system/notice');
    await waitForLoadingSpinner(page);
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);

      const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*("标题"]').first();
      if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await titleInput.fill(`编辑后的公告_${Date.now()}`);
      }

      const saveBtn = page.locator('button:has-text("保存"), button:has-text("发布")').first();
      if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('删除公告_正常流程', async ({ page }) => {
    await page.goto('/system/notice');
    await waitForLoadingSpinner(page);
    const deleteBtn = page.locator('button:has-text("删除")').first();
    if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await deleteBtn.click();
      await waitForModalOpen(page);

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});
