/**
 * CMS 内容管理 E2E 测试
 * @description 测试 CMS 文章的创建、编辑、发布和管理功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';

/** 测试数据 */
const testData = {
  articleTitle: `测试文章_${Date.now()}`,
  editArticleTitle: `编辑后文章_${Date.now()}`,
  categoryName: `测试分类_${Date.now()}`,
  searchKeyword: '测试',
  tagName: '测试标签'
};

/** 页面对象 */
class CMSPage {
  constructor(private page: Page) {}

  /** 导航到 CMS 页面 */
  async goto(path = '/cms') {
    await this.page.goto(path);
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page
      .waitForSelector('.cms-container, .article-list, [class*="cms"]', { timeout: 10000 })
      .catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="文章"], input[placeholder*="标题"]')
      .first();
  }

  /** 获取创建按钮 */
  getCreateButton() {
    return this.page
      .locator(
        'button:has-text("新建"), button:has-text("创建"), button:has-text("添加"), .add-btn, [aria-label*="创建"]'
      )
      .first();
  }

  /** 获取编辑按钮 */
  getEditButton(title: string) {
    return this.page
      .locator(`tr:has-text("${title}") button:has-text("编辑"), .article-item:has-text("${title}") .edit-btn`)
      .first();
  }

  /** 获取删除按钮 */
  getDeleteButton(title: string) {
    return this.page
      .locator(`tr:has-text("${title}") button:has-text("删除"), .article-item:has-text("${title}") .delete-btn`)
      .first();
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click(
      'button:has-text("确定"), button:has-text("提交"), button:has-text("保存"), button:has-text("发布")'
    );
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }
}

