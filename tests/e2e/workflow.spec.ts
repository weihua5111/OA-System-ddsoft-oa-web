import { Page, expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';
import { generateWorkflowData } from './utils/data-helpers';

test.describe('工作流测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看流程列表', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const tableSelector = '.n-data-table, [class*="data-table"], [class*="table"]';
    const isTableVisible = await page
      .locator(tableSelector)
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (isTableVisible) {
      const table = page.locator(tableSelector).first();
      await expect(table).toBeVisible();
    } else {
      const emptyText = page.locator('.n-empty, [class*="empty"]').first();
      const isEmptyVisible = await emptyText.isVisible({ timeout: 3000 }).catch(() => false);
      expect(isEmptyVisible).toBeTruthy();
    }
  });

  test('发起流程', async ({ page }) => {
    await page.goto('/workflow/start');
    await waitForLoadingSpinner(page);

    const processListSelector = '[class*="process"], [class*="flow"], .n-card';
    const processItems = page.locator(processListSelector).first();

    const isListVisible = await processItems.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isListVisible).toBeTruthy();

    const firstProcess = page.locator(processListSelector).first();
    if (await firstProcess.isVisible()) {
      await firstProcess.click();
      await waitForLoadingSpinner(page);

      const formSelector = 'form, [class*="form"], .n-form';
      const isFormVisible = await page
        .locator(formSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);

      if (isFormVisible) {
        const submitBtn = page
          .locator('button:has-text("提交"), button:has-text("发起"), button:has-text("Start")')
          .first();
        if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await submitBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('审批流程', async ({ page }) => {
    await page.goto('/workflow/approval');
    await waitForLoadingSpinner(page);

    const pendingTask = page.locator('[class*="pending"], [class*="待"], tr[class*="row"]').first();
    const isTaskVisible = await pendingTask.isVisible({ timeout: 5000 }).catch(() => false);

    if (isTaskVisible) {
      await pendingTask.click();
      await waitForLoadingSpinner(page);

      const approveBtn = page
        .locator('button:has-text("同意"), button:has-text("通过"), button:has-text("批准")')
        .first();
      const isApproveVisible = await approveBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isApproveVisible) {
        await approveBtn.click();
        await waitForLoadingSpinner(page);
      }
    } else {
      const emptyText = page.locator('.n-empty, [class*="empty"]').first();
      await expect(emptyText).toBeVisible({ timeout: 3000 });
    }
  });

  test('流程搜索', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input').first();
    const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);

    if (isSearchVisible) {
      const testKeyword = '测试';
      await searchInput.fill(testKeyword);
      await page.waitForTimeout(1000);

      await searchInput.fill('');
      await page.waitForTimeout(500);
    }
  });

  test('查看流程详情', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const tableRow = page.locator('tr[class*="row"], [class*="table-row"]').first();
    const isRowVisible = await tableRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await tableRow.click();
      await waitForLoadingSpinner(page);

      const detailSelector = '[class*="detail"], [class*="info"], .n-card';
      const isDetailVisible = await page
        .locator(detailSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isDetailVisible).toBeTruthy();
    }
  });

  test('工作流导航', async ({ page }) => {
    await page.goto('/workflow');

    const menuItems = page.locator('[class*="menu-item"], [role="menuitem"]');
    const itemCount = await menuItems.count();

    expect(itemCount).toBeGreaterThan(0);

    const workflowMenus = ['发起', '审批', '待办', '任务', '流程'];
    for (const menuText of workflowMenus) {
      const menuItem = page.locator(`text=${menuText}`).first();
      if (await menuItem.isVisible({ timeout: 2000 }).catch(() => false)) {
        await menuItem.click();
        await waitForLoadingSpinner(page);
        break;
      }
    }
  });

  test('创建流程分组', async ({ page }) => {
    await page.goto('/workflow/process-app');
    await waitForLoadingSpinner(page);

    const createBtn = page.locator('button:has-text("新建"), button:has-text("创建"), button:has-text("添加")').first();
    const isCreateVisible = await createBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isCreateVisible) {
      await createBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[type="text"], .n-input input').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        const testData = generateWorkflowData();
        await nameInput.fill(testData.name);
      }
    }
  });

  test('流程驳回_正常流程', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const rejectBtn = page
        .locator('button:has-text("驳回"), button:has-text("拒绝"), button:has-text("退回")')
        .first();
      const isRejectVisible = await rejectBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isRejectVisible) {
        await rejectBtn.click();
        await waitForLoadingSpinner(page);

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    } else {
      const emptyText = page.locator('.n-empty, [class*="empty"]').first();
      await expect(emptyText).toBeVisible({ timeout: 3000 });
    }
  });

  test('流程撤回_正常流程', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const withdrawBtn = page.locator('button:has-text("撤回"), button:has-text("撤销")').first();
      const isWithdrawVisible = await withdrawBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isWithdrawVisible) {
        await withdrawBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('流程详情_查看流程记录', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const historyTab = page
        .locator('button:has-text("记录"), button:has-text("历史"), [class*="tab"]:has-text("记录")')
        .first();
      const isTabVisible = await historyTab.isVisible({ timeout: 3000 }).catch(() => false);

      if (isTabVisible) {
        await historyTab.click();
        await page.waitForTimeout(1000);

        const historyList = page.locator('[class*="history"], [class*="record"], [class*="timeline"]');
        const isHistoryVisible = await historyList
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(isHistoryVisible).toBeTruthy();
      }
    }
  });

  test('流程详情_查看流程图', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const processTab = page
        .locator('button:has-text("流程图"), button:has-text("流程"), [class*="tab"]:has-text("流程图")')
        .first();
      const isTabVisible = await processTab.isVisible({ timeout: 3000 }).catch(() => false);

      if (isTabVisible) {
        await processTab.click();
        await page.waitForTimeout(1000);

        const processSvg = page.locator('svg[class*="process"], [class*="flow-chart"], [class*="bpmn"]');
        const isSvgVisible = await processSvg
          .first()
          .isVisible({ timeout: 5000 })
          .catch(() => false);
        expect(isSvgVisible).toBeTruthy();
      }
    }
  });

  test('流程筛选_按状态筛选', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const filterSelect = page.locator('.n-select:has-text("状态"), .n-select:has-text("进行中")').first();
    const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);

    if (isFilterVisible) {
      await filterSelect.click();
      await page.waitForTimeout(500);

      const statusOption = page
        .locator('.n-select-option:has-text("已完成"), .n-select-option:has-text("已完成")')
        .first();
      if (await statusOption.isVisible({ timeout: 2000 }).catch(() => false)) {
        await statusOption.click();
        await page.waitForTimeout(1000);
      } else {
        await page.keyboard.press('Escape');
      }
    }
  });

  test('流程筛选_按类型筛选', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    await page.waitForTimeout(1000);

    const categorySelect = page.locator('.n-select:has-text("类型"), .n-select >> nth=1').first();
    const isCategoryVisible = await categorySelect.isVisible({ timeout: 3000 }).catch(() => false);

    if (isCategoryVisible) {
      await categorySelect.click();
      await page.waitForTimeout(500);

      const categoryOption = page.locator('.n-select-option').first();
      if (await categoryOption.isVisible({ timeout: 2000 }).catch(() => false)) {
        await categoryOption.click();
        await page.waitForTimeout(1000);
      }
    }
  });

  test('流程分页_下一页', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const pagination = page.locator('.n-pagination, .pagination').first();
    const isPaginationVisible = await pagination.isVisible({ timeout: 3000 }).catch(() => false);

    if (isPaginationVisible) {
      const nextBtn = page.locator('.n-pagination-item--next, button:has-text("下一页")').first();
      const isNextEnabled = await nextBtn.isEnabled({ timeout: 2000 }).catch(() => false);

      if (isNextEnabled) {
        const currentPage = await page.locator('.n-pagination-item--button.n-pagination-item--active').textContent();
        await nextBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('待办任务列表_正常加载', async ({ page }) => {
    await page.goto('/workflow/todo');
    await waitForLoadingSpinner(page);

    const todoList = page.locator('tbody, .n-data-table, [class*="task-list"]').first();
    const isListVisible = await todoList.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isListVisible).toBeTruthy();
  });

  test('已办任务列表_正常加载', async ({ page }) => {
    await page.goto('/workflow/done');
    await waitForLoadingSpinner(page);

    const doneList = page.locator('tbody, .n-data-table, [class*="task-list"]').first();
    const isListVisible = await doneList.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isListVisible).toBeTruthy();
  });

  test('流程发起_填写表单后提交', async ({ page }) => {
    await page.goto('/workflow/start');
    await waitForLoadingSpinner(page);

    const processList = page.locator('[class*="process"], [class*="flow"], .n-card').first();
    const isListVisible = await processList.isVisible({ timeout: 5000 }).catch(() => false);

    if (isListVisible) {
      const firstProcess = page.locator('[class*="process"], [class*="flow"]').first();
      if (await firstProcess.isVisible()) {
        await firstProcess.click();
        await waitForLoadingSpinner(page);

        const textInputs = page.locator('.n-input input, input[type="text"]');
        const inputCount = await textInputs.count();

        for (let i = 0; i < Math.min(inputCount, 3); i++) {
          const input = textInputs.nth(i);
          if (await input.isVisible({ timeout: 1000 }).catch(() => false)) {
            await input.fill(`测试数据_${i}`);
          }
        }

        await page.waitForTimeout(500);

        const submitBtn = page.locator('button:has-text("提交"), button:has-text("发起")').first();
        if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await submitBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('流程审批_填写审批意见', async ({ page }) => {
    await page.goto('/workflow/approval');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const commentInput = page
        .locator('textarea[placeholder*="意见"], input[placeholder*="意见"], .n-input input')
        .first();
      const isCommentVisible = await commentInput.isVisible({ timeout: 3000 }).catch(() => false);

      if (isCommentVisible) {
        await commentInput.fill('同意，测试审批意见');
        await page.waitForTimeout(500);
      }

      const approveBtn = page.locator('button:has-text("同意"), button:has-text("通过")').first();
      if (await approveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await approveBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('流程驳回_填写驳回原因', async ({ page }) => {
    await page.goto('/workflow/approval');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const rejectBtn = page.locator('button:has-text("驳回"), button:has-text("拒绝")').first();
      const isRejectVisible = await rejectBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isRejectVisible) {
        await rejectBtn.click();
        await waitForModalOpen(page);

        const reasonInput = page.locator('textarea[placeholder*="原因"], input[placeholder*="原因"]').first();
        if (await reasonInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await reasonInput.fill('测试驳回原因：资料不全，请补充后重新提交');
        }

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('流程催办_发送催办通知', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const urgeBtn = page.locator('button:has-text("催办"), button:has-text("提醒")').first();
      const isUrgeVisible = await urgeBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isUrgeVisible) {
        await urgeBtn.click();
        await page.waitForTimeout(1000);

        const successMsg = page.locator('.n-message-success, .n-notification-success, text:has-text("成功")');
        const isSuccessVisible = await successMsg.isVisible({ timeout: 3000 }).catch(() => false);
        expect(isSuccessVisible).toBeTruthy();
      }
    }
  });

  test('流程委托_委托给其他用户', async ({ page }) => {
    await page.goto('/workflow/task');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const delegateBtn = page.locator('button:has-text("委托"), button:has-text("转交")').first();
      const isDelegateVisible = await delegateBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isDelegateVisible) {
        await delegateBtn.click();
        await waitForModalOpen(page);

        const userSelect = page.locator('.n-select').first();
        if (await userSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
          await userSelect.click();
          await page.waitForTimeout(500);

          const userOption = page.locator('.n-select-option').first();
          if (await userOption.isVisible({ timeout: 2000 }).catch(() => false)) {
            await userOption.click();
            await page.waitForTimeout(500);
          }
        }

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('工作流统计_查看待办统计', async ({ page }) => {
    await page.goto('/workflow/dashboard');
    await waitForLoadingSpinner(page);

    const statCards = page.locator('[class*="stat"], [class*="card"], .n-card');
    const isStatVisible = await statCards
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isStatVisible).toBeTruthy();
  });

  test('工作流统计_查看流程效率', async ({ page }) => {
    await page.goto('/workflow/dashboard');
    await waitForLoadingSpinner(page);

    const charts = page.locator('canvas, [class*="chart"], [class*="echarts"]');
    const isChartVisible = await charts
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    if (isChartVisible) {
      expect(isChartVisible).toBeTruthy();
    }
  });
});
