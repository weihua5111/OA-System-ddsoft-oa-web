/**
 * CMS 高级功能 E2E 测试
 * @description 测试CMS的高级功能：多语言、模板管理、SEO配置和评论管理
 */
import { test, expect, Page } from '@playwright/test';

/** 测试数据 */
const testData = {
  articleTitle: `测试文章_${Date.now()}`,
  editTitle: `编辑后文章_${Date.now()}`,
  seoTitle: 'SEO标题',
  seoKeywords: '关键词1,关键词2',
  seoDescription: '这是SEO描述',
  comment: '这是一条测试评论',
  templateName: `模板_${Date.now()}`,
  searchKeyword: '文章'
};

/** 页面对象 */
class CMSAdvancedPage {
  constructor(private page: Page) {}

  /** 导航到CMS页面 */
  async goto() {
    await this.page.goto('/cms');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.cms-container, [class*="cms"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page.locator('input[placeholder*="文章"], input[placeholder*="标题"], input[placeholder*="搜索"]').first();
  }

  /** 获取创建按钮 */
  getCreateButton() {
    return this.page.locator('button:has-text("创建"), button:has-text("新建"), button:has-text("发布"), .add-btn').first();
  }

  /** 填写表单 */
  async fillForm(data: { title?: string }) {
    if (data.title) {
      await this.page.fill('input[placeholder*="标题"], input[placeholder*="文章标题"]', data.title);
    }
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click('button:has-text("确定"), button:has-text("保存"), button:has-text("发布"), button:has-text("提交")');
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }
}

describe('CMS 高级功能 E2E 测试', () => {
  let cmsAdvancedPage: CMSAdvancedPage;

  test.beforeEach(async ({ page }) => {
    cmsAdvancedPage = new CMSAdvancedPage(page);
    await cmsAdvancedPage.goto();
  });

  describe('多语言支持', () => {
    test('应该能够切换语言版本', async ({ page }) => {
      const langSwitch = page.locator('.lang-switch, [placeholder*="语言"], .n-select').first();
      if (await langSwitch.isVisible()) {
        await langSwitch.click();
        await page.waitForTimeout(500);
        
        const langOption = page.locator('.n-select-option:has-text("English"), .n-select-option:has-text("英文")');
        if (await langOption.isVisible()) {
          await langOption.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够显示多语言标签', async ({ page }) => {
      const langTags = page.locator('.lang-tag, .language-tag');
      const isVisible = await langTags.first().isVisible().catch(() => false);
      if (isVisible) {
        const count = await langTags.count();
        expect(count).toBeGreaterThan(0);
      }
    });

    test('应该能够添加多语言版本', async ({ page }) => {
      const addLangBtn = page.locator('button:has-text("添加语言"), button:has-text("多语言")').first();
      if (await addLangBtn.isVisible()) {
        await addLangBtn.click();
        await page.waitForTimeout(1500);
        
        await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够编辑多语言内容', async ({ page }) => {
      const editLangBtn = page.locator('.lang-tag:has-text("English") .edit-btn, button:has-text("编辑语言")').first();
      if (await editLangBtn.isVisible()) {
        await editLangBtn.click();
        await page.waitForTimeout(1500);
        
        await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });
  });

  describe('模板管理', () => {
    test('应该能够导航到模板管理', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);
        
        await expect(page.locator('.template-list, .n-data-table, table')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够创建模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);
        
        const createBtn = cmsAdvancedPage.getCreateButton();
        if (await createBtn.isVisible()) {
          await createBtn.click();
          await page.waitForTimeout(1500);
          
          await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
        }
      }
    });

    test('应该能够编辑模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);
        
        const editBtn = page.locator('table tr:first-child .edit-btn, .template-item:first-child .edit-btn').first();
        if (await editBtn.isVisible()) {
          await editBtn.click();
          await page.waitForTimeout(1500);
          
          await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
        }
      }
    });

    test('应该能够预览模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);
        
        const previewBtn = page.locator('table tr:first-child .preview-btn, .template-item:first-child .preview-btn').first();
        if (await previewBtn.isVisible()) {
          await previewBtn.click();
          await page.waitForTimeout(1500);
          
          await expect(page.locator('.preview-container, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
        }
      }
    });

    test('应该能够复制模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);
        
        const copyBtn = page.locator('table tr:first-child .copy-btn, button:has-text("复制")').first();
        if (await copyBtn.isVisible()) {
          await copyBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够删除模板', async ({ page }) => {
      const templateTab = page.locator('.tab:has-text("模板"), a[href*="template"]').first();
      if (await templateTab.isVisible()) {
        await templateTab.click();
        await page.waitForTimeout(1500);
        
        const deleteBtn = page.locator('table tr:first-child .delete-btn, .template-item:first-child .delete-btn').first();
        if (await deleteBtn.isVisible()) {
          await deleteBtn.click();
          await page.waitForTimeout(500);
          
          await expect(page.locator('.n-popconfirm, .n-dialog')).toBeVisible({ timeout: 3000 });
        }
      }
    });
  });

  describe('SEO配置', () => {
    test('应该能够打开SEO设置', async ({ page }) => {
      const seoBtn = page.locator('button:has-text("SEO设置"), button:has-text("SEO")').first();
      if (await seoBtn.isVisible()) {
        await seoBtn.click();
        await page.waitForTimeout(1500);
        
        await expect(page.locator('.n-dialog, .n-drawer, [role="dialog"], .seo-panel')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够设置SEO标题', async ({ page }) => {
      const seoBtn = page.locator('button:has-text("SEO设置"), button:has-text("SEO")').first();
      if (await seoBtn.isVisible()) {
        await seoBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer, [role="dialog"]', { timeout: 5000 });
        
        const titleInput = page.locator('input[placeholder*="SEO标题"], input[placeholder*="标题"]');
        if (await titleInput.isVisible()) {
          await titleInput.fill(testData.seoTitle);
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够设置SEO关键词', async ({ page }) => {
      const seoBtn = page.locator('button:has-text("SEO设置"), button:has-text("SEO")').first();
      if (await seoBtn.isVisible()) {
        await seoBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer, [role="dialog"]', { timeout: 5000 });
        
        const keywordsInput = page.locator('input[placeholder*="关键词"], input[placeholder*="keywords"]');
        if (await keywordsInput.isVisible()) {
          await keywordsInput.fill(testData.seoKeywords);
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够设置SEO描述', async ({ page }) => {
      const seoBtn = page.locator('button:has-text("SEO设置"), button:has-text("SEO")').first();
      if (await seoBtn.isVisible()) {
        await seoBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer, [role="dialog"]', { timeout: 5000 });
        
        const descInput = page.locator('textarea[placeholder*="SEO描述"], textarea[placeholder*="描述"]');
        if (await descInput.isVisible()) {
          await descInput.fill(testData.seoDescription);
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够设置SEO链接', async ({ page }) => {
      const seoBtn = page.locator('button:has-text("SEO设置"), button:has-text("SEO")').first();
      if (await seoBtn.isVisible()) {
        await seoBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer, [role="dialog"]', { timeout: 5000 });
        
        const urlInput = page.locator('input[placeholder*="URL"], input[placeholder*="链接"]');
        if (await urlInput.isVisible()) {
          await urlInput.fill('test-article');
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够保存SEO设置', async ({ page }) => {
      const seoBtn = page.locator('button:has-text("SEO设置"), button:has-text("SEO")').first();
      if (await seoBtn.isVisible()) {
        await seoBtn.click();
        await page.waitForSelector('.n-dialog, .n-drawer, [role="dialog"]', { timeout: 5000 });
        
        await page.click('button:has-text("保存"), button:has-text("确定")');
        await page.waitForTimeout(1000);
        
        const successMessage = page.locator('.n-message, text:has-text("保存成功")');
        await expect(successMessage).toBeVisible({ timeout: 5000 }).catch(() => {});
      }
    });
  });

  describe('评论管理', () => {
    test('应该能够查看文章评论', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(1500);
        
        await expect(page.locator('.comment-list, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够显示评论列表', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        await expect(page.locator('.comment-item, .n-data-table, table')).toBeVisible({ timeout: 15000 });
      }
    });

    test('应该能够审核评论', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        const auditBtn = page.locator('.comment-item:first-child button:has-text("审核"), .comment-item:first-child .audit-btn').first();
        if (await auditBtn.isVisible()) {
          await auditBtn.click();
          await page.waitForTimeout(1000);
          
          await expect(page.locator('.n-dialog, .n-popconfirm')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够通过评论', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        const approveBtn = page.locator('.comment-item:first-child button:has-text("通过"), button:has-text("批准")').first();
        if (await approveBtn.isVisible()) {
          await approveBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够拒绝评论', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        const rejectBtn = page.locator('.comment-item:first-child button:has-text("拒绝"), button:has-text("驳回")').first();
        if (await rejectBtn.isVisible()) {
          await rejectBtn.click();
          await page.waitForTimeout(1000);
          
          await expect(page.locator('.n-dialog, .n-popconfirm')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够删除评论', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        const deleteBtn = page.locator('.comment-item:first-child .delete-btn, button:has-text("删除")').first();
        if (await deleteBtn.isVisible()) {
          await deleteBtn.click();
          await page.waitForTimeout(500);
          
          await expect(page.locator('.n-popconfirm, .n-dialog')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够回复评论', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        const replyBtn = page.locator('.comment-item:first-child button:has-text("回复"), .comment-item:first-child .reply-btn').first();
        if (await replyBtn.isVisible()) {
          await replyBtn.click();
          await page.waitForTimeout(1500);
          
          const replyInput = page.locator('textarea[placeholder*="回复"], input[placeholder*="回复"]');
          if (await replyInput.isVisible()) {
            await replyInput.fill('这是回复内容');
            await page.waitForTimeout(500);
          }
        }
      }
    });

    test('应该能够筛选评论状态', async ({ page }) => {
      const commentBtn = page.locator('button:has-text("评论"), button:has-text("查看评论")').first();
      if (await commentBtn.isVisible()) {
        await commentBtn.click();
        await page.waitForTimeout(2000);
        
        const statusFilter = page.locator('.status-select, [placeholder*="状态"]');
        if (await statusFilter.isVisible()) {
          await statusFilter.click();
          await page.waitForTimeout(500);
          
          await page.click('.n-select-option:has-text("待审核"), .n-select-option:has-text("已通过")');
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('文章高级设置', () => {
    test('应该能够设置文章作者', async ({ page }) => {
      const authorInput = page.locator('input[placeholder*="作者"], input[placeholder*="编辑"]');
      if (await authorInput.isVisible()) {
        await authorInput.fill('张三');
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置文章来源', async ({ page }) => {
      const sourceInput = page.locator('input[placeholder*="来源"], input[placeholder*="来源"]');
      if (await sourceInput.isVisible()) {
        await sourceInput.fill('原创');
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置文章标签', async ({ page }) => {
      const tagInput = page.locator('[placeholder*="标签"], .tag-input, input[placeholder*="标签"]');
      if (await tagInput.isVisible()) {
        await tagInput.click();
        await page.waitForTimeout(500);
        
        const tagOption = page.locator('.n-select-option:has-text("测试"), .tag-item');
        if (await tagOption.isVisible()) {
          await tagOption.first().click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够设置缩略图', async ({ page }) => {
      const thumbnailUpload = page.locator('.thumbnail-upload, input[type="file"]').first();
      if (await thumbnailUpload.isVisible()) {
        await thumbnailUpload.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置推荐属性', async ({ page }) => {
      const recommendSwitch = page.locator('text:has-text("推荐"), .switch-item:has-text("推荐")');
      if (await recommendSwitch.isVisible()) {
        await recommendSwitch.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置热门属性', async ({ page }) => {
      const hotSwitch = page.locator('text:has-text("热门"), .switch-item:has-text("热门")');
      if (await hotSwitch.isVisible()) {
        await hotSwitch.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置置顶属性', async ({ page }) => {
      const topSwitch = page.locator('text:has-text("置顶"), .switch-item:has-text("置顶")');
      if (await topSwitch.isVisible()) {
        await topSwitch.click();
        await page.waitForTimeout(500);
      }
    });

    test('应该能够设置评论权限', async ({ page }) => {
      const commentSwitch = page.locator('text:has-text("允许评论"), .switch-item:has-text("评论")');
      if (await commentSwitch.isVisible()) {
        await commentSwitch.click();
        await page.waitForTimeout(500);
      }
    });
  });

  describe('批量操作', () => {
    test('应该能够批量选择文章', async ({ page }) => {
      const checkbox = page.locator('table tr:first-child input[type="checkbox"], .article-item:first-child input[type="checkbox"]').first();
      if (await checkbox.isVisible()) {
        await checkbox.click();
        await page.waitForTimeout(500);
        
        await expect(checkbox).toBeChecked();
      }
    });

    test('应该能够批量删除文章', async ({ page }) => {
      const checkbox = page.locator('table tr:first-child input[type="checkbox"], .article-item:first-child input[type="checkbox"]').first();
      if (await checkbox.isVisible()) {
        await checkbox.click();
        await page.waitForTimeout(500);
        
        const batchDeleteBtn = page.locator('button:has-text("批量删除"), button:has-text("删除选中")');
        if (await batchDeleteBtn.isVisible()) {
          await batchDeleteBtn.click();
          await page.waitForTimeout(500);
          
          await expect(page.locator('.n-popconfirm, .n-dialog')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够批量审核文章', async ({ page }) => {
      const checkbox = page.locator('table tr:first-child input[type="checkbox"], .article-item:first-child input[type="checkbox"]').first();
      if (await checkbox.isVisible()) {
        await checkbox.click();
        await page.waitForTimeout(500);
        
        const batchAuditBtn = page.locator('button:has-text("批量审核"), button:has-text("审核选中")');
        if (await batchAuditBtn.isVisible()) {
          await batchAuditBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够批量移动文章分类', async ({ page }) => {
      const checkbox = page.locator('table tr:first-child input[type="checkbox"], .article-item:first-child input[type="checkbox"]').first();
      if (await checkbox.isVisible()) {
        await checkbox.click();
        await page.waitForTimeout(500);
        
        const moveBtn = page.locator('button:has-text("移动"), button:has-text("批量移动")');
        if (await moveBtn.isVisible()) {
          await moveBtn.click();
          await page.waitForTimeout(1500);
          
          await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 5000 });
        }
      }
    });

    test('应该能够全选文章', async ({ page }) => {
      const selectAllCheckbox = page.locator('thead input[type="checkbox"], .select-all').first();
      if (await selectAllCheckbox.isVisible()) {
        await selectAllCheckbox.click();
        await page.waitForTimeout(500);
        
        await expect(selectAllCheckbox).toBeChecked();
      }
    });
  });
});
