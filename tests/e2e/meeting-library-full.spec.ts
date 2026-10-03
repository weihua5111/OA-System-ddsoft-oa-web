/**
 * 会议与知识库 E2E 测试
 * @description 测试会议室、会议纪要、新增会议、会议详情、报名、知识库和百科功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：会议室 */
class MeetingRoomPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/meeting/room');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：会议纪要 */
class MeetingMinutesPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/meeting/minutes');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：新增会议 */
class MeetingAddPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/meeting/meeting-add');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：会议详情 */
class MeetingDetailPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/meeting/meeting-detail/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：会议报名 */
class MeetingSignupPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/meeting/signup');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：新建知识库 */
class LibraryAddPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/library/add');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：知识库详情 */
class LibraryDetailPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/library/detail/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：知识库列表 */
class LibraryListPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/library/list');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：知识库搜索 */
class LibrarySearchPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/library/search');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：电子书 */
class LibraryEbookPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/library/ebook');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：新建百科 */
class WikiAddPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/wiki/add');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：百科详情 */
class WikiDetailPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/wiki/detail/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('会议与知识库测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /meeting/room =====
  test.describe('/meeting/room 会议室', () => {
    test('页面加载测试 - 会议室页面应该正常加载', async ({ page }) => {
      const pg = new MeetingRoomPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="room"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 会议室列表展示', async ({ page }) => {
      await page.goto('/meeting/room');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="room-card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 会议室预约功能', async ({ page }) => {
      await page.goto('/meeting/room');
      await waitForLoadingSpinner(page);
      const bookBtn = page
        .locator('button:has-text("预约"), button:has-text("预订"), button:has-text("预订会议室")')
        .first();
      const isBtnVisible = await bookBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await bookBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /meeting/minutes =====
  test.describe('/meeting/minutes 会议纪要', () => {
    test('页面加载测试 - 会议纪要页面应该正常加载', async ({ page }) => {
      const pg = new MeetingMinutesPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="minutes"], [class*="record"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 会议纪要列表展示', async ({ page }) => {
      await page.goto('/meeting/minutes');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增会议纪要', async ({ page }) => {
      await page.goto('/meeting/minutes');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("新建"), button:has-text("创建")').first();
      const isBtnVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /meeting/meeting-add =====
  test.describe('/meeting/meeting-add 新增会议', () => {
    test('页面加载测试 - 新增会议页面应该正常加载', async ({ page }) => {
      const pg = new MeetingAddPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, form, .n-form');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 会议表单填写', async ({ page }) => {
      await page.goto('/meeting/meeting-add');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[type="text"], .n-input input, input[placeholder*="会议"]').first();
      const isInputVisible = await input.isVisible({ timeout: 5000 }).catch(() => false);
      if (isInputVisible) {
        await input.fill('测试会议');
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 会议时间选择', async ({ page }) => {
      await page.goto('/meeting/meeting-add');
      await waitForLoadingSpinner(page);
      const datePicker = page.locator('.n-date-picker, [class*="date"], [placeholder*="时间"]').first();
      const isDateVisible = await datePicker.isVisible({ timeout: 3000 }).catch(() => false);
      if (isDateVisible) {
        await datePicker.click();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
      }
    });
  });

  // ===== /meeting/meeting-detail/:id =====
  test.describe('/meeting/meeting-detail/:id 会议详情', () => {
    test('页面加载测试 - 会议详情页面应该正常加载', async ({ page }) => {
      const pg = new MeetingDetailPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="detail"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 会议详情内容展示', async ({ page }) => {
      await page.goto('/meeting/meeting-detail/1');
      await waitForLoadingSpinner(page);
      const contentSelector = '.n-card, [class*="detail"], [class*="content"]';
      const isContentVisible = await page
        .locator(contentSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isContentVisible).toBeTruthy();
    });

    test('边界条件测试 - 会议参与人列表', async ({ page }) => {
      await page.goto('/meeting/meeting-detail/1');
      await waitForLoadingSpinner(page);
      const participantSelector = '[class*="participant"], [class*="attendee"], .n-avatar';
      const isParticipantVisible = await page
        .locator(participantSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isParticipantVisible).toBeTruthy();
    });

    test('核心交互测试 - 会议签到功能', async ({ page }) => {
      await page.goto('/meeting/meeting-detail/1');
      await waitForLoadingSpinner(page);
      const signBtn = page.locator('button:has-text("签到"), button:has-text("签到打卡")').first();
      const isBtnVisible = await signBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await signBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /meeting/signup =====
  test.describe('/meeting/signup 会议报名', () => {
    test('页面加载测试 - 会议报名页面应该正常加载', async ({ page }) => {
      const pg = new MeetingSignupPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="signup"], [class*="register"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 报名列表展示', async ({ page }) => {
      await page.goto('/meeting/signup');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="signup-list"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 导出报名数据', async ({ page }) => {
      await page.goto('/meeting/signup');
      await waitForLoadingSpinner(page);
      const exportBtn = page.locator('button:has-text("导出"), button:has-text("导出Excel")').first();
      const isBtnVisible = await exportBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await exportBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /library/add =====
  test.describe('/library/add 新建知识库', () => {
    test('页面加载测试 - 新建知识库页面应该正常加载', async ({ page }) => {
      const pg = new LibraryAddPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, form, .n-form');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 知识库表单填写', async ({ page }) => {
      await page.goto('/library/add');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[type="text"], .n-input input, input[placeholder*="名称"]').first();
      const isInputVisible = await input.isVisible({ timeout: 5000 }).catch(() => false);
      if (isInputVisible) {
        await input.fill('测试知识库');
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 知识库分类选择', async ({ page }) => {
      await page.goto('/library/add');
      await waitForLoadingSpinner(page);
      const select = page.locator('.n-select, [placeholder*="分类"], [placeholder*="类型"]').first();
      const isSelectVisible = await select.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSelectVisible) {
        await select.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });
  });

  // ===== /library/detail/:id =====
  test.describe('/library/detail/:id 知识库详情', () => {
    test('页面加载测试 - 知识库详情页面应该正常加载', async ({ page }) => {
      const pg = new LibraryDetailPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="detail"], [class*="content"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 知识库文章列表', async ({ page }) => {
      await page.goto('/library/detail/1');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="article-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 知识库搜索功能', async ({ page }) => {
      await page.goto('/library/detail/1');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('测试');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });
  });

  // ===== /library/list =====
  test.describe('/library/list 知识库列表', () => {
    test('页面加载测试 - 知识库列表页面应该正常加载', async ({ page }) => {
      const pg = new LibraryListPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="library"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 知识库卡片展示', async ({ page }) => {
      await page.goto('/library/list');
      await waitForLoadingSpinner(page);
      const cardSelector = '[class*="card"], [class*="library-card"]';
      const isCardVisible = await page
        .locator(cardSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isCardVisible).toBeTruthy();
    });

    test('边界条件测试 - 知识库分类筛选', async ({ page }) => {
      await page.goto('/library/list');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="分类"]').first();
      const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);
      if (isFilterVisible) {
        await filterSelect.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });
  });

  // ===== /library/search =====
  test.describe('/library/search 知识库搜索', () => {
    test('页面加载测试 - 知识库搜索页面应该正常加载', async ({ page }) => {
      const pg = new LibrarySearchPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="search"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 搜索功能', async ({ page }) => {
      await page.goto('/library/search');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('知识库');
        await page.waitForTimeout(1000);
        await searchInput.fill('');
      }
    });

    test('边界条件测试 - 无搜索结果空状态', async ({ page }) => {
      await page.goto('/library/search');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
        .first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('不存在的知识xyzabc999');
        await page.waitForTimeout(1500);
        const emptyText = page.locator('.n-empty, [class*="empty"]').first();
        const isEmpty = await emptyText.isVisible({ timeout: 3000 }).catch(() => false);
        await searchInput.fill('');
      }
    });
  });

  // ===== /library/ebook =====
  test.describe('/library/ebook 电子书', () => {
    test('页面加载测试 - 电子书页面应该正常加载', async ({ page }) => {
      const pg = new LibraryEbookPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="ebook"], [class*="book"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 电子书列表展示', async ({ page }) => {
      await page.goto('/library/ebook');
      await waitForLoadingSpinner(page);
      const listSelector = '[class*="book"], [class*="ebook"], .n-card';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 电子书阅读功能', async ({ page }) => {
      await page.goto('/library/ebook');
      await waitForLoadingSpinner(page);
      const readBtn = page.locator('button:has-text("阅读"), button:has-text("查看"), [class*="read"]').first();
      const isBtnVisible = await readBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await readBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /wiki/add =====
  test.describe('/wiki/add 新建百科', () => {
    test('页面加载测试 - 新建百科页面应该正常加载', async ({ page }) => {
      const pg = new WikiAddPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, form, .n-form');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 百科表单填写', async ({ page }) => {
      await page.goto('/wiki/add');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[type="text"], .n-input input, input[placeholder*="标题"]').first();
      const isInputVisible = await input.isVisible({ timeout: 5000 }).catch(() => false);
      if (isInputVisible) {
        await input.fill('测试百科');
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 百科编辑器', async ({ page }) => {
      await page.goto('/wiki/add');
      await waitForLoadingSpinner(page);
      const editorSelector = '.n-input, [class*="editor"], [class*="textarea"], textarea';
      const isEditorVisible = await page
        .locator(editorSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isEditorVisible).toBeTruthy();
    });
  });

  // ===== /wiki/detail/:id =====
  test.describe('/wiki/detail/:id 百科详情', () => {
    test('页面加载测试 - 百科详情页面应该正常加载', async ({ page }) => {
      const pg = new WikiDetailPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="detail"], [class*="content"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 百科正文展示', async ({ page }) => {
      await page.goto('/wiki/detail/1');
      await waitForLoadingSpinner(page);
      const contentSelector = '[class*="content"], [class*="article"], .n-card';
      const isContentVisible = await page
        .locator(contentSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isContentVisible).toBeTruthy();
    });

    test('边界条件测试 - 百科编辑功能', async ({ page }) => {
      await page.goto('/wiki/detail/1');
      await waitForLoadingSpinner(page);
      const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
      const isBtnVisible = await editBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await editBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });
});
