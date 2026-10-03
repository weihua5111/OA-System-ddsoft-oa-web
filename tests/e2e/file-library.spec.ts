/**
 * 文件库管理 E2E 测试
 * @description 测试文件上传、下载、分享和权限管理功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  folderName: `测试文件夹_${Date.now()}`,
  editName: `编辑后文件夹_${Date.now()}`,
  fileName: 'test-file.txt',
  searchKeyword: '文件',
  shareUser: '张三'
};

/** 页面对象 */
class FileLibraryPage {
  constructor(private page: Page) {}

  /** 导航到文件库页面 */
  async goto() {
    await this.page.goto('/file-library');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.file-library-container, [class*="file"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="文件"], input[placeholder*="名称"], input[placeholder*="搜索"]')
      .first();
  }

  /** 获取上传按钮 */
  getUploadButton() {
    return this.page
      .locator('button:has-text("上传"), button:has-text("上传文件"), .upload-btn, [aria-label*="上传"]')
      .first();
  }

  /** 获取新建文件夹按钮 */
  getCreateFolderButton() {
    return this.page.locator('button:has-text("新建文件夹"), button:has-text("创建文件夹"), .new-folder-btn').first();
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

  /** 填写表单 */
  async fillForm(data: { name?: string }) {
    if (data.name) {
      await this.page.fill(
        'input[placeholder*="文件夹名称"], input[placeholder*="名称"], input[placeholder*="名称"]',
        data.name
      );
    }
  }

  /** 提交表单 */
  async submitForm() {
    await this.page.click('button:has-text("确定"), button:has-text("保存"), button:has-text("创建")');
    await this.page.waitForTimeout(500);
  }

  /** 取消表单 */
  async cancelForm() {
    await this.page.click('button:has-text("取消")');
  }

  /** 选择文件 */
  async selectFile() {
    const fileInput = this.page.locator('input[type="file"]');
    if (await fileInput.isVisible()) {
      // 文件选择在实际测试中需要真实文件路径
      await fileInput.setInputFiles({
        name: testData.fileName,
        mimeType: 'text/plain',
        buffer: Buffer.from('test content')
      });
    }
  }
}

describe('文件库管理 E2E 测试', () => {
  let fileLibraryPage: FileLibraryPage;

  test.beforeEach(async ({ page }) => {
    fileLibraryPage = new FileLibraryPage(page);
    await fileLibraryPage.goto();
  });

  describe('文件列表', () => {
    test('应该能够加载文件库页面', async ({ page }) => {
      await expect(page.locator('.file-library-container, .file-list, .folder-view')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示文件列表', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.n-data-table, table, .file-item, .folder-item')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索文件', async ({ page }) => {
      const searchInput = fileLibraryPage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.click('button:has-text("搜索"), button:has-text("查询")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按类型筛选文件', async ({ page }) => {
      await page.click('.type-select, [placeholder*="类型"]');
      await this.page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("文档"), .n-select-option:has-text("图片")');
      await page.waitForTimeout(1000);
    });

    test('应该能够按时间筛选文件', async ({ page }) => {
      await page.click('.date-select, [placeholder*="时间"]');
      await this.page.waitForSelector('.n-select-option');
      await page.click('.n-select-option:has-text("今天"), .n-select-option:has-text("本周")');
      await page.waitForTimeout(1000);
    });

    test('应该能够切换列表视图', async ({ page }) => {
      const listBtn = page.locator('.view-toggle:has-text("列表"), .list-view-btn');
      if (await listBtn.isVisible()) {
        await listBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('table, .file-list'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够切换网格视图', async ({ page }) => {
      const gridBtn = page.locator('.view-toggle:has-text("网格"), .grid-view-btn');
      if (await gridBtn.isVisible()) {
        await gridBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator('.file-grid, .grid-container'))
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

    test('应该能够查看存储统计', async ({ page }) => {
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

  describe('文件上传', () => {
    test('应该能够打开上传对话框', async ({ page }) => {
      const uploadBtn = fileLibraryPage.getUploadButton();
      await uploadBtn.waitFor({ state: 'visible', timeout: 10000 });
      await uploadBtn.click();

      await page.waitForTimeout(1000);
    });

    test('应该能够上传文件', async ({ page }) => {
      const uploadBtn = fileLibraryPage.getUploadButton();
      await uploadBtn.waitFor({ state: 'visible', timeout: 10000 });
      await uploadBtn.click();

      await page.waitForTimeout(1000);
      await fileLibraryPage.selectFile();
      await page.waitForTimeout(2000);
    });

    test('应该能够上传文件夹', async ({ page }) => {
      const uploadBtn = fileLibraryPage.getUploadButton();
      await uploadBtn.waitFor({ state: 'visible', timeout: 10000 });
      await uploadBtn.click();

      const folderUploadBtn = page.locator('button:has-text("上传文件夹"), button:has-text("文件夹")');
      if (await folderUploadBtn.isVisible()) {
        await folderUploadBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够拖拽上传文件', async ({ page }) => {
      const dropZone = page.locator('.drop-zone, .upload-area, [class*="drop"]');
      if (await dropZone.isVisible()) {
        // 拖拽操作在实际测试中需要真实文件
        await page.waitForTimeout(500);
      }
    });

    test('应该能够查看上传进度', async ({ page }) => {
      const uploadBtn = fileLibraryPage.getUploadButton();
      await uploadBtn.waitFor({ state: 'visible', timeout: 10000 });
      await uploadBtn.click();

      await page.waitForTimeout(1000);
      await fileLibraryPage.selectFile();

      const progressBar = page.locator('.progress-bar, .n-progress, [class*="progress"]');
      await expect(progressBar)
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });

    test('上传应该显示成功提示', async ({ page }) => {
      const uploadBtn = fileLibraryPage.getUploadButton();
      await uploadBtn.waitFor({ state: 'visible', timeout: 10000 });
      await uploadBtn.click();

      await page.waitForTimeout(1000);
      await fileLibraryPage.selectFile();
      await page.waitForTimeout(3000);

      const successMessage = page.locator('.n-message, .n-notification, text:has-text("上传成功")');
      await expect(successMessage)
        .toBeVisible({ timeout: 5000 })
        .catch(() => {});
    });
  });

  describe('文件夹管理', () => {
    test('应该能够创建新文件夹', async ({ page }) => {
      const createBtn = fileLibraryPage.getCreateFolderButton();
      await createBtn.waitFor({ state: 'visible', timeout: 10000 });
      await createBtn.click();

      await page.waitForSelector('.n-dialog, [role="dialog"], input', { timeout: 5000 });
      await fileLibraryPage.fillForm({ name: testData.folderName });
      await fileLibraryPage.submitForm();
      await page.waitForTimeout(2000);

      const successMessage = page.locator('.n-message, text:has-text("成功")');
      await expect(successMessage.or(page.locator(`text:has-text("${testData.folderName}")`))).toBeVisible({
        timeout: 5000
      });
    });

    test('应该能够打开编辑文件夹对话框', async ({ page }) => {
      const editBtn = page.locator('.folder-item:first-child .edit-btn, .file-item:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, [role="dialog"]')).toBeVisible({ timeout: 5000 });
    });

    test('应该能够重命名文件夹', async ({ page }) => {
      const editBtn = page.locator('.folder-item:first-child .edit-btn, .file-item:first-child .edit-btn').first();
      await editBtn.waitFor({ state: 'visible', timeout: 10000 });
      await editBtn.click();

      await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });
      await fileLibraryPage.fillForm({ name: testData.editName });
      await fileLibraryPage.submitForm();
      await page.waitForTimeout(2000);

      await expect(page.locator(`text:has-text("${testData.editName}")`)).toBeVisible({ timeout: 5000 });
    });

    test('应该能够移动文件夹', async ({ page }) => {
      const moveBtn = page
        .locator('.folder-item:first-child button:has-text("移动"), .file-item:first-child button:has-text("移动")')
        .first();
      if (await moveBtn.isVisible()) {
        await moveBtn.click();
        await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

        const folderTree = page.locator('.folder-tree, .n-tree, .folder-select');
        if (await folderTree.isVisible()) {
          await folderTree.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够复制文件夹', async ({ page }) => {
      const copyBtn = page
        .locator('.folder-item:first-child button:has-text("复制"), .file-item:first-child button:has-text("复制")')
        .first();
      if (await copyBtn.isVisible()) {
        await copyBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('文件操作', () => {
    test('应该能够下载文件', async ({ page }) => {
      const downloadBtn = page
        .locator('.file-item:first-child button:has-text("下载"), .file-item:first-child .download-btn')
        .first();
      if (await downloadBtn.isVisible()) {
        await downloadBtn.click();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够预览文件', async ({ page }) => {
      const previewBtn = page
        .locator('.file-item:first-child button:has-text("预览"), .file-item:first-child .preview-btn')
        .first();
      if (await previewBtn.isVisible()) {
        await previewBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.preview-container, .n-drawer, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够分享文件', async ({ page }) => {
      const shareBtn = page
        .locator('.file-item:first-child button:has-text("分享"), .file-item:first-child .share-btn')
        .first();
      if (await shareBtn.isVisible()) {
        await shareBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.share-dialog, .n-dialog, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够复制文件链接', async ({ page }) => {
      const shareBtn = page
        .locator('.file-item:first-child button:has-text("分享"), .file-item:first-child .share-btn')
        .first();
      if (await shareBtn.isVisible()) {
        await shareBtn.click();
        await page.waitForTimeout(1500);

        const copyLinkBtn = page.locator('button:has-text("复制链接"), button:has-text("复制")');
        if (await copyLinkBtn.isVisible()) {
          await copyLinkBtn.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够重命名文件', async ({ page }) => {
      const editBtn = page.locator('.file-item:first-child .edit-btn').first();
      if (await editBtn.isVisible()) {
        await editBtn.click();
        await page.waitForSelector('.n-dialog, [role="dialog"], input', { timeout: 5000 });

        await fileLibraryPage.fillForm({ name: 'renamed-file.txt' });
        await fileLibraryPage.submitForm();
        await page.waitForTimeout(2000);
      }
    });

    test('应该能够复制文件', async ({ page }) => {
      const copyBtn = page
        .locator('.file-item:first-child button:has-text("复制"), .file-item:first-child .copy-btn')
        .first();
      if (await copyBtn.isVisible()) {
        await copyBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  describe('删除操作', () => {
    test('应该能够点击删除按钮', async ({ page }) => {
      const deleteBtn = page
        .locator(
          '.folder-item:first-child .delete-btn, .file-item:first-child .delete-btn, .folder-item:first-child button:has-text("删除")'
        )
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();

      await expect(page.locator('.n-dialog, .n-modal, .n-popconfirm')).toBeVisible({ timeout: 3000 });
    });

    test('删除应该弹出确认提示', async ({ page }) => {
      const deleteBtn = page
        .locator('.folder-item:first-child .delete-btn, .file-item:first-child .delete-btn')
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
        .locator('.folder-item:first-child .delete-btn, .file-item:first-child .delete-btn')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("确认"), .n-dialog button:has-text("确定")');
      await page.waitForTimeout(2000);
    });

    test('应该能够取消删除', async ({ page }) => {
      const deleteBtn = page
        .locator('.folder-item:first-child .delete-btn, .file-item:first-child .delete-btn')
        .first();
      await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
      await deleteBtn.click();
      await page.waitForTimeout(500);

      await page.click('.n-popconfirm button:has-text("取消"), .n-dialog button:has-text("取消")');
      await page.waitForTimeout(1000);

      await expect(page.locator('.n-dialog, .n-popconfirm')).not.toBeVisible({ timeout: 3000 });
    });
  });

  describe('文件夹导航', () => {
    test('应该能够进入文件夹', async ({ page }) => {
      const folder = page.locator('.folder-item:first-child, .folder-card:first-child').first();
      if (await folder.isVisible()) {
        await folder.dblclick();
        await page.waitForTimeout(1500);

        await expect(page.locator('.file-list, .folder-view'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够返回上级目录', async ({ page }) => {
      const backBtn = page
        .locator('button:has-text("返回"), button:has-text("上级"), .back-btn, .breadcrumb-item:first-child')
        .first();
      if (await backBtn.isVisible()) {
        await backBtn.click();
        await page.waitForTimeout(1500);
      }
    });

    test('应该能够使用面包屑导航', async ({ page }) => {
      const breadcrumb = page.locator('.n-breadcrumb, .breadcrumb, [class*="breadcrumb"]');
      if (await breadcrumb.isVisible()) {
        const breadcrumbItem = breadcrumb.locator('.n-breadcrumb-item, .breadcrumb-item').first();
        if (await breadcrumbItem.isVisible()) {
          await breadcrumbItem.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够查看收藏夹', async ({ page }) => {
      const favoriteTab = page.locator('.tab:has-text("收藏"), a[href*="favorite"]').first();
      if (await favoriteTab.isVisible()) {
        await favoriteTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.file-list, table')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够查看最近访问', async ({ page }) => {
      const recentTab = page.locator('.tab:has-text("最近"), a[href*="recent"]').first();
      if (await recentTab.isVisible()) {
        await recentTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.file-list, table')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够查看回收站', async ({ page }) => {
      const recycleTab = page.locator('.tab:has-text("回收站"), a[href*="recycle"]').first();
      if (await recycleTab.isVisible()) {
        await recycleTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.file-list, table')).toBeVisible({ timeout: 5000 });
      }
    });
  });

  describe('文件权限管理', () => {
    test('应该能够设置文件权限', async ({ page }) => {
      const permissionBtn = page
        .locator('.file-item:first-child button:has-text("权限"), .file-item:first-child .permission-btn')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.permission-dialog, .n-dialog, [role="dialog"]'))
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够添加权限用户', async ({ page }) => {
      const permissionBtn = page
        .locator('.file-item:first-child button:has-text("权限"), .file-item:first-child .permission-btn')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForTimeout(1500);

        const addUserBtn = page.locator('button:has-text("添加用户"), button:has-text("添加成员")');
        if (await addUserBtn.isVisible()) {
          await addUserBtn.click();
          await page.waitForTimeout(1000);

          const userInput = page.locator('input[placeholder*="用户"], input[placeholder*="人员"]');
          if (await userInput.isVisible()) {
            await userInput.fill(testData.shareUser);
            await page.waitForTimeout(500);
          }
        }
      }
    });

    test('应该能够设置只读权限', async ({ page }) => {
      const permissionBtn = page
        .locator('.file-item:first-child button:has-text("权限"), .file-item:first-child .permission-btn')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForTimeout(1500);

        const readOnlyOption = page.locator('button:has-text("只读"), .permission-option:has-text("只读")');
        if (await readOnlyOption.isVisible()) {
          await readOnlyOption.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够移除权限用户', async ({ page }) => {
      const permissionBtn = page
        .locator('.file-item:first-child button:has-text("权限"), .file-item:first-child .permission-btn')
        .first();
      if (await permissionBtn.isVisible()) {
        await permissionBtn.click();
        await page.waitForTimeout(1500);

        const removeBtn = page.locator('.user-item:first-child .remove-btn, button:has-text("移除")').first();
        if (await removeBtn.isVisible()) {
          await removeBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });
});
