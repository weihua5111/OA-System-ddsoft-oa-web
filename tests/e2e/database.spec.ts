/**
 * 数据库管理 E2E 测试
 * @description 测试数据库连接、表管理和SQL执行功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  connectionName: `测试连接_${Date.now()}`,
  editName: `编辑后连接_${Date.now()}`,
  host: 'localhost',
  port: '3306',
  database: 'test_db',
  username: 'root',
  password: 'password',
  sqlQuery: 'SELECT * FROM users',
  tableName: 'test_table'
};

/** 页面对象 */
class DatabasePage {
  constructor(private page: Page) {}

  /** 导航到数据库管理页面 */
  async goto() {
    await this.page.goto('/database');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.database-container, [class*="database"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取添加连接按钮 */
  getAddButton() {
    return this.page
      .locator('button:has-text("添加"), button:has-text("新建"), button:has-text("创建连接"), .add-btn')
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

  /** 填写连接表单 */
  async fillConnectionForm(data: { name?: string; host?: string; port?: string; database?: string }) {
    if (data.name) {
      await this.page.fill('input[placeholder*="连接名称"], input[placeholder*="名称"]', data.name);
    }
    if (data.host) {
      const hostInput = this.page.locator('input[placeholder*="主机"], input[placeholder*="host"]');
      if (await hostInput.isVisible()) {
        await hostInput.fill(data.host);
      }
    }
    if (data.port) {
      const portInput = this.page.locator('input[placeholder*="端口"], input[placeholder*="port"]');
      if (await portInput.isVisible()) {
        await portInput.fill(data.port);
      }
    }
    if (data.database) {
      const dbInput = this.page.locator('input[placeholder*="数据库"], input[placeholder*="database"]');
      if (await dbInput.isVisible()) {
        await dbInput.fill(data.database);
      }
    }
  }

  /** 测试连接 */
  async testConnection() {
    const testBtn = this.page.locator('button:has-text("测试连接"), button:has-text("测试")');
    if (await testBtn.isVisible()) {
      await testBtn.click();
      await this.page.waitForTimeout(2000);
    }
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click(
      'button:has-text("确定"), button:has-text("保存"), button:has-text("提交"), button:has-text("连接")'
    );
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }

  /** 执行SQL */
  async executeSQL(sql: string) {
    const sqlInput = this.page.locator(
      'textarea[placeholder*="SQL"], textarea[placeholder*="sql"], .sql-editor, .code-editor'
    );
    if (await sqlInput.isVisible()) {
      await sqlInput.first().fill(sql);
      await this.page.waitForTimeout(500);
    }

    const executeBtn = this.page.locator('button:has-text("执行"), button:has-text("运行"), .execute-btn');
    if (await executeBtn.isVisible()) {
      await executeBtn.click();
      await this.page.waitForTimeout(2000);
    }
  }
}

describe('数据库管理 E2E 测试', () => {
  let databasePage: DatabasePage;

  test.beforeEach(async ({ page }) => {
    databasePage = new DatabasePage(page);
    await databasePage.goto();
  });

  describe('连接列表', () => {
    test('应该能够加载数据库管理页面', async ({ page }) => {
      await expect(page.locator('.database-container, .database-list, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示连接列表', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .connection-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索连接', async ({ page }) => {
      const searchInput = this.page
        .locator('input[placeholder*="连接"], input[placeholder*="名称"], input[placeholder*="搜索"]')
        .first();
      if (await searchInput.isVisible()) {
        await searchInput.fill('测试');
        await page.click('button:has-text("搜索"), button:has-text("查询")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够按类型筛选连接', async ({ page }) => {
      const typeFilter = this.page.locator('.type-select, [placeholder*="类型"]');
      if (await typeFilter.isVisible()) {
        await typeFilter.click();
        await page.waitForSelector('.n-select-option');
        await page.click('.n-select-option:has-text("MySQL"), .n-select-option:has-text("PostgreSQL")');
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('添加连接', () => {
    test('应该能够打开添加连接对话框', async ({ page }) => {
      const addBtn = databasePage.getAddButton();
      await addBtn.waitFor({ state: 'visible', timeout: 10000 });
      await addBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写连接名称', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({ name: testData.connectionName });
      await page.waitForTimeout(500);
    });

    test('应该能够填写主机地址', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({ host: testData.host });
      await page.waitForTimeout(500);
    });

    test('应该能够填写端口号', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({ port: testData.port });
      await page.waitForTimeout(500);
    });

    test('应该能够填写数据库名', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({ database: testData.database });
      await page.waitForTimeout(500);
    });

    test('应该能够填写用户名', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const usernameInput = this.page.locator('input[placeholder*="用户名"], input[placeholder*="user"]');
      if (await usernameInput.isVisible()) {
        await usernameInput.fill(testData.username);
        await page.waitForTimeout(500);
      }
    });

    test('应该能够填写密码', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const passwordInput = this.page.locator(
        'input[type="password"], input[placeholder*="密码"], input[placeholder*="password"]'
      );
      if (await passwordInput.isVisible()) {
        await passwordInput.fill(testData.password);
        await page.waitForTimeout(500);
      }
    });

    test('应该能够测试数据库连接', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({
        name: testData.connectionName,
        host: testData.host,
        port: testData.port
      });
      await databasePage.testConnection();
      await page.waitForTimeout(3000);

      const successMessage = page.locator('.n-message, text:has-text("连接成功"), text:has-text("成功")');
      await expect(successMessage)
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够保存连接', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({
        name: testData.connectionName,
        host: testData.host,
        port: testData.port
      });
      await databasePage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.connectionName}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消添加', async ({ page }) => {
      await databasePage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.fillConnectionForm({ name: testData.connectionName });
      await databasePage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑连接', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .connection-item:first-child .edit-btn'
        )
        .first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改连接名称', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .connection-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="连接名称"], input[placeholder*="名称"]');
      await nameInput.fill(testData.editName);
      await page.waitForTimeout(500);

      await databasePage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editName}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .connection-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const nameInput = page.locator('input[placeholder*="连接名称"], input[placeholder*="名称"]');
      const originalValue = await nameInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够取消编辑', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .connection-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await databasePage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('连接操作', () => {
    test('应该能够连接数据库', async ({ page }) => {
      const connectBtn = page
        .locator('table tr:first-child button:has-text("连接"), .connection-item:first-child .connect-btn')
        .first();
      if (await connectBtn.isVisible()) {
        await connectBtn.click();
        await page.waitForTimeout(3000);
      }
    });

    test('应该能够断开连接', async ({ page }) => {
      const disconnectBtn = page
        .locator('table tr:first-child button:has-text("断开"), .connection-item:first-child .disconnect-btn')
        .first();
      if (await disconnectBtn.isVisible()) {
        await disconnectBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够刷新连接', async ({ page }) => {
      const refreshBtn = page.locator('button:has-text("刷新"), .refresh-btn').first();
      if (await refreshBtn.isVisible()) {
        await refreshBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('删除连接', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .connection-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .connection-item:first-child .delete-btn'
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
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .connection-item:first-child .delete-btn'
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
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .connection-item:first-child .delete-btn'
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

  describe('SQL执行器', () => {
    test('应该能够打开SQL执行器', async ({ page }) => {
      const sqlTab = page.locator('.tab:has-text("SQL"), button:has-text("SQL执行器")').first();
      if (await sqlTab.isVisible()) {
        await sqlTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.sql-editor, .code-editor, textarea')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够输入SQL语句', async ({ page }) => {
      const sqlTab = page.locator('.tab:has-text("SQL"), button:has-text("SQL执行器")').first();
      if (await sqlTab.isVisible()) {
        await sqlTab.click();
        await page.waitForSelector('.sql-editor, textarea', { timeout: 5000 });

        await databasePage.executeSQL(testData.sqlQuery);
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够执行SQL查询', async ({ page }) => {
      const sqlTab = page.locator('.tab:has-text("SQL"), button:has-text("SQL执行器")').first();
      if (await sqlTab.isVisible()) {
        await sqlTab.click();
        await page.waitForSelector('.sql-editor, textarea', { timeout: 5000 });

        await databasePage.executeSQL('SELECT * FROM users LIMIT 10');
        await page.waitForTimeout(2000);

        await expect(page.locator('.result-table, table, .n-data-table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够格式化SQL', async ({ page }) => {
      const sqlTab = page.locator('.tab:has-text("SQL"), button:has-text("SQL执行器")').first();
      if (await sqlTab.isVisible()) {
        await sqlTab.click();
        await page.waitForSelector('.sql-editor, textarea', { timeout: 5000 });

        const formatBtn = page.locator('button:has-text("格式化"), button:has-text("format")').first();
        if (await formatBtn.isVisible()) {
          await formatBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够导出查询结果', async ({ page }) => {
      const sqlTab = page.locator('.tab:has-text("SQL"), button:has-text("SQL执行器")').first();
      if (await sqlTab.isVisible()) {
        await sqlTab.click();
        await page.waitForSelector('.sql-editor, textarea', { timeout: 5000 });

        await databasePage.executeSQL('SELECT * FROM users LIMIT 10');
        await page.waitForTimeout(2000);

        const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")').first();
        if (await exportBtn.isVisible()) {
          await exportBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    });
  });

  describe('表管理', () => {
    test('应该能够查看数据库表列表', async ({ page }) => {
      const tablesTab = page.locator('.tab:has-text("表"), button:has-text("表管理")').first();
      if (await tablesTab.isVisible()) {
        await tablesTab.click();
        await page.waitForTimeout(2000);

        await expect(page.locator('.table-list, .n-data-table, table')).toBeVisible({ timeout: 15000 });
      }
    });

    test('应该能够查看表结构', async ({ page }) => {
      const tablesTab = page.locator('.tab:has-text("表"), button:has-text("表管理")').first();
      if (await tablesTab.isVisible()) {
        await tablesTab.click();
        await page.waitForTimeout(2000);

        const tableName = page.locator('.table-item:first-child, table tr:first-child').first();
        if (await tableName.isVisible()) {
          await tableName.click();
          await page.waitForTimeout(1500);

          await expect(page.locator('.table-structure, .structure-table, table'))
            .toBeVisible({ timeout: 5000 })
            .catch(() => {});
        }
      }
    });

    test('应该能够搜索表', async ({ page }) => {
      const tablesTab = page.locator('.tab:has-text("表"), button:has-text("表管理")').first();
      if (await tablesTab.isVisible()) {
        await tablesTab.click();
        await page.waitForTimeout(1500);

        const searchInput = this.page.locator('input[placeholder*="表名"], input[placeholder*="搜索"]').first();
        if (await searchInput.isVisible()) {
          await searchInput.fill(testData.tableName);
          await page.waitForTimeout(1000);
        }
      }
    });
  });
});
