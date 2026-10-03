/**
 * CMS市场HHY E2E 测试
 * @description 测试CMS文章、分类、链接、留言、消息、备案、域名、SEO、站点、轮播、合作伙伴、友情链接、党员、人物档案、HHY所有子页面和市场所有子页面
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：CMS文章 */
class CmsArticlePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/article');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS分类 */
class CmsCategoryPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/category');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS链接 */
class CmsLinkPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/link');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS留言板 */
class CmsGuestbookPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/guestbook');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS消息 */
class CmsMessagePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/message');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS备案 */
class CmsBeianPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/beian');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS域名 */
class CmsDomainPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/domain');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS SEO */
class CmsSeoPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/seo');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS站点 */
class CmsSitePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/site');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS轮播 */
class CmsCarouselPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/carousel');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS合作伙伴 */
class CmsPartnerPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/partner');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS友情链接 */
class CmsFriendshipLinkPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/friendship-link');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS党员 */
class CmsPartyMemberPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/party-member');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：CMS人物档案 */
class CmsPersonArchivePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/cms/person-archive');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：HHY首页 */
class HhyHomePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/hhy');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：市场首页 */
class MarketHomePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/market');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：招标列表 */
class MarketTenderListPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/market/tender/list');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：招标详情 */
class MarketTenderDetailPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/market/tender/detail/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：发布招标 */
class MarketTenderPublishPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/market/tender/publish');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：市场论坛 */
class MarketForumPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/market/forum');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：市场模块 */
class MarketModulePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/market/module');
    await waitForLoadingSpinner(this.page);
  }
}

const checkTableOrEmpty = async (page: Page, route: string) => {
  await page.goto(route);
  await waitForLoadingSpinner(page);
  const isTable = await page
    .locator('.n-data-table, [class*="data-table"]')
    .first()
    .isVisible({ timeout: 5000 })
    .catch(() => false);
  if (isTable) return;
  const isEmpty = await page
    .locator('.n-empty, [class*="empty"]')
    .first()
    .isVisible({ timeout: 3000 })
    .catch(() => false);
  expect(isEmpty).toBeTruthy();
};

