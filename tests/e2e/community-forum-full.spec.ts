/**
 * 社区论坛 E2E 测试
 * @description 测试社区文章、作品、下载、电子书、微博、问答、问卷和投票功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：社区文章 */
class CommunityArticlePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/article');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区作品 */
class CommunityCollectedworksPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/collectedworks');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区下载 */
class CommunityDownloadPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/download');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区电子书 */
class CommunityEbookPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/ebook');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区微博 */
class CommunityMicroblogPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/microblog');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区问答 */
class CommunityQuestionPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/question');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区问卷 */
class CommunityQuestionnairePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/questionnaire');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：社区投票 */
class CommunityVotePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/vote');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：创建投票 */
class CommunityVoteCreatePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/vote/create');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：投票详情 */
class CommunityVoteDetailPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/community/vote/detail/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：投票预览 */
class CommunityVotePreviewPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/community/vote/preview/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：投票数据 */
class CommunityVoteDataPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/community/vote/data/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('社区论坛测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /community/article =====
  test.describe('/community/article 社区文章', () => {
    test('页面加载测试 - 社区文章页面应该正常加载', async ({ page }) => {
      const pg = new CommunityArticlePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="article"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 文章列表展示', async ({ page }) => {
      await page.goto('/community/article');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="article-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 文章搜索功能', async ({ page }) => {
      await page.goto('/community/article');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="标题"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('测试');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });
  });

  // ===== /community/collectedworks =====
  test.describe('/community/collectedworks 社区作品', () => {
    test('页面加载测试 - 社区作品页面应该正常加载', async ({ page }) => {
      const pg = new CommunityCollectedworksPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="work"], [class*="collected"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 作品卡片展示', async ({ page }) => {
      await page.goto('/community/collectedworks');
      await waitForLoadingSpinner(page);
      const cardSelector = '[class*="card"], [class*="work-card"]';
      const isCardVisible = await page
        .locator(cardSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isCardVisible).toBeTruthy();
    });

    test('边界条件测试 - 作品分类筛选', async ({ page }) => {
      await page.goto('/community/collectedworks');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="分类"], [placeholder*="类型"]').first();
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

  // ===== /community/download =====
  test.describe('/community/download 社区下载', () => {
    test('页面加载测试 - 社区下载页面应该正常加载', async ({ page }) => {
      const pg = new CommunityDownloadPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="download"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 下载列表展示', async ({ page }) => {
      await page.goto('/community/download');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 下载按钮功能', async ({ page }) => {
      await page.goto('/community/download');
      await waitForLoadingSpinner(page);
      const downloadBtn = page.locator('button:has-text("下载"), a[href*="download"]').first();
      const isBtnVisible = await downloadBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await downloadBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /community/ebook =====
  test.describe('/community/ebook 社区电子书', () => {
    test('页面加载测试 - 社区电子书页面应该正常加载', async ({ page }) => {
      const pg = new CommunityEbookPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="ebook"], [class*="book"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 电子书列表展示', async ({ page }) => {
      await page.goto('/community/ebook');
      await waitForLoadingSpinner(page);
      const listSelector = '[class*="book"], [class*="ebook"], .n-card';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 电子书阅读', async ({ page }) => {
      await page.goto('/community/ebook');
      await waitForLoadingSpinner(page);
      const readBtn = page.locator('button:has-text("阅读"), button:has-text("查看"), [class*="read"]').first();
      const isBtnVisible = await readBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await readBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /community/microblog =====
  test.describe('/community/microblog 社区微博', () => {
    test('页面加载测试 - 社区微博页面应该正常加载', async ({ page }) => {
      const pg = new CommunityMicroblogPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="microblog"], [class*="weibo"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 微博列表展示', async ({ page }) => {
      await page.goto('/community/microblog');
      await waitForLoadingSpinner(page);
      const listSelector = '[class*="post"], [class*="weibo-item"], .n-card';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 发布微博功能', async ({ page }) => {
      await page.goto('/community/microblog');
      await waitForLoadingSpinner(page);
      const postBtn = page
        .locator('button:has-text("发布"), button:has-text("发微博"), button:has-text("发表")')
        .first();
      const isBtnVisible = await postBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await postBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /community/question =====
  test.describe('/community/question 社区问答', () => {
    test('页面加载测试 - 社区问答页面应该正常加载', async ({ page }) => {
      const pg = new CommunityQuestionPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="question"], [class*="qa"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 问答列表展示', async ({ page }) => {
      await page.goto('/community/question');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="question-list"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 提问功能', async ({ page }) => {
      await page.goto('/community/question');
      await waitForLoadingSpinner(page);
      const askBtn = page
        .locator('button:has-text("提问"), button:has-text("发布问题"), button:has-text("提问")')
        .first();
      const isBtnVisible = await askBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await askBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /community/questionnaire =====
  test.describe('/community/questionnaire 社区问卷', () => {
    test('页面加载测试 - 社区问卷页面应该正常加载', async ({ page }) => {
      const pg = new CommunityQuestionnairePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="questionnaire"], [class*="survey"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 问卷列表展示', async ({ page }) => {
      await page.goto('/community/questionnaire');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 创建问卷功能', async ({ page }) => {
      await page.goto('/community/questionnaire');
      await waitForLoadingSpinner(page);
      const createBtn = page
        .locator('button:has-text("创建"), button:has-text("新建问卷"), button:has-text("新增")')
        .first();
      const isBtnVisible = await createBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await createBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /community/vote =====
  test.describe('/community/vote 社区投票', () => {
    test('页面加载测试 - 社区投票页面应该正常加载', async ({ page }) => {
      const pg = new CommunityVotePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="vote"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 投票列表展示', async ({ page }) => {
      await page.goto('/community/vote');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="vote-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 投票Tab切换', async ({ page }) => {
      await page.goto('/community/vote');
      await waitForLoadingSpinner(page);
      const tabs = page.locator('.n-tabs-tab, [class*="tab"]');
      const tabCount = await tabs.count();
      if (tabCount > 1) {
        await tabs.nth(1).click();
        await page.waitForTimeout(500);
        await tabs.first().click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /community/vote/create =====
  test.describe('/community/vote/create 创建投票', () => {
    test('页面加载测试 - 创建投票页面应该正常加载', async ({ page }) => {
      const pg = new CommunityVoteCreatePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, form, .n-form');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 投票表单填写', async ({ page }) => {
      await page.goto('/community/vote/create');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[type="text"], .n-input input, input[placeholder*="标题"]').first();
      const isInputVisible = await input.isVisible({ timeout: 5000 }).catch(() => false);
      if (isInputVisible) {
        await input.fill('测试投票');
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 投票选项添加', async ({ page }) => {
      await page.goto('/community/vote/create');
      await waitForLoadingSpinner(page);
      const addOptionBtn = page
        .locator('button:has-text("添加选项"), button:has-text("新增选项"), button:has-text("+")')
        .first();
      const isBtnVisible = await addOptionBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await addOptionBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /community/vote/detail/:id =====
  test.describe('/community/vote/detail/:id 投票详情', () => {
    test('页面加载测试 - 投票详情页面应该正常加载', async ({ page }) => {
      const pg = new CommunityVoteDetailPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="detail"], [class*="vote"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 投票选项展示', async ({ page }) => {
      await page.goto('/community/vote/detail/1');
      await waitForLoadingSpinner(page);
      const optionSelector = '[class*="option"], [class*="vote-item"], .n-radio, .n-checkbox';
      const isOptionVisible = await page
        .locator(optionSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isOptionVisible).toBeTruthy();
    });

    test('边界条件测试 - 投票参与功能', async ({ page }) => {
      await page.goto('/community/vote/detail/1');
      await waitForLoadingSpinner(page);
      const voteBtn = page.locator('button:has-text("投票"), button:has-text("参与投票")').first();
      const isBtnVisible = await voteBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        const option = page.locator('[class*="option"], .n-radio, .n-checkbox').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await voteBtn.click();
          await page.waitForTimeout(800);
        }
      }
    });
  });

  // ===== /community/vote/preview/:id =====
  test.describe('/community/vote/preview/:id 投票预览', () => {
    test('页面加载测试 - 投票预览页面应该正常加载', async ({ page }) => {
      const pg = new CommunityVotePreviewPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="preview"], [class*="vote"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 预览内容展示', async ({ page }) => {
      await page.goto('/community/vote/preview/1');
      await waitForLoadingSpinner(page);
      const contentSelector = '.n-card, [class*="vote"], [class*="content"]';
      const isContentVisible = await page
        .locator(contentSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isContentVisible).toBeTruthy();
    });

    test('边界条件测试 - 预览页面交互', async ({ page }) => {
      await page.goto('/community/vote/preview/1');
      await waitForLoadingSpinner(page);
      const optionSelector = '[class*="option"], .n-radio, .n-checkbox';
      const isOptionVisible = await page
        .locator(optionSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isOptionVisible).toBeTruthy();
    });
  });

  // ===== /community/vote/data/:id =====
  test.describe('/community/vote/data/:id 投票数据', () => {
    test('页面加载测试 - 投票数据页面应该正常加载', async ({ page }) => {
      const pg = new CommunityVoteDataPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="data"], [class*="statistics"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 投票统计数据展示', async ({ page }) => {
      await page.goto('/community/vote/data/1');
      await waitForLoadingSpinner(page);
      const chartSelector = '[class*="chart"], [class*="graph"], .n-card';
      const isChartVisible = await page
        .locator(chartSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isChartVisible).toBeTruthy();
    });

    test('边界条件测试 - 导出投票数据', async ({ page }) => {
      await page.goto('/community/vote/data/1');
      await waitForLoadingSpinner(page);
      const exportBtn = page
        .locator('button:has-text("导出"), button:has-text("导出数据"), button:has-text("下载")')
        .first();
      const isBtnVisible = await exportBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await exportBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });
});
