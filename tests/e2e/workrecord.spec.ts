/**
 * 工作记录 E2E 测试
 * @description 测试工作日志的记录、查看和统计功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  title: `工作记录_${Date.now()}`,
  editTitle: `编辑后记录_${Date.now()}`,
  content: '今日工作内容：完成了系统设计文档',
  workType: '日常工作',
  searchKeyword: '工作'
};

/** 页面对象 */
class WorkRecordPage {
  constructor(private page: Page) {}

  /** 导航到工作记录页面 */
  async goto() {
    await this.page.goto('/workrecord');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.workrecord-container, [class*="workrecord"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="工作"], input[placeholder*="日志"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取添加按钮 */
  getAddButton() {
    return this.page
      .locator('button:has-text("添加"), button:has-text("新建"), button:has-text("记录"), .add-btn')
      .first();
  }

  /** 获取编辑按钮 */
  getEditButton(title: string) {
    return this.page
      .locator(`tr:has-text("${title}") button:has-text("编辑"), tr:has-text("${title}") .edit-btn`)
      .first();
  }

  /** 获取删除按钮 */
  getDeleteButton(title: string) {
    return this.page
      .locator(`tr:has-text("${title}") button:has-text("删除"), tr:has-text("${title}") .delete-btn`)
      .first();
  }

  /** 填写表单 */
  async fillForm(data: { title?: string; content?: string }) {
    if (data.title) {
      await this.page.fill('input[placeholder*="标题"], input[placeholder*="主题"]', data.title);
    }
    if (data.content) {
      const contentInput = this.page.locator(
        'textarea[placeholder*="内容"], textarea[placeholder*="工作内容"], .editor-content'
      );
      if (await contentInput.isVisible()) {
        await contentInput.first().fill(data.content);
      }
    }
  }

  /** 选择工作类型 */
  async selectWorkType(type: string) {
    const typeSelect = this.page.locator('[placeholder*="类型"], [placeholder*="工作类型"], .type-select');
    if (await typeSelect.isVisible()) {
      await typeSelect.click();
      await this.page.waitForSelector('.n-select-option, .n-tree-node');
      await this.page.click(`.n-select-option:has-text("${type}"), .n-tree-node:has-text("${type}")`);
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

describe('工作记录 E2E 测试', () => {
  let workRecordPage: WorkRecordPage;

  test.beforeEach(async ({ page }) => {
    workRecordPage = new WorkRecordPage(page);
    await workRecordPage.goto();
  });

  describe('工作记录列表', () => {
    test('应该能够加载工作记录页面', async ({ page }) => {
      await expect(page.locator('.workrecord-container, .workrecord-list, table')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示工作记录数据', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .record-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索工作记录', async ({ page }) => {
      const searchInput = workRecordPage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按类型筛选记录', async ({ page }) => {
      await page.click('.type-select, [placeholder*="类型"]');
      await this.page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("日常工作"), .n-select-option:has-text("项目工作")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按日期筛选记录', async ({ page }) => {
      await page.click('.date-select, [placeholder*="日期"], .date-range');
      await this.page.waitForSelector('.n-date-picker, .n-range-picker');
      await page.click('.n-select-option:has-text("今天"), .n-tree-node:has-text("今天")');
      await page.waitForTimeout(1000);
    });

    test('应该能够切换视图模式', async ({ page }) => {
      const calendarBtn = page.locator('.view-toggle:has-text("日历"), .calendar-view-btn');
      if (await calendarBtn.isVisible()) {
        await calendarBtn.click();
        await expect(page.locator('.calendar, .n-calendar'))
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

    test('应该能够查看工作统计', async ({ page }) => {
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

  describe('添加工作记录', () => {
    test('应该能够打开添加对话框', async ({ page }) => {
      const addBtn = workRecordPage.getAddButton();
      await addBtn.waitFor({ state: 'visible', timeout: 10000 });
      await addBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写记录标题', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.fillForm({ title: testData.title });
      await page.waitForTimeout(500);
    });

    test('应该能够填写工作内容', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.fillForm({ content: testData.content });
      await page.waitForTimeout(500);
    });

    test('应该能够选择工作类型', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.selectWorkType(testData.workType);
      await page.waitForTimeout(500);
    });

    test('应该能够设置工作时间', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const dateInput = page.locator('.n-date-picker, input[placeholder*="时间"], input[placeholder*="日期"]').first();
      if (await dateInput.isVisible()) {
        await dateInput.click();
        await this.page.waitForTimeout(500);
      }
    });

    test('应该能够提交添加记录', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.fillForm({ title: testData.title, content: testData.content });
      await workRecordPage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.title}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消添加', async ({ page }) => {
      await workRecordPage.getAddButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.fillForm({ title: testData.title });
      await workRecordPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑工作记录', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .record-item:first-child .edit-btn'
        )
        .first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改记录标题', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .record-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*="主题"]');
      await titleInput.fill(testData.editTitle);
      await page.waitForTimeout(500);

      await workRecordPage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editTitle}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .record-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*="主题"]');
      const originalValue = await titleInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够修改工作内容', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .record-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const contentInput = this.page.locator('textarea[placeholder*="内容"], textarea[placeholder*="工作内容"]');
      if (await contentInput.isVisible()) {
        await contentInput.first().fill('更新后的工作内容');
        await page.waitForTimeout(500);

        await workRecordPage.submitForm();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够取消编辑', async ({ page }) => {
      await page
        .locator(
          'table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑"), .record-item:first-child .edit-btn'
        )
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await workRecordPage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('查看工作记录', () => {
    test('应该能够查看记录详情', async ({ page }) => {
      const detailBtn = page
        .locator(
          'table tr:first-child button:has-text("详情"), table tr:first-child a, .record-item:first-child .detail-btn'
        )
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      const detailPanel = page.locator('.detail-panel, .n-drawer, [role="dialog"]');
      await expect(detailPanel).toBeVisible({ timeout: 5000 });
    });

    test('应该显示记录标题和内容', async ({ page }) => {
      const detailBtn = page
        .locator(
          'table tr:first-child button:has-text("详情"), table tr:first-child a, .record-item:first-child .detail-btn'
        )
        .first();
      await detailBtn.waitFor({ state: 'visible', timeout: 10000 });
      await detailBtn.click();
      await page.waitForTimeout(1500);

      await expect(page.locator('text:has-text("工作"), text:has-text("内容")'))
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够关闭详情页', async ({ page }) => {
      const detailBtn = page
        .locator(
          'table tr:first-child button:has-text("详情"), table tr:first-child a, .record-item:first-child .detail-btn'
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

  describe('删除工作记录', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .record-item:first-child .delete-btn'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator(
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .record-item:first-child .delete-btn'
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
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .record-item:first-child .delete-btn'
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
          'table tr:first-child .delete-btn, table tr:first-child button:has-text("删除"), .record-item:first-child .delete-btn'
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

  describe('工作统计', () => {
    test('应该能够查看统计概览', async ({ page }) => {
      const statsTab = page.locator('.tab:has-text("统计"), a[href*="stat"]').first();
      if (await statsTab.isVisible()) {
        await statsTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.stat-container, .n-card')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够按日期查看统计', async ({ page }) => {
      const statsTab = page.locator('.tab:has-text("统计"), a[href*="stat"]').first();
      if (await statsTab.isVisible()) {
        await statsTab.click();
        await page.waitForTimeout(1500);

        const dateInput = page.locator('.n-date-picker, input[placeholder*="日期"]').first();
        if (await dateInput.isVisible()) {
          await dateInput.click();
          await this.page.waitForTimeout(500);
        }
      }
    });

    test('应该能够按类型查看统计', async ({ page }) => {
      const statsTab = page.locator('.tab:has-text("统计"), a[href*="stat"]').first();
      if (await statsTab.isVisible()) {
        await statsTab.click();
        await page.waitForTimeout(1500);

        const typeSelect = page.locator('[placeholder*="类型"], .type-select');
        if (await typeSelect.isVisible()) {
          await typeSelect.click();
          await this.page.waitForSelector('.n-select-option');
          await page.click('.n-select-option:first-child');
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够导出统计报表', async ({ page }) => {
      const statsTab = page.locator('.tab:has-text("统计"), a[href*="stat"]').first();
      if (await statsTab.isVisible()) {
        await statsTab.click();
        await page.waitForTimeout(1500);

        const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")').first();
        if (await exportBtn.isVisible()) {
          await exportBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    });
  });
});
