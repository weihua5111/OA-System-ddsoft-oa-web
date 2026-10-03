/**
 * 业务高级功能 E2E 测试
 * @description 测试业务组合、专题系统、专题、会话、问答、问卷、轮播、模块和学院功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：业务组合 */
class PortfolioPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/business/portfolio');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：业务专题 */
class BusinessSpecialPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/business/special');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：专题系统 */
class SpecialsystemPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/specialsystem');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：工作记录 */
class WorkrecordPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/workrecord');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：会话 */
class SessionPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/session');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：问答 */
class QuestionPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/question');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：问卷 */
class QuestionnairePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/questionnaire');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：轮播管理 */
class CarouselPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/carousel');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：轮播列表 */
class CarouselListPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/carousel/list');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：编辑轮播 */
class CarouselEditPage {
  constructor(private page: Page) {}
  async goto(id = '1') {
    await this.page.goto(`/carousel/edit/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：模块管理 */
class ModulePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/module');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：学院模块 */
class ModuleCollegePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/module/college');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：百科模块 */
class ModuleEncyclopediaPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/module/encyclopedia');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：问答模块 */
class ModuleQaPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/module/qa');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：学院 */
class CollegePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/college');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：回答 */
class AnswerPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/answer');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('业务高级功能测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /business/portfolio =====
  test.describe('/business/portfolio 业务组合', () => {
    test('页面加载测试 - 业务组合页面应该正常加载', async ({ page }) => {
      const pg = new PortfolioPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="portfolio"], [class*="business"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 业务组合列表展示', async ({ page }) => {
      await page.goto('/business/portfolio');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 业务组合筛选', async ({ page }) => {
      await page.goto('/business/portfolio');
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

  // ===== /business/special =====
  test.describe('/business/special 业务专题', () => {
    test('页面加载测试 - 业务专题页面应该正常加载', async ({ page }) => {
      const pg = new BusinessSpecialPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="special"], [class*="topic"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 专题列表展示', async ({ page }) => {
      await page.goto('/business/special');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 专题详情查看', async ({ page }) => {
      await page.goto('/business/special');
      await waitForLoadingSpinner(page);
      const firstItem = page.locator('[class*="card"], table tr').first();
      if (await firstItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstItem.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /specialsystem =====
  test.describe('/specialsystem 专题系统', () => {
    test('页面加载测试 - 专题系统页面应该正常加载', async ({ page }) => {
      const pg = new SpecialsystemPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="special"], [class*="system"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 专题系统模块展示', async ({ page }) => {
      await page.goto('/specialsystem');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 专题系统导航', async ({ page }) => {
      await page.goto('/specialsystem');
      await waitForLoadingSpinner(page);
      const menuItem = page.locator('[class*="menu-item"], [role="menuitem"]').first();
      if (await menuItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await menuItem.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /workrecord =====
  test.describe('/workrecord 工作记录', () => {
    test('页面加载测试 - 工作记录页面应该正常加载', async ({ page }) => {
      const pg = new WorkrecordPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="workrecord"], [class*="work"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 工作记录列表展示', async ({ page }) => {
      await page.goto('/workrecord');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="record"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增工作记录', async ({ page }) => {
      await page.goto('/workrecord');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加"), button:has-text("记录")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /session =====
  test.describe('/session 会话', () => {
    test('页面加载测试 - 会话页面应该正常加载', async ({ page }) => {
      const pg = new SessionPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="session"], [class*="chat"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 会话列表展示', async ({ page }) => {
      await page.goto('/session');
      await waitForLoadingSpinner(page);
      const listSelector = '[class*="session"], [class*="chat-list"], .n-card';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新建会话功能', async ({ page }) => {
      await page.goto('/session');
      await waitForLoadingSpinner(page);
      const newBtn = page.locator('button:has-text("新建"), button:has-text("发起会话"), button:has-text("+")').first();
      if (await newBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await newBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /question =====
  test.describe('/question 问答', () => {
    test('页面加载测试 - 问答页面应该正常加载', async ({ page }) => {
      const pg = new QuestionPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="question"], [class*="qa"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 问答列表展示', async ({ page }) => {
      await page.goto('/question');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="question-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 提问功能', async ({ page }) => {
      await page.goto('/question');
      await waitForLoadingSpinner(page);
      const askBtn = page
        .locator('button:has-text("提问"), button:has-text("发布问题"), button:has-text("提问")')
        .first();
      if (await askBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await askBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /questionnaire =====
  test.describe('/questionnaire 问卷', () => {
    test('页面加载测试 - 问卷页面应该正常加载', async ({ page }) => {
      const pg = new QuestionnairePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="questionnaire"], [class*="survey"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 问卷列表展示', async ({ page }) => {
      await page.goto('/questionnaire');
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
      await page.goto('/questionnaire');
      await waitForLoadingSpinner(page);
      const createBtn = page
        .locator('button:has-text("创建"), button:has-text("新建问卷"), button:has-text("新增")')
        .first();
      if (await createBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await createBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /carousel =====
  test.describe('/carousel 轮播管理', () => {
    test('页面加载测试 - 轮播管理页面应该正常加载', async ({ page }) => {
      const pg = new CarouselPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="carousel"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 轮播列表展示', async ({ page }) => {
      await page.goto('/carousel');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="carousel-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增轮播图', async ({ page }) => {
      await page.goto('/carousel');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加轮播")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /carousel/list =====
  test.describe('/carousel/list 轮播列表', () => {
    test('页面加载测试 - 轮播列表页面应该正常加载', async ({ page }) => {
      const pg = new CarouselListPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="carousel"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 轮播列表展示', async ({ page }) => {
      await page.goto('/carousel/list');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 轮播排序功能', async ({ page }) => {
      await page.goto('/carousel/list');
      await waitForLoadingSpinner(page);
      const sortBtn = page.locator('button:has-text("排序"), button:has-text("调整顺序")').first();
      if (await sortBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await sortBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /carousel/edit/:id =====
  test.describe('/carousel/edit/:id 编辑轮播', () => {
    test('页面加载测试 - 编辑轮播页面应该正常加载', async ({ page }) => {
      const pg = new CarouselEditPage(page);
      await pg.goto('1');
      const container = page.locator('.n-layout, .n-card, form, .n-form');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 轮播表单展示', async ({ page }) => {
      await page.goto('/carousel/edit/1');
      await waitForLoadingSpinner(page);
      const formSelector = '.n-form, form, [class*="form"]';
      const isFormVisible = await page
        .locator(formSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isFormVisible).toBeTruthy();
    });

    test('边界条件测试 - 轮播图片上传', async ({ page }) => {
      await page.goto('/carousel/edit/1');
      await waitForLoadingSpinner(page);
      const uploadArea = page.locator('[class*="upload"], input[type="file"], [class*="avatar"]').first();
      if (await uploadArea.isVisible({ timeout: 3000 }).catch(() => false)) {
        await uploadArea.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /module =====
  test.describe('/module 模块管理', () => {
    test('页面加载测试 - 模块管理页面应该正常加载', async ({ page }) => {
      const pg = new ModulePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="module"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 模块列表展示', async ({ page }) => {
      await page.goto('/module');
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
      await page.goto('/module');
      await waitForLoadingSpinner(page);
      const configBtn = page.locator('button:has-text("配置"), button:has-text("编辑")').first();
      if (await configBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await configBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /module/college =====
  test.describe('/module/college 学院模块', () => {
    test('页面加载测试 - 学院模块页面应该正常加载', async ({ page }) => {
      const pg = new ModuleCollegePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="college"], [class*="module"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 学院课程列表', async ({ page }) => {
      await page.goto('/module/college');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 学院筛选功能', async ({ page }) => {
      await page.goto('/module/college');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="筛选"], [placeholder*="分类"]').first();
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

  // ===== /module/encyclopedia =====
  test.describe('/module/encyclopedia 百科模块', () => {
    test('页面加载测试 - 百科模块页面应该正常加载', async ({ page }) => {
      const pg = new ModuleEncyclopediaPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="encyclopedia"], [class*="wiki"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 百科词条列表', async ({ page }) => {
      await page.goto('/module/encyclopedia');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 新增百科词条', async ({ page }) => {
      await page.goto('/module/encyclopedia');
      await waitForLoadingSpinner(page);
      const addBtn = page.locator('button:has-text("新增"), button:has-text("添加词条")').first();
      if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await addBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /module/qa =====
  test.describe('/module/qa 问答模块', () => {
    test('页面加载测试 - 问答模块页面应该正常加载', async ({ page }) => {
      const pg = new ModuleQaPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="qa"], [class*="question"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 问答列表展示', async ({ page }) => {
      await page.goto('/module/qa');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 问答搜索功能', async ({ page }) => {
      await page.goto('/module/qa');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="问答"], .n-input input')
        .first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('测试');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });
  });

  // ===== /college =====
  test.describe('/college 学院', () => {
    test('页面加载测试 - 学院页面应该正常加载', async ({ page }) => {
      const pg = new CollegePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="college"], [class*="study"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 学院课程展示', async ({ page }) => {
      await page.goto('/college');
      await waitForLoadingSpinner(page);
      const listSelector = '[class*="course"], [class*="card"], .n-card';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 学院学习功能', async ({ page }) => {
      await page.goto('/college');
      await waitForLoadingSpinner(page);
      const learnBtn = page
        .locator('button:has-text("学习"), button:has-text("开始学习"), button:has-text("查看")')
        .first();
      if (await learnBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await learnBtn.click();
        await page.waitForTimeout(800);
      }
    });
  });

  // ===== /answer =====
  test.describe('/answer 回答', () => {
    test('页面加载测试 - 回答页面应该正常加载', async ({ page }) => {
      const pg = new AnswerPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="answer"], [class*="response"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 回答列表展示', async ({ page }) => {
      await page.goto('/answer');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="answer-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 回答详情查看', async ({ page }) => {
      await page.goto('/answer');
      await waitForLoadingSpinner(page);
      const firstRow = page.locator('table tr, [class*="row"]').first();
      if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstRow.click();
        await page.waitForTimeout(1000);
      }
    });
  });
});
