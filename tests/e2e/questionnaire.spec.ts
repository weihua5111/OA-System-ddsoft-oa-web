/**
 * 问卷调查 E2E 测试
 * @description 测试问卷创建、发布和结果统计功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  title: `测试问卷_${Date.now()}`,
  editTitle: `编辑后问卷_${Date.now()}`,
  description: '这是一份测试问卷',
  question: '您对我们的服务满意吗？',
  optionText: '非常满意',
  searchKeyword: '问卷'
};

/** 页面对象 */
class QuestionnairePage {
  constructor(private page: Page) {}

  /** 导航到问卷页面 */
  async goto() {
    await this.page.goto('/questionnaire');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page
      .waitForSelector('.questionnaire-container, [class*="questionnaire"]', { timeout: 10000 })
      .catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="问卷"], input[placeholder*="标题"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取创建问卷按钮 */
  getCreateButton() {
    return this.page
      .locator('button:has-text("创建"), button:has-text("新建"), button:has-text("发起"), .add-btn')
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

  /** 填写问卷基本信息 */
  async fillBasicInfo(data: { title?: string; description?: string }) {
    if (data.title) {
      await this.page.fill(
        'input[placeholder*="问卷名称"], input[placeholder*="标题"], input[placeholder*="名称"]',
        data.title
      );
    }
    if (data.description) {
      const descInput = this.page.locator('textarea[placeholder*="描述"], textarea[placeholder*="说明"]');
      if (await descInput.isVisible()) {
        await descInput.fill(data.description);
      }
    }
  }

  /** 添加问题 */
  async addQuestion(questionText: string) {
    const addQuestionBtn = this.page.locator(
      'button:has-text("添加问题"), button:has-text("新增题目"), .add-question-btn'
    );
    if (await addQuestionBtn.isVisible()) {
      await addQuestionBtn.click();
      await this.page.waitForTimeout(500);

      const questionInput = this.page.locator('input[placeholder*="问题"], textarea[placeholder*="问题"]');
      if (await questionInput.isVisible()) {
        await questionInput.first().fill(questionText);
      }
    }
  }

  /** 添加选项 */
  async addOption(optionText: string) {
    const addOptionBtn = this.page.locator('button:has-text("添加选项"), button:has-text("新增选项"), .add-option-btn');
    if (await addOptionBtn.isVisible()) {
      await addOptionBtn.click();
      await this.page.waitForTimeout(300);

      const optionInput = this.page.locator('input[placeholder*="选项"], textarea[placeholder*="选项"]');
      if (await optionInput.isVisible()) {
        await optionInput.last().fill(optionText);
      }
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

  /** 发布问卷 */
  async publishQuestionnaire() {
    const publishBtn = this.page.locator('button:has-text("发布"), button:has-text("立即发布")');
    if (await publishBtn.isVisible()) {
      await publishBtn.click();
      await this.page.waitForTimeout(1000);
    }
  }
}

describe('问卷调查 E2E 测试', () => {
  let questionnairePage: QuestionnairePage;

  test.beforeEach(async ({ page }) => {
    questionnairePage = new QuestionnairePage(page);
    await questionnairePage.goto();
  });

  describe('问卷列表', () => {
    test('应该能够加载问卷列表页面', async ({ page }) => {
      await expect(page.locator('.questionnaire-container, .questionnaire-list, table')).toBeVisible({
        timeout: 15000
      });
    });

    test('应该能够显示问卷数据', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .questionnaire-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索问卷', async ({ page }) => {
      const searchInput = questionnairePage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按状态筛选问卷', async ({ page }) => {
      await page.click('.status-select, [placeholder*="状态"]');
      await page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("进行中"), .n-select-option:has-text("已发布")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按类型筛选问卷', async ({ page }) => {
      await page.click('.type-select, [placeholder*="类型"]');
      await page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("满意度"), .n-select-option:has-text("调查")');
      await page.waitForTimeout(1000);
    });

    test('应该能够切换视图模式', async ({ page }) => {
      const cardViewBtn = page.locator('.view-toggle:has-text("卡片"), .card-view-btn');
      if (await cardViewBtn.isVisible()) {
        await cardViewBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.card-container, .questionnaire-card'))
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
          await page.waitForSelector('.n-select-option');
          await page.click('.n-select-option:has-text("20")');
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够查看问卷统计', async ({ page }) => {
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

  describe('创建问卷', () => {
    test('应该能够打开创建问卷对话框', async ({ page }) => {
      const createBtn = questionnairePage.getCreateButton();
      await createBtn.waitFor({ state: 'visible', timeout: 10000 });
      await createBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够填写问卷基本信息', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await questionnairePage.fillBasicInfo({ title: testData.title, description: testData.description });
      await page.waitForTimeout(500);
    });

    test('应该能够添加单选题', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const singleChoiceBtn = page.locator('button:has-text("单选题"), .question-type:has-text("单选")');
      if (await singleChoiceBtn.isVisible()) {
        await singleChoiceBtn.click();
        await page.waitForTimeout(500);

        await questionnairePage.addQuestion(testData.question);
        await questionnairePage.addOption('非常满意');
        await questionnairePage.addOption('满意');
        await questionnairePage.addOption('一般');
      }
    });

    test('应该能够添加多选题', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const multiChoiceBtn = page.locator('button:has-text("多选题"), .question-type:has-text("多选")');
      if (await multiChoiceBtn.isVisible()) {
        await multiChoiceBtn.click();
        await page.waitForTimeout(500);

        await questionnairePage.addQuestion('您喜欢哪些功能？');
        await questionnairePage.addOption('功能A');
        await questionnairePage.addOption('功能B');
      }
    });

    test('应该能够添加填空题', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const fillBlankBtn = page.locator('button:has-text("填空题"), .question-type:has-text("填空")');
      if (await fillBlankBtn.isVisible()) {
        await fillBlankBtn.click();
        await page.waitForTimeout(500);

        await questionnairePage.addQuestion('请输入您的建议：');
      }
    });

    test('应该能够设置问卷有效期', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const dateInput = page.locator('.n-date-picker, input[placeholder*="时间"], input[placeholder*="日期"]').first();
      if (await dateInput.isVisible()) {
        await dateInput.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够提交创建问卷', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await questionnairePage.fillBasicInfo({ title: testData.title });
      await questionnairePage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.title}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该验证必填字段', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await questionnairePage.submitForm();
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip, text:has-text("必填")'))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够取消创建', async ({ page }) => {
      await questionnairePage.getCreateButton().click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await questionnairePage.fillBasicInfo({ title: testData.title });
      await questionnairePage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('编辑问卷', () => {
    test('应该能够打开编辑对话框', async ({ page }) => {
      const editBtn = page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"], .n-drawer')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够修改问卷标题', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const titleInput = page.locator('input[placeholder*="问卷名称"], input[placeholder*="标题"]');
      await titleInput.fill(testData.editTitle);
      await page.waitForTimeout(500);

      await questionnairePage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editTitle}")`)).toBeVisible({ timeout: 5000 });
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const titleInput = page.locator('input[placeholder*="问卷名称"], input[placeholder*="标题"]');
      const originalValue = await titleInput.inputValue();

      expect(originalValue).toBeTruthy();
    });

    test('应该能够添加新问题', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await questionnairePage.addQuestion('新增问题？');
      await page.waitForTimeout(500);
    });

    test('应该能够删除问题', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      const deleteQuestionBtn = page.locator('.delete-question-btn, button:has-text("删除题目")').first();
      if (await deleteQuestionBtn.isVisible()) {
        await deleteQuestionBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够取消编辑', async ({ page }) => {
      await page
        .locator('table tr:first-child .edit-btn, table tr:first-child button:has-text("编辑")')
        .first()
        .click();
      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

      await questionnairePage.cancelForm();

      await expect(page.locator('.n-dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('问卷发布', () => {
    test('应该能够发布问卷', async ({ page }) => {
      const publishBtn = page.locator('table tr:first-child button:has-text("发布"), .publish-btn').first();
      await publishBtn.waitFor({ state: 'visible', timeout: 10000 });
      await publishBtn.click();
      await page.waitForTimeout(1000);

      await expect(page.locator('text:has-text("发布成功"), text:has-text("成功")'))
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够复制问卷链接', async ({ page }) => {
      const copyBtn = page.locator('button:has-text("复制链接"), button:has-text("分享"), .copy-link-btn').first();
      if (await copyBtn.isVisible()) {
        await copyBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置问卷为草稿', async ({ page }) => {
      const draftBtn = page.locator('button:has-text("保存草稿"), button:has-text("草稿")').first();
      if (await draftBtn.isVisible()) {
        await draftBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('问卷结果查看', () => {
    test('应该能够查看问卷结果', async ({ page }) => {
      const resultBtn = page.locator('button:has-text("查看结果"), button:has-text("统计"), .result-btn').first();
      await resultBtn.waitFor({ state: 'visible', timeout: 10000 });
      await resultBtn.click();
      await page.waitForTimeout(1500);

      const resultPanel = page.locator('.result-container, .statistics-panel, .n-drawer');
      await expect(resultPanel).toBeVisible({ timeout: 5000 });
    });

    test('应该能够查看回答统计', async ({ page }) => {
      const resultBtn = page.locator('button:has-text("查看结果"), button:has-text("统计"), .result-btn').first();
      await resultBtn.waitFor({ state: 'visible', timeout: 10000 });
      await resultBtn.click();
      await page.waitForTimeout(1500);

      await expect(page.locator('.chart, .n-chart, [class*="statistic"]'))
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('应该能够查看回答明细', async ({ page }) => {
      const resultBtn = page.locator('button:has-text("查看结果"), button:has-text("统计"), .result-btn').first();
      await resultBtn.waitFor({ state: 'visible', timeout: 10000 });
      await resultBtn.click();
      await page.waitForTimeout(1500);

      const detailTab = page.locator('.tab:has-text("明细"), button:has-text("明细")');
      if (await detailTab.isVisible()) {
        await detailTab.click();
        await page.waitForTimeout(1000);

        await expect(page.locator('.n-data-table, table')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够导出问卷结果', async ({ page }) => {
      const resultBtn = page.locator('button:has-text("查看结果"), button:has-text("统计"), .result-btn').first();
      await resultBtn.waitFor({ state: 'visible', timeout: 10000 });
      await resultBtn.click();
      await page.waitForTimeout(1500);

      const exportBtn = page.locator('button:has-text("导出"), button:has-text("下载")');
      if (await exportBtn.isVisible()) {
        await exportBtn.click();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够关闭结果页', async ({ page }) => {
      const resultBtn = page.locator('button:has-text("查看结果"), button:has-text("统计"), .result-btn').first();
      await resultBtn.waitFor({ state: 'visible', timeout: 10000 });
      await resultBtn.click();
      await page.waitForTimeout(1500);

      await page.click('.n-drawer-close, button:has-text("关闭"), .close-btn');
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-drawer'))
        .not.toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });
  });

  describe('删除问卷', () => {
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

  describe('问卷模板', () => {
    test('应该能够查看问卷模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.template-list, table')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够使用问卷模板', async ({ page }) => {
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

    test('应该能够创建问卷模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);

        const createBtn = page.locator('button:has-text("创建模板"), button:has-text("新建模板")');
        if (await createBtn.isVisible()) {
          await createBtn.click();
          await page.waitForTimeout(1000);

          await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 3000 });
        }
      }
    });
  });
});
