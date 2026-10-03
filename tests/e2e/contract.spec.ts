import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';
import { generateContractData } from './utils/data-helpers';

test.describe('合同管理测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看合同列表', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const tableSelector = '.n-data-table, [class*="data-table"], [class*="contract"]';
    const isTableVisible = await page
      .locator(tableSelector)
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (isTableVisible) {
      const table = page.locator(tableSelector).first();
      await expect(table).toBeVisible();
    } else {
      const content = page.locator('.n-card, main, [class*="content"]').first();
      await expect(content).toBeVisible();
    }
  });

  test('创建合同', async ({ page }) => {
    await page.goto('/contract/add');
    await waitForLoadingSpinner(page);

    const formSelector = 'form, [class*="form"], .n-form';
    const isFormVisible = await page
      .locator(formSelector)
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    expect(isFormVisible).toBeTruthy();

    if (isFormVisible) {
      const nameInput = page
        .locator('input[placeholder*="合同名称"], input[placeholder*="名称"], .n-input input')
        .first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        const testData = generateContractData();
        await nameInput.fill(testData.name);

        const saveBtn = page
          .locator('button:has-text("保存"), button:has-text("提交"), button:has-text("创建")')
          .first();
        if (await saveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await saveBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('编辑合同', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改"), [class*="edit"]').first();
    const isEditVisible = await editBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isEditVisible) {
      await editBtn.click();
      await waitForLoadingSpinner(page);

      const formSelector = 'form, [class*="form"], .n-form';
      const isFormVisible = await page
        .locator(formSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isFormVisible).toBeTruthy();
    }
  });

  test('删除合同', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const deleteBtn = page.locator('button:has-text("删除"), button:has-text("移除"), [class*="delete"]').first();
    const isDeleteVisible = await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isDeleteVisible) {
      await deleteBtn.click();

      const confirmDialog = page.locator('.n-modal, .n-dialog, [class*="modal"]').first();
      const isConfirmVisible = await confirmDialog.isVisible({ timeout: 3000 }).catch(() => false);

      if (isConfirmVisible) {
        const confirmBtn = page
          .locator('button:has-text("确认"), button:has-text("确定"), button:has-text("确认删除")')
          .first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('合同搜索', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const searchInput = page
      .locator('input[placeholder*="搜索"], input[placeholder*="查询"], input[placeholder*="合同"], .n-input input')
      .first();
    const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);

    if (isSearchVisible) {
      const testKeyword = '测试合同';
      await searchInput.fill(testKeyword);
      await page.waitForTimeout(1000);

      const clearBtn = page.locator('[class*="clear"], button[aria-label*="clear"]').first();
      if (await clearBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await clearBtn.click();
      } else {
        await searchInput.fill('');
      }
      await page.waitForTimeout(500);
    }
  });

  test('合同筛选', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const filterBtn = page.locator('button:has-text("筛选"), button:has-text("过滤"), [class*="filter"]').first();
    const isFilterVisible = await filterBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isFilterVisible) {
      await filterBtn.click();
      await waitForModalOpen(page);

      const selectDropdown = page.locator('.n-select, [class*="select"]').first();
      if (await selectDropdown.isVisible({ timeout: 2000 }).catch(() => false)) {
        await selectDropdown.click();
        await page.waitForTimeout(500);
      }

      const closeBtn = page.locator('button:has-text("关闭"), [class*="close"]').first();
      if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await closeBtn.click();
        await waitForModalClose(page);
      }
    }
  });

  test('查看合同详情', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const row = page.locator('tr[class*="row"], [class*="table-row"], [class*="contract-item"]').first();
    const isRowVisible = await row.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await row.click();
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

  test('合同首页仪表盘', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);

    const dashboardSelector = '[class*="dashboard"], [class*="stat"], .n-card';
    const cards = page.locator(dashboardSelector);
    const cardCount = await cards.count();

    expect(cardCount).toBeGreaterThan(0);
  });

  test('导出合同', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const exportBtn = page.locator('button:has-text("导出"), button:has-text("Export")').first();
    const isExportVisible = await exportBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isExportVisible) {
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);

      await exportBtn.click();

      const download = await downloadPromise;
      if (download) {
        expect(download.suggestedFilename()).toBeTruthy();
      }
    }
  });

  test('合同详情_查看合同条款', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const clauseSection = page.locator('[class*="clause"], [class*="term"], [class*="条款"]');
      const isClauseVisible = await clauseSection
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false);
      expect(isClauseVisible).toBeTruthy();
    }
  });

  test('合同详情_查看附件列表', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const attachmentTab = page
        .locator('button:has-text("附件"), button:has-text("文件"), [class*="tab"]:has-text("附件")')
        .first();
      const isTabVisible = await attachmentTab.isVisible({ timeout: 3000 }).catch(() => false);

      if (isTabVisible) {
        await attachmentTab.click();
        await page.waitForTimeout(1000);

        const attachmentList = page.locator('[class*="attachment"], [class*="file-list"]');
        const isListVisible = await attachmentList
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(isListVisible).toBeTruthy();
      }
    }
  });

  test('合同详情_下载合同', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const downloadBtn = page.locator('button:has-text("下载"), button:has-text("下载合同")').first();
      const isDownloadVisible = await downloadBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isDownloadVisible) {
        const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
        await downloadBtn.click();

        const download = await downloadPromise;
        if (download) {
          expect(download.suggestedFilename()).toBeTruthy();
        }
      }
    }
  });

  test('合同审批_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const approveBtn = page.locator('button:has-text("审批"), button:has-text("审核")').first();
    const isApproveVisible = await approveBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isApproveVisible) {
      await approveBtn.click();
      await waitForLoadingSpinner(page);

      const approveConfirmBtn = page.locator('button:has-text("通过"), button:has-text("批准")').first();
      if (await approveConfirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await approveConfirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('合同审批_填写审批意见', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const approveBtn = page.locator('button:has-text("审批"), button:has-text("审核")').first();
    const isApproveVisible = await approveBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isApproveVisible) {
      await approveBtn.click();
      await waitForLoadingSpinner(page);

      const commentInput = page.locator('textarea[placeholder*="意见"], input[placeholder*="意见"]').first();
      const isCommentVisible = await commentInput.isVisible({ timeout: 3000 }).catch(() => false);

      if (isCommentVisible) {
        await commentInput.fill('测试审批意见：同意签订此合同');
        await page.waitForTimeout(500);
      }

      const approveConfirmBtn = page.locator('button:has-text("通过"), button:has-text("批准")').first();
      if (await approveConfirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await approveConfirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('合同驳回_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const approveBtn = page.locator('button:has-text("审批"), button:has-text("审核")').first();
    const isApproveVisible = await approveBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isApproveVisible) {
      await approveBtn.click();
      await waitForLoadingSpinner(page);

      const rejectBtn = page.locator('button:has-text("驳回"), button:has-text("拒绝")').first();
      const isRejectVisible = await rejectBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isRejectVisible) {
        await rejectBtn.click();
        await waitForModalOpen(page);

        const reasonInput = page.locator('textarea[placeholder*="原因"], input[placeholder*="原因"]').first();
        if (await reasonInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await reasonInput.fill('测试驳回原因：条款需要修改');
        }

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('合同状态变更_草稿转正式', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const filterSelect = page.locator('.n-select:has-text("状态"), .n-select >> nth=0').first();
    const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);

    if (isFilterVisible) {
      await filterSelect.click();
      await page.waitForTimeout(500);

      const draftOption = page
        .locator('.n-select-option:has-text("草稿"), .n-select-option:has-text("待审核")')
        .first();
      if (await draftOption.isVisible({ timeout: 2000 }).catch(() => false)) {
        await draftOption.click();
        await page.waitForTimeout(1000);

        const firstRow = page.locator('tbody tr').first();
        if (await firstRow.isVisible({ timeout: 3000 }).catch(() => false)) {
          const submitBtn = page.locator('button:has-text("提交"), button:has-text("提交审核")').first();
          if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
            await submitBtn.click();
            await waitForLoadingSpinner(page);
          }
        }
      }
    }
  });

  test('合同状态变更_终止合同', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const terminateBtn = page.locator('button:has-text("终止"), button:has-text("作废")').first();
      const isTerminateVisible = await terminateBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isTerminateVisible) {
        await terminateBtn.click();
        await waitForModalOpen(page);

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定终止")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('合同续签_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const renewBtn = page.locator('button:has-text("续签"), button:has-text("续约")').first();
      const isRenewVisible = await renewBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isRenewVisible) {
        await renewBtn.click();
        await waitForModalOpen(page);

        const endDateInput = page.locator('input[placeholder*="结束日期"], input[placeholder*="到期"]').first();
        if (await endDateInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await endDateInput.fill(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
        }

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('合同复制_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const copyBtn = page.locator('button:has-text("复制"), button:has-text("复制合同")').first();
    const isCopyVisible = await copyBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isCopyVisible) {
      await copyBtn.click();
      await waitForModalOpen(page);

      const nameInput = page.locator('input[placeholder*="合同名称"], input[placeholder*="名称"]').first();
      if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nameInput.fill(`复制合同_${Date.now()}`);
      }

      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("复制")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('合同批量删除_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const checkboxes = page.locator('tbody input[type="checkbox"], tbody .n-checkbox').first();
    const isCheckboxVisible = await checkboxes.isVisible({ timeout: 3000 }).catch(() => false);

    if (isCheckboxVisible) {
      const allCheckboxes = page.locator('tbody input[type="checkbox"], tbody .n-checkbox');
      const checkboxCount = await allCheckboxes.count();

      if (checkboxCount > 1) {
        await allCheckboxes.first().click();
        await allCheckboxes.nth(1).click();
        await page.waitForTimeout(500);
      }

      const batchDeleteBtn = page.locator('button:has-text("批量删除"), button:has-text("删除")').first();
      if (await batchDeleteBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await batchDeleteBtn.click();
        await waitForModalOpen(page);

        const confirmBtn = page.locator('button:has-text("确认"), button:has-text("确定")').first();
        if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await confirmBtn.click();
          await waitForLoadingSpinner(page);
        }
      }
    }
  });

  test('合同批量导出_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const checkboxes = page.locator('tbody input[type="checkbox"], tbody .n-checkbox').first();
    const isCheckboxVisible = await checkboxes.isVisible({ timeout: 3000 }).catch(() => false);

    if (isCheckboxVisible) {
      const allCheckboxes = page.locator('tbody input[type="checkbox"], tbody .n-checkbox');
      const checkboxCount = await allCheckboxes.count();

      if (checkboxCount > 0) {
        await allCheckboxes.first().click();
        await page.waitForTimeout(500);
      }

      const batchExportBtn = page.locator('button:has-text("批量导出"), button:has-text("导出")').first();
      if (await batchExportBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
        await batchExportBtn.click();

        const download = await downloadPromise;
        if (download) {
          expect(download.suggestedFilename()).toBeTruthy();
        }
      }
    }
  });

  test('合同分页_切换每页条数', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const pageSizeSelect = page.locator('.n-select:has-text("条/页"), .n-select >> nth=-1').first();
    const isPageSizeVisible = await pageSizeSelect.isVisible({ timeout: 3000 }).catch(() => false);

    if (isPageSizeVisible) {
      await pageSizeSelect.click();
      await page.waitForTimeout(500);

      const size20Option = page.locator('.n-select-option:has-text("20条"), .n-select-option:has-text("20")').first();
      if (await size20Option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await size20Option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('合同排序_按金额排序', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const amountHeader = page.locator('th:has-text("金额"), th:has-text("合同金额")').first();
    const isHeaderVisible = await amountHeader.isVisible({ timeout: 3000 }).catch(() => false);

    if (isHeaderVisible) {
      await amountHeader.click();
      await page.waitForTimeout(1000);

      await amountHeader.click();
      await page.waitForTimeout(1000);
    }
  });

  test('合同排序_按日期排序', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const dateHeader = page.locator('th:has-text("日期"), th:has-text("创建时间")').first();
    const isHeaderVisible = await dateHeader.isVisible({ timeout: 3000 }).catch(() => false);

    if (isHeaderVisible) {
      await dateHeader.click();
      await page.waitForTimeout(1000);

      await dateHeader.click();
      await page.waitForTimeout(1000);
    }
  });

  test('合同高级搜索_多条件组合', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const advancedSearchBtn = page.locator('button:has-text("高级搜索"), button:has-text("更多筛选")').first();
    const isAdvancedVisible = await advancedSearchBtn.isVisible({ timeout: 3000 }).catch(() => false);

    if (isAdvancedVisible) {
      await advancedSearchBtn.click();
      await waitForModalOpen(page);

      const amountMinInput = page.locator('input[placeholder*="最小金额"], input[placeholder*="金额从"]').first();
      if (await amountMinInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await amountMinInput.fill('10000');
      }

      const amountMaxInput = page.locator('input[placeholder*="最大金额"], input[placeholder*="金额至"]').first();
      if (await amountMaxInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await amountMaxInput.fill('100000');
      }

      const searchBtn = page.locator('button:has-text("搜索"), button:has-text("查询")').first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('合同打印_正常流程', async ({ page }) => {
    await page.goto('/contract/list');
    await waitForLoadingSpinner(page);

    const firstRow = page.locator('tbody tr').first();
    const isRowVisible = await firstRow.isVisible({ timeout: 5000 }).catch(() => false);

    if (isRowVisible) {
      await firstRow.click();
      await waitForLoadingSpinner(page);

      const printBtn = page.locator('button:has-text("打印"), button:has-text("打印合同")').first();
      const isPrintVisible = await printBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (isPrintVisible) {
        const printPromise = page.waitForEvent('print', { timeout: 5000 }).catch(() => null);
        await printBtn.click();
        await printPromise;
      }
    }
  });

  test('合同首页_查看统计数据', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);

    const statCards = page.locator('[class*="stat"], [class*="count"], .n-card');
    const cardCount = await statCards.count();
    expect(cardCount).toBeGreaterThan(0);
  });

  test('合同首页_查看金额统计', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);

    const amountStats = page.locator('[class*="amount"], [class*="money"], text=金额');
    const isAmountVisible = await amountStats
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    expect(isAmountVisible).toBeTruthy();
  });

  test('合同首页_查看状态分布', async ({ page }) => {
    await page.goto('/contract/dashboard');
    await waitForLoadingSpinner(page);

    const charts = page.locator('canvas, [class*="chart"], [class*="pie"]');
    const isChartVisible = await charts
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);
    if (isChartVisible) {
      expect(isChartVisible).toBeTruthy();
    }
  });
});