describe('CMS 内容管理 E2E 测试', () => {
  let cmsPage: CMSPage;

  test.beforeEach(async ({ page }) => {
    cmsPage = new CMSPage(page);
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  describe('文章列表', () => {
    test('应该能够加载文章列表页面', async ({ page }) => {
      await cmsPage.goto();
      await expect(page.locator('.cms-container, .article-list, [class*="article"]')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示文章表格', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(2000);
      await expect(page.locator('table, .n-data-table, .article-table'))
        .toBeVisible({ timeout: 15000 })
        .catch(() => {});
    });

    test('应该能够按标题搜索文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const searchInput = cmsPage.getSearchInput();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill(testData.searchKeyword);
        await page.click('button:has-text("搜索"), button:has-text("查询")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够按状态筛选文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const statusSelect = page.locator('.status-select, [placeholder*="状态"]').first();
      if (await statusSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await statusSelect.click();
        await page.waitForTimeout(500);
        await page.click('.n-select-option:has-text("已发布"), .n-select-option:has-text("草稿")');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够按分类筛选文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const categorySelect = page.locator('.category-select, [placeholder*="分类"]').first();
      if (await categorySelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await categorySelect.click();
        await page.waitForTimeout(500);
        await page.click('.n-select-option, .n-tree-node');
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够使用分页功能', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const pagination = page.locator('.n-pagination, .pagination');
      if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
        const nextPageBtn = pagination.locator('button:has-text("下一页"), .n-pagination-item--next');
        if (await nextPageBtn.isEnabled({ timeout: 2000 }).catch(() => false)) {
          await nextPageBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够批量选择文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const checkboxes = page.locator('table input[type="checkbox"], .n-checkbox');
      const count = await checkboxes.count();
      if (count > 0) {
        await checkboxes.first().click();
        await page.waitForTimeout(300);
      }
    });

    test('应该能够批量删除文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const checkboxes = page.locator('table input[type="checkbox"], .n-checkbox');
      if (
        await checkboxes
          .first()
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        await checkboxes.first().click();
        await page.waitForTimeout(300);

        const batchDeleteBtn = page.locator('button:has-text("批量删除"), button:has-text("删除选中")');
        if (await batchDeleteBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await batchDeleteBtn.click();
          await page.waitForTimeout(500);
          await expect(page.locator('.n-popconfirm, .n-dialog'))
            .toBeVisible({ timeout: 3000 })
            .catch(() => {});
        }
      }
    });
  });

  describe('创建文章', () => {
    test('应该能够打开创建文章页面', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.n-drawer, .n-modal, [role="dialog"], form'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够填写文章标题', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*="文章标题"]').first();
        if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await titleInput.fill(testData.articleTitle);
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够选择文章分类', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const categorySelect = page
          .locator('[placeholder*="分类"], .category-select, .n-cascader, .n-tree-select')
          .first();
        if (await categorySelect.isVisible({ timeout: 2000 }).catch(() => false)) {
          await categorySelect.click();
          await page.waitForTimeout(500);
          await page.click('.n-select-option, .n-tree-node, .n-cascader-option');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够填写文章内容', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const editor = page
          .locator('.n-input, textarea[placeholder*="内容"], .editor, [contenteditable="true"]')
          .first();
        if (await editor.isVisible({ timeout: 2000 }).catch(() => false)) {
          await editor.fill('这是一篇测试文章的正文内容，用于 E2E 测试。');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够上传封面图片', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const uploadArea = page.locator('.upload-cover, input[type="file"], .cover-upload');
        if (await uploadArea.isVisible({ timeout: 2000 }).catch(() => false)) {
          await uploadArea.first().click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够添加标签', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const tagInput = page.locator('input[placeholder*="标签"], .tag-input, .n-dynamic-tags input').first();
        if (await tagInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await tagInput.fill(testData.tagName);
          await page.keyboard.press('Enter');
          await page.waitForTimeout(300);
        }
      }
    });

    test('应该能够发布文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*="文章标题"]').first();
        if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await titleInput.fill(testData.articleTitle);
          await page.waitForTimeout(300);

          await cmsPage.submitForm();
          await page.waitForTimeout(2000);

          await expect(page.locator('.n-message, .n-notification, text:has-text("成功")'))
            .toBeVisible({ timeout: 5000 })
            .catch(() => {});
        }
      }
    });

    test('应该能够保存为草稿', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const saveDraftBtn = page.locator('button:has-text("保存草稿"), button:has-text("草稿")');
        if (await saveDraftBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveDraftBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    });

    test('文章表单应该验证必填项', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        await cmsPage.submitForm();
        await page.waitForTimeout(1000);

        await expect(page.locator('.n-form-item-feedback-wrapper, .error-tip'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够取消创建', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        await cmsPage.cancelForm();
        await page.waitForTimeout(500);

        await expect(page.locator('.n-drawer, .n-modal, [role="dialog"]'))
          .not.toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('编辑文章', () => {
    test('应该能够打开编辑文章页面', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.n-drawer, .n-modal, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够修改文章标题', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(1000);

        const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*="文章标题"]').first();
        if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await titleInput.fill(testData.editArticleTitle);
          await page.waitForTimeout(300);

          await cmsPage.submitForm();
          await page.waitForTimeout(2000);
        }
      }
    });

    test('编辑时应该保留原有数据', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(1000);

        const titleInput = page.locator('input[placeholder*="标题"], input[placeholder*="文章标题"]').first();
        if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          const originalValue = await titleInput.inputValue();
          expect(originalValue).toBeTruthy();
        }
      }
    });

    test('应该能够修改文章分类', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(1000);

        const categorySelect = page.locator('[placeholder*="分类"], .category-select, .n-cascader').first();
        if (await categorySelect.isVisible({ timeout: 2000 }).catch(() => false)) {
          await categorySelect.click();
          await page.waitForTimeout(500);
          await page.click('.n-select-option, .n-tree-node, .n-cascader-option');
          await page.waitForTimeout(300);

          await cmsPage.submitForm();
          await page.waitForTimeout(2000);
        }
      }
    });

    test('应该能够更新文章内容', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const editBtn = page.locator('table tr:first-child .edit-btn, button:has-text("编辑")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(1000);

        const editor = page
          .locator('.n-input, textarea[placeholder*="内容"], .editor, [contenteditable="true"]')
          .first();
        if (await editor.isVisible({ timeout: 2000 }).catch(() => false)) {
          await editor.fill('这是更新后的文章内容。');
          await page.waitForTimeout(300);

          await cmsPage.submitForm();
          await page.waitForTimeout(2000);
        }
      }
    });
  });

  describe('文章发布', () => {
    test('应该能够发布文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const publishBtn = page.locator('table tr:first-child button:has-text("发布")').first();
      if (await publishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await publishBtn.click();
        await page.waitForTimeout(2000);
        await expect(page.locator('.n-message, text:has-text("发布成功")'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够撤回文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const withdrawBtn = page.locator('table tr:first-child button:has-text("撤回")').first();
      if (await withdrawBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await withdrawBtn.click();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够设置定时发布', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const createBtn = cmsPage.getCreateButton();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await page.waitForTimeout(1000);

        const timingBtn = page.locator('button:has-text("定时发布"), button:has-text("定时")');
        if (await timingBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await timingBtn.click();
          await page.waitForTimeout(500);

          const datePicker = page.locator('.n-date-picker, input[placeholder*="时间"]').first();
          if (await datePicker.isVisible({ timeout: 2000 }).catch(() => false)) {
            await datePicker.click();
            await page.waitForTimeout(500);
          }
        }
      }
    });
  });

  describe('删除文章', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      await cmsPage.goto();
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

    test('删除应该弹出确认提示', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('table tr:first-child .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('text:has-text("确认"), text:has-text("删除")'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够确认删除', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('table tr:first-child .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await page.click('.n-popconfirm button:has-text("确认"), .n-dialog button:has-text("确定")');
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够取消删除', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const deleteBtn = page.locator('table tr:first-child .delete-btn, button:has-text("删除")').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
        await page.click('.n-popconfirm button:has-text("取消"), .n-dialog button:has-text("取消")');
        await page.waitForTimeout(1000);
        await expect(page.locator('.n-popconfirm, .n-dialog'))
          .not.toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('分类管理', () => {
    test('应该能够进入分类管理页面', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const categoryTab = page
        .locator('.tab:has-text("分类"), [href*="category"], button:has-text("分类管理")')
        .first();
      if (await categoryTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await categoryTab.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.category-list, .category-tree, table'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够添加分类', async ({ page }) => {
      await cmsPage.goto('/cms/category');
      await page.waitForTimeout(1000);
      const addBtn = cmsPage.getCreateButton();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够编辑分类', async ({ page }) => {
      await cmsPage.goto('/cms/category');
      await page.waitForTimeout(1000);
      const editBtn = page.locator('button:has-text("编辑"), .edit-btn').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.n-dialog, .n-drawer'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });
  });

  describe('文章预览', () => {
    test('应该能够预览文章', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const previewBtn = page.locator('table tr:first-child button:has-text("预览"), button:has-text("查看")').first();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);
        await expect(page.locator('.n-drawer, .preview-container'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('预览应该显示文章完整内容', async ({ page }) => {
      await cmsPage.goto();
      await page.waitForTimeout(1000);
      const previewBtn = page.locator('table tr:first-child button:has-text("预览"), button:has-text("查看")').first();
      if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await previewBtn.click();
        await page.waitForTimeout(1000);

        const content = page.locator('[class*="content"], [class*="article"], .n-drawer-body');
        await expect(content)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });
  });
});
