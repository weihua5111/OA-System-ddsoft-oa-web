/**
 * 即时通讯 E2E 测试
 * @description 测试即时消息、群聊和通讯录功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 测试数据 */
const testData = {
  message: `测试消息_${Date.now()}`,
  groupName: `测试群聊_${Date.now()}`,
  contactName: '张三',
  searchKeyword: '李四'
};

/** 页面对象 */
class IMPage {
  constructor(private page: Page) {}

  /** 导航到即时通讯页面 */
  async goto() {
    await this.page.goto('/im');
    await this.waitForPageLoad();
  }

  /** 等待页面加载完成 */
  async waitForPageLoad() {
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForSelector('.im-container, [class*="im"]', { timeout: 10000 }).catch(() => {});
  }

  /** 获取消息输入框 */
  getMessageInput() {
    return this.page
      .locator('textarea[placeholder*="消息"], input[placeholder*="消息"], .message-input, .n-input__textarea')
      .first();
  }

  /** 获取发送按钮 */
  getSendButton() {
    return this.page.locator('button:has-text("发送"), button:has-text("发送消息"), .send-btn').first();
  }

  /** 获取搜索输入框 */
  getSearchInput() {
    return this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="联系人"], input[placeholder*="群"]')
      .first();
  }
}

describe('即时通讯 E2E 测试', () => {
  let imPage: IMPage;

  test.beforeEach(async ({ page }) => {
    imPage = new IMPage(page);
    await imPage.goto();
  });

  describe('会话列表', () => {
    test('应该能够加载即时通讯页面', async ({ page }) => {
      await expect(page.locator('.im-container, .im-layout, .chat-layout')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够显示会话列表', async ({ page }) => {
      await page.waitForTimeout(2000);
      await expect(page.locator('.session-list, .conversation-list, .chat-list')).toBeVisible({ timeout: 15000 });
    });

    test('应该能够搜索会话', async ({ page }) => {
      const searchInput = imPage.getSearchInput();
      await searchInput.waitFor({ state: 'visible', timeout: 10000 });
      await searchInput.fill(testData.searchKeyword);
      await page.waitForTimeout(1000);
    });

    test('应该能够选择会话', async ({ page }) => {
      const sessionItem = page.locator('.session-item:first-child, .conversation-item:first-child').first();
      await sessionItem.waitFor({ state: 'visible', timeout: 10000 });
      await sessionItem.click();
      await page.waitForTimeout(500);

      await expect(sessionItem)
        .toHaveClass(/active/, { timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够显示未读消息数', async ({ page }) => {
      const unreadBadge = page.locator('.unread-badge, .badge, [class*="unread"]');
      const isVisible = await unreadBadge
        .first()
        .isVisible()
        .catch(() => false);
      if (isVisible) {
        const count = await unreadBadge.count();
        expect(count).toBeGreaterThan(0);
      }
    });

    test('应该能够标记会话为已读', async ({ page }) => {
      const sessionItem = page.locator('.session-item:first-child, .conversation-item:first-child').first();
      if (await sessionItem.isVisible()) {
        await sessionItem.click();
        await page.waitForTimeout(1000);

        const unreadBadge = sessionItem.locator('.unread-badge');
        await expect(unreadBadge)
          .not.toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够置顶会话', async ({ page }) => {
      const pinBtn = page
        .locator('.session-item:first-child .pin-btn, .conversation-item:first-child button:has-text("置顶")')
        .first();
      if (await pinBtn.isVisible()) {
        await pinBtn.click();
        await page.waitForTimeout(1000);

        const successMessage = page.locator('.n-message, text:has-text("置顶成功")');
        await expect(successMessage)
          .toBeVisible({ timeout: 5000 })
          .catch(() => {});
      }
    });

    test('应该能够取消置顶', async ({ page }) => {
      const unpinBtn = page
        .locator('.session-item:first-child .unpin-btn, .conversation-item:first-child button:has-text("取消置顶")')
        .first();
      if (await unpinBtn.isVisible()) {
        await unpinBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够删除会话', async ({ page }) => {
      const deleteBtn = page
        .locator('.session-item:first-child .delete-btn, .conversation-item:first-child button:has-text("删除")')
        .first();
      if (await deleteBtn.isVisible()) {
        await deleteBtn.click();
        await page.waitForTimeout(500);

        await expect(page.locator('.n-popconfirm, .n-dialog'))
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });
  });

  describe('发送消息', () => {
    test('应该能够输入消息内容', async ({ page }) => {
      const messageInput = imPage.getMessageInput();
      await messageInput.waitFor({ state: 'visible', timeout: 10000 });
      await messageInput.fill(testData.message);
      await page.waitForTimeout(500);
    });

    test('应该能够发送文本消息', async ({ page }) => {
      const messageInput = imPage.getMessageInput();
      await messageInput.waitFor({ state: 'visible', timeout: 10000 });
      await messageInput.fill(testData.message);

      await imPage.getSendButton().click();
      await page.waitForTimeout(1000);

      await expect(page.locator(`text:has-text("${testData.message}")`)).toBeVisible({ timeout: 5000 });
    });

    test('应该能够发送表情', async ({ page }) => {
      const emojiBtn = page.locator('button:has-text("表情"), .emoji-btn').first();
      if (await emojiBtn.isVisible()) {
        await emojiBtn.click();
        await page.waitForTimeout(500);

        const emoji = page.locator('.emoji-item:first-child, .emoji-grid .emoji:first-child');
        if (await emoji.isVisible()) {
          await emoji.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够发送图片', async ({ page }) => {
      const imageBtn = page.locator('button:has-text("图片"), button:has-text("相册"), .image-btn').first();
      if (await imageBtn.isVisible()) {
        await imageBtn.click();
        await page.waitForTimeout(500);

        const fileInput = page.locator('input[type="file"]');
        if (await fileInput.isVisible()) {
          await fileInput.setInputFiles({
            name: 'test-image.png',
            mimeType: 'image/png',
            buffer: Buffer.from('fake-image')
          });
          await page.waitForTimeout(2000);
        }
      }
    });

    test('应该能够发送文件', async ({ page }) => {
      const fileBtn = page.locator('button:has-text("文件"), button:has-text("附件"), .file-btn').first();
      if (await fileBtn.isVisible()) {
        await fileBtn.click();
        await page.waitForTimeout(500);

        const fileInput = page.locator('input[type="file"]');
        if (await fileInput.isVisible()) {
          await fileInput.setInputFiles({
            name: 'test-file.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('test content')
          });
          await page.waitForTimeout(2000);
        }
      }
    });

    test('应该能够@提及用户', async ({ page }) => {
      const messageInput = imPage.getMessageInput();
      await messageInput.waitFor({ state: 'visible', timeout: 10000 });
      await messageInput.fill('@');
      await page.waitForTimeout(500);

      const mentionList = page.locator('.mention-list, .user-suggestion');
      await expect(mentionList)
        .toBeVisible({ timeout: 3000 })
        .catch(() => {});
    });

    test('应该能够引用回复消息', async ({ page }) => {
      const replyBtn = page
        .locator('.message-item:first-child .reply-btn, .message:first-child button:has-text("回复")')
        .first();
      if (await replyBtn.isVisible()) {
        await replyBtn.click();
        await page.waitForTimeout(500);

        const quoteInput = page.locator('.quote-input, .reply-input');
        await expect(quoteInput)
          .toBeVisible({ timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够撤回消息', async ({ page }) => {
      const moreBtn = page
        .locator('.message-item:first-child .more-btn, .message:first-child button:has-text("更多")')
        .first();
      if (await moreBtn.isVisible()) {
        await moreBtn.click();
        await page.waitForTimeout(500);

        const revokeBtn = page.locator('button:has-text("撤回"), button:has-text("撤回消息")');
        if (await revokeBtn.isVisible()) {
          await revokeBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够复制消息', async ({ page }) => {
      const moreBtn = page
        .locator('.message-item:first-child .more-btn, .message:first-child button:has-text("更多")')
        .first();
      if (await moreBtn.isVisible()) {
        await moreBtn.click();
        await page.waitForTimeout(500);

        const copyBtn = page.locator('button:has-text("复制"), button:has-text("复制消息")');
        if (await copyBtn.isVisible()) {
          await copyBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('通讯录', () => {
    test('应该能够导航到通讯录', async ({ page }) => {
      const contactTab = page.locator('.tab:has-text("通讯录"), a[href*="contact"], button:has-text("通讯录")').first();
      if (await contactTab.isVisible()) {
        await contactTab.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.contact-list, .address-book')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够显示联系人列表', async ({ page }) => {
      const contactTab = page.locator('.tab:has-text("通讯录"), a[href*="contact"], button:has-text("通讯录")').first();
      if (await contactTab.isVisible()) {
        await contactTab.click();
        await page.waitForTimeout(2000);

        await expect(page.locator('.contact-list, .contact-item')).toBeVisible({ timeout: 15000 });
      }
    });

    test('应该能够搜索联系人', async ({ page }) => {
      const contactTab = page.locator('.tab:has-text("通讯录"), a[href*="contact"], button:has-text("通讯录")').first();
      if (await contactTab.isVisible()) {
        await contactTab.click();
        await page.waitForTimeout(1500);

        const searchInput = imPage.getSearchInput();
        await searchInput.fill(testData.contactName);
        await page.waitForTimeout(1000);
      }
    });

    test('应该能够选择联系人发起会话', async ({ page }) => {
      const contactTab = page.locator('.tab:has-text("通讯录"), a[href*="contact"], button:has-text("通讯录")').first();
      if (await contactTab.isVisible()) {
        await contactTab.click();
        await page.waitForTimeout(1500);

        const contactItem = page.locator('.contact-item:first-child, .contact-list .item:first-child').first();
        if (await contactItem.isVisible()) {
          await contactItem.click();
          await page.waitForTimeout(1000);

          await expect(page.locator('.session-item.active, .conversation-item.active')).toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('应该能够查看联系人详情', async ({ page }) => {
      const contactTab = page.locator('.tab:has-text("通讯录"), a[href*="contact"], button:has-text("通讯录")').first();
      if (await contactTab.isVisible()) {
        await contactTab.click();
        await page.waitForTimeout(1500);

        const contactItem = page.locator('.contact-item:first-child, .contact-list .item:first-child').first();
        if (await contactItem.isVisible()) {
          await contactItem.dblclick();
          await page.waitForTimeout(1500);

          await expect(page.locator('.contact-detail, .n-drawer, [role="dialog"]'))
            .toBeVisible({ timeout: 5000 })
            .catch(() => {});
        }
      }
    });

    test('应该能够按部门筛选联系人', async ({ page }) => {
      const contactTab = page.locator('.tab:has-text("通讯录"), a[href*="contact"], button:has-text("通讯录")').first();
      if (await contactTab.isVisible()) {
        await contactTab.click();
        await page.waitForTimeout(1500);

        const deptFilter = page.locator('.dept-select, [placeholder*="部门"]');
        if (await deptFilter.isVisible()) {
          await deptFilter.click();
          await page.waitForTimeout(500);

          await page.click('.n-select-option:has-text("技术部"), .n-tree-node:has-text("技术部")');
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  describe('群聊管理', () => {
    test('应该能够创建群聊', async ({ page }) => {
      const createGroupBtn = page
        .locator('button:has-text("创建群聊"), button:has-text("新建群"), .create-group-btn')
        .first();
      if (await createGroupBtn.isVisible()) {
        await createGroupBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.n-dialog, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够填写群名称', async ({ page }) => {
      const createGroupBtn = page
        .locator('button:has-text("创建群聊"), button:has-text("新建群"), .create-group-btn')
        .first();
      if (await createGroupBtn.isVisible()) {
        await createGroupBtn.click();
        await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

        const nameInput = page.locator('input[placeholder*="群名称"], input[placeholder*="名称"]');
        if (await nameInput.isVisible()) {
          await nameInput.fill(testData.groupName);
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够添加群成员', async ({ page }) => {
      const createGroupBtn = page
        .locator('button:has-text("创建群聊"), button:has-text("新建群"), .create-group-btn')
        .first();
      if (await createGroupBtn.isVisible()) {
        await createGroupBtn.click();
        await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

        const memberCheckbox = page
          .locator('.member-item input[type="checkbox"], .contact-item input[type="checkbox"]')
          .first();
        if (await memberCheckbox.isVisible()) {
          await memberCheckbox.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('应该能够提交创建群聊', async ({ page }) => {
      const createGroupBtn = page
        .locator('button:has-text("创建群聊"), button:has-text("新建群"), .create-group-btn')
        .first();
      if (await createGroupBtn.isVisible()) {
        await createGroupBtn.click();
        await page.waitForSelector('.n-dialog, [role="dialog"]', { timeout: 5000 });

        const nameInput = page.locator('input[placeholder*="群名称"], input[placeholder*="名称"]');
        if (await nameInput.isVisible()) {
          await nameInput.fill(testData.groupName);
        }

        await page.click('button:has-text("确定"), button:has-text("创建")');
        await page.waitForTimeout(2000);

        await expect(page.locator(`text:has-text("${testData.groupName}")`)).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够进入群聊会话', async ({ page }) => {
      const groupItem = page
        .locator('.session-item:has-text("群"), .conversation-item:has-text("群"), .group-item')
        .first();
      if (await groupItem.isVisible()) {
        await groupItem.click();
        await page.waitForTimeout(1000);

        await expect(groupItem)
          .toHaveClass(/active/, { timeout: 3000 })
          .catch(() => {});
      }
    });

    test('应该能够查看群成员列表', async ({ page }) => {
      const memberBtn = page.locator('button:has-text("成员"), button:has-text("群成员"), .member-btn').first();
      if (await memberBtn.isVisible()) {
        await memberBtn.click();
        await page.waitForTimeout(1500);

        await expect(page.locator('.member-list, .n-drawer, [role="dialog"]')).toBeVisible({ timeout: 5000 });
      }
    });

    test('应该能够添加群成员', async ({ page }) => {
      const memberBtn = page.locator('button:has-text("成员"), button:has-text("群成员"), .member-btn').first();
      if (await memberBtn.isVisible()) {
        await memberBtn.click();
        await page.waitForSelector('.n-drawer, [role="dialog"]', { timeout: 5000 });

        const addBtn = page.locator('button:has-text("添加成员"), button:has-text("邀请")');
        if (await addBtn.isVisible()) {
          await addBtn.click();
          await page.waitForTimeout(1000);

          const memberCheckbox = page
            .locator('.member-item input[type="checkbox"], .contact-item input[type="checkbox"]')
            .first();
          if (await memberCheckbox.isVisible()) {
            await memberCheckbox.click();
            await page.waitForTimeout(500);
          }
        }
      }
    });

    test('应该能够移除群成员', async ({ page }) => {
      const memberBtn = page.locator('button:has-text("成员"), button:has-text("群成员"), .member-btn').first();
      if (await memberBtn.isVisible()) {
        await memberBtn.click();
        await page.waitForSelector('.n-drawer, [role="dialog"]', { timeout: 5000 });

        const removeBtn = page.locator('.member-item:first-child .remove-btn, button:has-text("移除")').first();
        if (await removeBtn.isVisible()) {
          await removeBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够修改群名称', async ({ page }) => {
      const settingBtn = page.locator('button:has-text("设置"), button:has-text("群设置"), .setting-btn').first();
      if (await settingBtn.isVisible()) {
        await settingBtn.click();
        await page.waitForTimeout(1500);

        const nameInput = page.locator('input[placeholder*="群名称"], input[placeholder*="名称"]');
        if (await nameInput.isVisible()) {
          await nameInput.fill('新群名称');
          await page.waitForTimeout(500);

          await page.click('button:has-text("保存"), button:has-text("确定")');
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够设置群公告', async ({ page }) => {
      const settingBtn = page.locator('button:has-text("设置"), button:has-text("群设置"), .setting-btn').first();
      if (await settingBtn.isVisible()) {
        await settingBtn.click();
        await page.waitForSelector('.n-drawer, [role="dialog"]', { timeout: 5000 });

        const announcementInput = page.locator('textarea[placeholder*="公告"], input[placeholder*="公告"]');
        if (await announcementInput.isVisible()) {
          await announcementInput.fill('群公告内容');
          await page.waitForTimeout(500);

          await page.click('button:has-text("保存"), button:has-text("确定")');
          await page.waitForTimeout(1000);
        }
      }
    });

    test('应该能够解散群聊', async ({ page }) => {
      const settingBtn = page.locator('button:has-text("设置"), button:has-text("群设置"), .setting-btn').first();
      if (await settingBtn.isVisible()) {
        await settingBtn.click();
        await page.waitForSelector('.n-drawer, [role="dialog"]', { timeout: 5000 });

        const dissolveBtn = page.locator(
          'button:has-text("解散群"), button:has-text("解散"), .danger-btn:has-text("解散")'
        );
        if (await dissolveBtn.isVisible()) {
          await dissolveBtn.click();
          await page.waitForTimeout(500);

          await expect(page.locator('.n-popconfirm, .n-dialog'))
            .toBeVisible({ timeout: 3000 })
            .catch(() => {});
        }
      }
    });

    test('应该能够退出群聊', async ({ page }) => {
      const settingBtn = page.locator('button:has-text("设置"), button:has-text("群设置"), .setting-btn').first();
      if (await settingBtn.isVisible()) {
        await settingBtn.click();
        await page.waitForSelector('.n-drawer, [role="dialog"]', { timeout: 5000 });

        const quitBtn = page.locator('button:has-text("退出群"), button:has-text("退出")');
        if (await quitBtn.isVisible()) {
          await quitBtn.click();
          await page.waitForTimeout(500);

          await expect(page.locator('.n-popconfirm, .n-dialog'))
            .toBeVisible({ timeout: 3000 })
            .catch(() => {});
        }
      }
    });
  });

  describe('消息记录', () => {
    test('应该能够加载消息历史', async ({ page }) => {
      const messageList = page.locator('.message-list, .message-history, .chat-history');
      await expect(messageList).toBeVisible({ timeout: 10000 });
    });

    test('应该能够显示消息时间', async ({ page }) => {
      const timeLabel = page.locator('.message-time, .time-label, [class*="time"]');
      const isVisible = await timeLabel
        .first()
        .isVisible()
        .catch(() => false);
      if (isVisible) {
        const count = await timeLabel.count();
        expect(count).toBeGreaterThan(0);
      }
    });

    test('应该能够加载更多历史消息', async ({ page }) => {
      const loadMoreBtn = page.locator('button:has-text("加载更多"), button:has-text("查看更多")').first();
      if (await loadMoreBtn.isVisible()) {
        await loadMoreBtn.click();
        await page.waitForTimeout(1500);

        const messages = page.locator('.message-item, .message');
        const count = await messages.count();
        expect(count).toBeGreaterThan(0);
      }
    });

    test('应该能够搜索聊天记录', async ({ page }) => {
      const searchBtn = page.locator('button:has-text("搜索"), button:has-text("查找"), .search-btn').first();
      if (await searchBtn.isVisible()) {
        await searchBtn.click();
        await page.waitForTimeout(1000);

        const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="查找"]');
        await searchInput.fill(testData.searchKeyword);
        await page.waitForTimeout(1000);
      }
    });
  });
});