test.describe('CMS市场HHY测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /cms/article =====
  test.describe('/cms/article CMS文章', () => {
    test('页面加载测试 - CMS文章页面应该正常加载', async ({ page }) => {
      const pg = new CmsArticlePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="article"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 文章列表展示', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/article');
    });

    test('边界条件测试 - 文章搜索功能', async ({ page }) => {
      await page.goto('/cms/article');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="标题"], .n-input input')
        .first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('测试');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });
  });

  // ===== /cms/category =====
  test.describe('/cms/category CMS分类', () => {
    test('页面加载测试 - CMS分类页面应该正常加载', async ({ page }) => {
      const pg = new CmsCategoryPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="category"], [class*="tree"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 分类树展示', async ({ page }) => {
      await page.goto('/cms/category');
      await waitForLoadingSpinner(page);
      const treeSelector = '.n-tree, [class*="tree"], .n-data-table';
      const isTreeVisible = await page
        .locator(treeSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTreeVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增分类', async ({ page }) => {
      await page.goto('/cms/category');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加"), button:has-text("创建")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/link =====
  test.describe('/cms/link CMS链接', () => {
    test('页面加载测试 - CMS链接页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/link');
    });

    test('核心交互测试 - 链接列表展示', async ({ page }) => {
      await page.goto('/cms/link');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增链接', async ({ page }) => {
      await page.goto('/cms/link');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/guestbook =====
  test.describe('/cms/guestbook CMS留言板', () => {
    test('页面加载测试 - CMS留言板页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/guestbook');
    });

    test('核心交互测试 - 留言列表展示', async ({ page }) => {
      await page.goto('/cms/guestbook');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 回复留言功能', async ({ page }) => {
      await page.goto('/cms/guestbook');
      await waitForLoadingSpinner(page);
      const replyBtn = page.locator('button:has-text("回复"), button:has-text("查看")').first();
      if (await replyBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await replyBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/message =====
  test.describe('/cms/message CMS消息', () => {
    test('页面加载测试 - CMS消息页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/message');
    });

    test('核心交互测试 - 消息列表展示', async ({ page }) => {
      await page.goto('/cms/message');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="message"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 消息已读功能', async ({ page }) => {
      await page.goto('/cms/message');
      await waitForLoadingSpinner(page);
      const markBtn = page.locator('button:has-text("标记已读"), button:has-text("全部已读")').first();
      if (await markBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await markBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/beian =====
  test.describe('/cms/beian CMS备案', () => {
    test('页面加载测试 - CMS备案页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/beian');
    });

    test('核心交互测试 - 备案信息展示', async ({ page }) => {
      await page.goto('/cms/beian');
      await waitForLoadingSpinner(page);
      const container = page.locator('.n-layout, .n-card, [class*="beian"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('边界条件测试 - 备案编辑功能', async ({ page }) => {
      await page.goto('/cms/beian');
      await waitForLoadingSpinner(page);
      const editBtn = page.locator('button:has-text("编辑"), button:has-text("配置")').first();
      if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await editBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/domain =====
  test.describe('/cms/domain CMS域名', () => {
    test('页面加载测试 - CMS域名页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/domain');
    });

    test('核心交互测试 - 域名列表展示', async ({ page }) => {
      await page.goto('/cms/domain');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 添加域名', async ({ page }) => {
      await page.goto('/cms/domain');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("添加"), button:has-text("新增域名")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/seo =====
  test.describe('/cms/seo CMS SEO', () => {
    test('页面加载测试 - CMS SEO页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/seo');
    });

    test('核心交互测试 - SEO配置展示', async ({ page }) => {
      await page.goto('/cms/seo');
      await waitForLoadingSpinner(page);
      const formSelector = '.n-form, form, [class*="form"]';
      const isFormVisible = await page
        .locator(formSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isFormVisible).toBeTruthy();
    });

    test('边界条件测试 - SEO表单填写', async ({ page }) => {
      await page.goto('/cms/seo');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[placeholder*="关键词"], input[placeholder*="描述"], .n-input input').first();
      if (await input.isVisible({ timeout: 3000 }).catch(() => false)) {
        await input.fill('SEO测试关键词');
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/site =====
  test.describe('/cms/site CMS站点', () => {
    test('页面加载测试 - CMS站点页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/site');
    });

    test('核心交互测试 - 站点列表展示', async ({ page }) => {
      await page.goto('/cms/site');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="site"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 站点配置功能', async ({ page }) => {
      await page.goto('/cms/site');
      await waitForLoadingSpinner(page);
      const configBtn = page.locator('button:has-text("配置"), button:has-text("编辑")').first();
      if (await configBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await configBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/carousel =====
  test.describe('/cms/carousel CMS轮播', () => {
    test('页面加载测试 - CMS轮播页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/carousel');
    });

    test('核心交互测试 - 轮播列表展示', async ({ page }) => {
      await page.goto('/cms/carousel');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="carousel"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增轮播图', async ({ page }) => {
      await page.goto('/cms/carousel');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加轮播")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/partner =====
  test.describe('/cms/partner CMS合作伙伴', () => {
    test('页面加载测试 - CMS合作伙伴页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/partner');
    });

    test('核心交互测试 - 合作伙伴列表展示', async ({ page }) => {
      await page.goto('/cms/partner');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增合作伙伴', async ({ page }) => {
      await page.goto('/cms/partner');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/friendship-link =====
  test.describe('/cms/friendship-link CMS友情链接', () => {
    test('页面加载测试 - CMS友情链接页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/friendship-link');
    });

    test('核心交互测试 - 友情链接列表展示', async ({ page }) => {
      await page.goto('/cms/friendship-link');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增友情链接', async ({ page }) => {
      await page.goto('/cms/friendship-link');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加链接")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/party-member =====
  test.describe('/cms/party-member CMS党员', () => {
    test('页面加载测试 - CMS党员页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/party-member');
    });

    test('核心交互测试 - 党员列表展示', async ({ page }) => {
      await page.goto('/cms/party-member');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增党员', async ({ page }) => {
      await page.goto('/cms/party-member');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加党员")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /cms/person-archive =====
  test.describe('/cms/person-archive CMS人物档案', () => {
    test('页面加载测试 - CMS人物档案页面应该正常加载', async ({ page }) => {
      await checkTableOrEmpty(page, '/cms/person-archive');
    });

    test('核心交互测试 - 人物档案列表展示', async ({ page }) => {
      await page.goto('/cms/person-archive');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 查看人物档案详情', async ({ page }) => {
      await page.goto('/cms/person-archive');
      await waitForLoadingSpinner(page);
      const detailBtn = page.locator('button:has-text("详情"), button:has-text("查看"), table tr').first();
      if (await detailBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await detailBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /hhy/* =====
  test.describe('/hhy/* HHY所有子页面', () => {
    test('页面加载测试 - HHY首页应该正常加载', async ({ page }) => {
      const pg = new HhyHomePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - HHY子页面导航', async ({ page }) => {
      await page.goto('/hhy');
      await waitForLoadingSpinner(page);
      const menuItem = page.locator('[class*="menu-item"], [role="menuitem"], .n-menu-item').first();
      if (await menuItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await menuItem.click();
        await page.waitForTimeout(1000);
      }
    });

    test('边界条件测试 - HHY内容展示', async ({ page }) => {
      await page.goto('/hhy');
      await waitForLoadingSpinner(page);
      const contentSelector = '.n-card, [class*="content"], .n-data-table';
      const isContentVisible = await page
        .locator(contentSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isContentVisible).toBeTruthy();
    });
  });

  // ===== /market/* =====
  test.describe('/market/* 市场所有子页面', () => {
    test('页面加载测试 - 市场首页应该正常加载', async ({ page }) => {
      const pg = new MarketHomePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 市场子页面导航', async ({ page }) => {
      await page.goto('/market');
      await waitForLoadingSpinner(page);
      const menuItem = page.locator('[class*="menu-item"], [role="menuitem"], .n-menu-item').first();
      if (await menuItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await menuItem.click();
        await page.waitForTimeout(1000);
      }
    });

    test('边界条件测试 - 市场内容展示', async ({ page }) => {
      await page.goto('/market');
      await waitForLoadingSpinner(page);
      const contentSelector = '.n-card, [class*="content"], .n-data-table';
      const isContentVisible = await page
        .locator(contentSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isContentVisible).toBeTruthy();
    });
  });

  // ===== /market/tender =====
  test.describe('/market/tender 招标', () => {
    test('页面加载测试 - 招标首页应该正常加载', async ({ page }) => {
      await page.goto('/market/tender');
      await waitForLoadingSpinner(page);
      const container = page.locator('.n-layout, .n-card');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 招标列表展示', async ({ page }) => {
      await page.goto('/market/tender');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="tender-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 招标筛选功能', async ({ page }) => {
      await page.goto('/market/tender');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="状态"], [placeholder*="类型"]').first();
      if (await filterSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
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

  // ===== /market/tender/list =====
  test.describe('/market/tender/list 招标列表', () => {
    test('页面加载测试 - 招标列表页面应该正常加载', async ({ page }) => {
      const pg = new MarketTenderListPage(page);
      await pg.goto();
      await checkTableOrEmpty(page, '/market/tender/list');
    });

    test('核心交互测试 - 招标列表搜索', async ({ page }) => {
      await page.goto('/market/tender/list');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="招标"], .n-input input')
        .first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('测试');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });

    test('边界条件测试 - 招标列表分页', async ({ page }) => {
      await page.goto('/market/tender/list');
      await waitForLoadingSpinner(page);
      const pagination = page.locator('.n-pagination');
      if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
        const nextBtn = page.locator('.n-pagination .n-button--text-type').last();
        if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await nextBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });

  // ===== /market/tender/detail/:id =====
  test.describe('/market/tender/detail/:id 招标详情', () => {
    test('页面加载测试 - 招标详情页面应该正常加载', async ({ page }) => {
      const pg = new MarketTenderDetailPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, [class*="detail"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 招标详情内容展示', async ({ page }) => {
      await page.goto('/market/tender/detail/1');
      await waitForLoadingSpinner(page);
      const contentSelector = '.n-card, [class*="detail"], [class*="content"]';
      const isContentVisible = await page
        .locator(contentSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isContentVisible).toBeTruthy();
    });

    test('边界条件测试 - 招标报名功能', async ({ page }) => {
      await page.goto('/market/tender/detail/1');
      await waitForLoadingSpinner(page);
      const applyBtn = page
        .locator('button:has-text("报名"), button:has-text("参与投标"), button:has-text("投标")')
        .first();
      if (await applyBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await applyBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /market/tender/publish =====
  test.describe('/market/tender/publish 发布招标', () => {
    test('页面加载测试 - 发布招标页面应该正常加载', async ({ page }) => {
      const pg = new MarketTenderPublishPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, form, .n-form');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 招标表单填写', async ({ page }) => {
      await page.goto('/market/tender/publish');
      await waitForLoadingSpinner(page);
      const input = page.locator('input[type="text"], .n-input input, input[placeholder*="标题"]').first();
      if (await input.isVisible({ timeout: 5000 }).catch(() => false)) {
        await input.fill('测试招标项目');
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 招标发布提交', async ({ page }) => {
      await page.goto('/market/tender/publish');
      await waitForLoadingSpinner(page);
      const submitBtn = page
        .locator('button:has-text("发布"), button:has-text("提交"), button:has-text("创建")')
        .first();
      if (await submitBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await submitBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /market/forum =====
  test.describe('/market/forum 市场论坛', () => {
    test('页面加载测试 - 市场论坛页面应该正常加载', async ({ page }) => {
      const pg = new MarketForumPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="forum"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 论坛帖子列表', async ({ page }) => {
      await page.goto('/market/forum');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="post"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 发布帖子功能', async ({ page }) => {
      await page.goto('/market/forum');
      await waitForLoadingSpinner(page);
      const postBtn = page.locator('button:has-text("发帖"), button:has-text("发布"), button:has-text("发表")').first();
      if (await postBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await postBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /market/module =====
  test.describe('/market/module 市场模块', () => {
    test('页面加载测试 - 市场模块页面应该正常加载', async ({ page }) => {
      const pg = new MarketModulePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="module"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 模块列表展示', async ({ page }) => {
      await page.goto('/market/module');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 模块配置功能', async ({ page }) => {
      await page.goto('/market/module');
      await waitForLoadingSpinner(page);
      const configBtn = page.locator('button:has-text("配置"), button:has-text("编辑")').first();
      if (await configBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await configBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });
});
