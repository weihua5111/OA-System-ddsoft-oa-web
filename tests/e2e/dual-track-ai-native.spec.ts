import { expect, test, type Page } from '@playwright/test';

/**
 * D1 双轨前端端到端回归：传统 HCI 集成工作台 + AI 原生 WorkAi 助手。
 * 通过 page.route 注入最小确定性后端响应，脱离真实租户数据验证页面可渲染、关键入口可见、无 Vue 运行时错误。
 */
const ok = (data: unknown) => JSON.stringify({ code: 200, msg: 'ok', data });

async function mockApis(page: Page) {
  await page.route('**/dev-api/**', async route => {
    const url = route.request().url();
    const method = route.request().method();
    if (url.includes('/auth/login') || url.includes('/auth/refresh')) {
      return route.fulfill({ contentType: 'application/json', body: ok({ access_token: 'e2e-token', expire_in: 7200, client_id: 'e2e', openid: '1' }) });
    }
    if (url.includes('/auth/code')) return route.fulfill({ contentType: 'application/json', body: ok({ captchaEnabled: false }) });
    if (url.includes('/auth/tenant/list')) return route.fulfill({ contentType: 'application/json', body: ok({ tenantEnabled: false, voList: [] }) });
    if (url.includes('/system/loginSettings')) return route.fulfill({ contentType: 'application/json', body: ok({}) });
    if (url.includes('/system/user/getInfo')) {
      return route.fulfill({ contentType: 'application/json', body: ok({
        user: { userId: 1, userName: 'admin', nickName: '管理员', roles: [{ roleKey: 'superadmin', roleName: '超级管理员' }] },
        roles: ['superadmin'], permissions: ['*:*:*']
      }) });
    }
    if (url.includes('/system/menu/getRouters')) return route.fulfill({ contentType: 'application/json', body: ok([]) });
    if (url.includes('/transport/sse') || url.includes('/transport/long-poll')) return route.fulfill({ status: 204, body: '' });
    if (url.includes('/workai/models')) return route.fulfill({ contentType: 'application/json', body: ok([]) });
    if (method !== 'GET') return route.fulfill({ contentType: 'application/json', body: ok(true) });
    if (/\/page(\?|$)/.test(url)) return route.fulfill({ contentType: 'application/json', body: ok({ rows: [], records: [], list: [], total: 0 }) });
    if (url.includes('/pm/project/my') || url.includes('/top-red') || url.includes('/topRed')
      || url.includes('/collab-task') || url.includes('/okr') || url.includes('/fe/im/session/list')
      || url.includes('/fe/im/favorite/list') || url.includes('/fe/im/message/offline')) {
      return route.fulfill({ contentType: 'application/json', body: ok([]) });
    }
    return route.fulfill({ contentType: 'application/json', body: ok({ rows: [], total: 0, records: [], list: [] }) });
  });
}

test.describe('D1 双轨前端 E2E', () => {
  test.beforeEach(async ({ page }) => {
    await mockApis(page);
  });

  test('传统 HCI：集成工作台保留原布局与快捷入口', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', e => { if (!e.message.includes('演示数据集')) runtimeErrors.push(e.message); });
    page.on('console', m => { if (m.type() === 'error' && m.text().includes('[Vue Error]')) runtimeErrors.push(m.text()); });
    await page.goto('/workbench', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await expect(page.locator('.iw-page')).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('集成工作台')).toBeVisible();
    for (const text of ['新建任务', '新建 OKR', '新建项目', '任务概览', '项目概览', 'OKR 概览']) {
      await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
    }
    expect(runtimeErrors).toEqual([]);
  });

  test('AI 原生：WorkAi 助手保留传统工作台入口并可共存', async ({ page }) => {
    const vueErrors: string[] = [];
    page.on('pageerror', e => { if (!e.message.includes('演示数据集')) vueErrors.push(e.message); });
    page.on('console', m => { if (m.type() === 'error' && (m.text().includes('[Vue Error]') || m.text().includes('Uncaught'))) vueErrors.push(m.text()); });
    await page.goto('/workbuddy', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await expect(page.locator('.workbuddy-page')).toBeVisible({ timeout: 30000 });
    for (const text of ['工作台', '新建会话', '助理', '自动化', '常用模板', '资料库·灵感']) {
      await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
    }
    await expect(page.locator('.workbuddy-page').getByText(/智能对话|智能任务|审批智能化/).first()).toBeVisible();
    expect(vueErrors).toEqual([]);
  });

  test('双轨互跳：传统工作台与 AI 助手均可在同一会话内正常加载', async ({ page }) => {
    await page.goto('/workbuddy', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await expect(page.locator('.workbuddy-page')).toBeVisible({ timeout: 30000 });
    await page.goto('/workbench', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await expect(page.locator('.iw-page')).toBeVisible({ timeout: 30000 });
    await page.goto('/workbuddy', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await expect(page.locator('.workbuddy-page')).toBeVisible({ timeout: 30000 });
    await expect(page).toHaveURL(/\/workbuddy$/);
  });
});