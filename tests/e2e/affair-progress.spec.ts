/**
 * 20261107-chenweihua
 * /affair-progress 办件进度页「接真实流程接口」回归验收。
 *
 * 依赖：本地前端 9527 + 后端 8083，/workflow/task/all 的真实登录态数据。
 * 断言按接口响应自适应，不写死具体办件条数 / 流水号，避免数据变动造成假红灯。
 * 口径：未登录必须被守卫拦到登录页；登录后列表、统计、受理编号查询全部来自真实接口，
 *       旧的演示编号、进度条以及任何进度百分比数字（含曾经给已办结写的 100%）都不得再出现。
 */
import { expect, test } from '@playwright/test';
import { loginCredentials } from './config';

const AFFAIR_PATH = '/affair-progress';

test.describe('办件进度页真实数据', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120000);
  // 只需 Chromium 绿：其余浏览器内核的登录/字体差异与本页逻辑无关（与 studio-statusbar 同口径）
  test.skip(({ browserName }) => browserName !== 'chromium', '办件进度验收口径仅 Chromium');

  test('登录后渲染真实办件，查询与统计均来自接口', async ({ page }) => {
    // 1) 决策「改为登录后可用」：未登录访问必须被守卫送去登录页
    await page.goto(AFFAIR_PATH, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login\?redirect=/, { timeout: 30000 });

    // 2) 走真实 UI 登录：前端 setSessionToken 会写登录标记 cookie 并把 access token 放内存，
    //    直接用 context.request.post('/auth/login') 会绕过这一步，守卫仍判定未登录。
    const usernameInput = page
      .locator('input[type="text"], input[placeholder*="账号"], input[placeholder*="用户名"]')
      .first();
    const passwordInput = page.locator('input[type="password"]').first();
    await usernameInput.fill(loginCredentials.admin.username);
    await passwordInput.fill(loginCredentials.admin.password);

    // EULA 未勾选时登录按钮被禁用
    const eula = page.locator('.n-checkbox').first();
    if (await eula.count()) await eula.click();
    const submit = page.locator('button.n-button--primary-type').first();
    await expect(submit).toBeEnabled({ timeout: 15000 });
    await submit.click();
    await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 60000 });

    // 3) 捕获真实接口响应，确认页面确实打了 /workflow/task/all
    const responsePromise = page.waitForResponse(r => r.url().includes('/workflow/task/all') && r.status() === 200, {
      timeout: 60000
    });
    await page.goto(AFFAIR_PATH, { waitUntil: 'domcontentloaded' });
    const payload = await (await responsePromise).json();
    const list: Record<string, unknown>[] = payload?.data?.list ?? payload?.list ?? [];
    expect(list.length).toBeGreaterThan(0);

    await expect(page.locator('.ap-affair-item, .ap-affair-empty').first()).toBeVisible({ timeout: 30000 });
    const itemCount = await page.locator('.ap-affair-item').count();
    expect(itemCount).toBeGreaterThan(0);

    // 4) 首张卡片的受理编号来自接口，旧的演示数据、进度条与任何百分比数字不得出现
    const firstVo = list[0];
    // 与 mapping.ts 的 firstText(sn → businessKey → instId) 同口径，卡片上显示的就是这个值
    const no = [firstVo.sn, firstVo.businessKey, firstVo.instId].find(
      value => typeof value === 'string' && value.trim() !== ''
    );
    const expectedNo = String(no ?? '');
    expect(expectedNo).not.toBe('');
    const bodyText = (await page.locator('body').textContent()) ?? '';
    await expect(page.locator('.ap-affair-item').first()).toContainText(expectedNo);
    expect(bodyText).not.toContain('DJ202608150001');
    // 真实数据没有进度 / 完成度字段：进度条整块移除，页面不得出现任何百分比数字
    expect(bodyText).not.toMatch(/\d+%/);
    await expect(page.locator('.ap-affair-progress-track')).toHaveCount(0);
    await expect(page.locator('.ap-affair-stat').first()).toContainText(String(itemCount));

    // 5) 受理编号查询：命中真实流水号 / 未命中空态 / 清空恢复
    await page.locator('.ap-query-input').fill(expectedNo);
    await page.locator('.ap-query-btn').click();
    await expect(page.locator('.ap-affair-item')).toHaveCount(1, { timeout: 20000 });
    await expect(page.locator('.ap-affair-item').first()).toContainText(expectedNo);

    await page.locator('.ap-query-input').fill('NOT-EXIST-SN-0000');
    await page.locator('.ap-query-btn').click();
    await expect(page.locator('.ap-affair-empty')).toContainText('NOT-EXIST-SN-0000', { timeout: 20000 });

    await page.locator('.ap-query-input').fill('');
    await page.locator('.ap-query-btn').click();
    await expect(page.locator('.ap-affair-item')).toHaveCount(itemCount, { timeout: 20000 });
  });
});
