/**
 * StudioHome：收藏 / 删除的反馈与封面占位（组件级）。
 *
 * 锁的是 20261002 用户反馈的三件事：
 *   1. 删除要点得出来确认框，而不是卡片里「再点一次」的隐式确认；
 *   2. 收藏、删除的成败都要有提示，不能只写一行滚出视野的错误横幅；
 *   3. 项目没有真实封面时也要有图，不能是空白卡片。
 */

import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudioHome from './index.vue';
import { resetToastsForTest, toasts } from './core/toast';

// vi.mock 会被提升到文件顶部，所以替身也得用 vi.hoisted 一起提升，
// 否则工厂函数执行时外层 const 还没初始化（ReferenceError: Cannot access before initialization）。
const repository = vi.hoisted(() => ({
  listProjects: vi.fn(),
  createProject: vi.fn(),
  deleteProjects: vi.fn(),
  toggleProjectStar: vi.fn()
}));

vi.mock('./repository', () => ({ studioRepository: repository }));

// 首页挂着偏好冲突横幅，prefs store 一建起来就会去后台读偏好。
// 不挡掉的话 jsdom 会发真实 XHR，用例能过但 stderr 全是 AggregateError 噪声。
vi.mock('./repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => undefined),
    deleteUserPreference: vi.fn(async () => undefined),
    listProjectPreferences: vi.fn(async () => ({})),
    batchSaveProjectPreferences: vi.fn(async () => undefined),
    flushUserPreferencesOnUnload: vi.fn()
  }
}));

/** 后端返回的项目记录。数字全为字符串是 `write-numbers-as-strings` 的真实口径 */
function projectRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: '2100402580249108482',
    projectName: '未命名项目 2026/9/17',
    projectType: 'design',
    description: '',
    canvasWidth: '1440',
    canvasHeight: '900',
    coverUrl: '',
    starred: '0',
    status: '0',
    revision: '1',
    pageCount: '7',
    createTime: '2026-09-17 09:52:53',
    updateTime: '2026-10-02 19:35:05',
    ...overrides
  };
}

async function mountHome(rows: Record<string, unknown>[] = [projectRecord()]) {
  repository.listProjects.mockResolvedValue({ rows, total: rows.length });
  const router = createRouter({
    history: createMemoryHistory(),
    // 给个占位路由即可：这里只关心首页自己的请求与提示，
    // 不给路由的话挂载时会打一行 "No match found for location" 警告
    routes: [{ path: '/', component: { template: '<div />' } }]
  });
  await router.push('/');
  await router.isReady();
  const wrapper = mount(StudioHome, { attachTo: document.body, global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

const deleteButton = (wrapper: VueWrapper) => wrapper.findAll('.studio-card__foot .studio-icon-btn')[1]!;

const starButton = (wrapper: VueWrapper) => wrapper.findAll('.studio-card__foot .studio-icon-btn')[0]!;

/** 确认框里的「删除」按钮。它 Teleport 到 body，不在 wrapper 的 DOM 子树里，只能查全局 */
function confirmButton(): HTMLButtonElement {
  // 用 Array.from 而不是展开语法：NodeListOf 在本仓 tsconfig 下没有声明迭代器
  const found = Array.from(document.querySelectorAll('button')).find(btn => btn.textContent?.trim() === '删除');
  if (!found) throw new Error('确认框没有渲染出「删除」按钮');
  return found as HTMLButtonElement;
}

describe('StudioHome', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetToastsForTest();
    vi.clearAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('点删除先弹确认框，确认后才发请求并提示', async () => {
    repository.deleteProjects.mockResolvedValue(undefined);
    const wrapper = await mountHome();

    await deleteButton(wrapper).trigger('click');
    // 只是打开确认框，不能已经删了
    expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(repository.deleteProjects).not.toHaveBeenCalled();

    confirmButton().click();
    await flushPromises();

    expect(repository.deleteProjects).toHaveBeenCalledWith(['2100402580249108482']);
    expect(toasts.value.at(-1)?.text).toContain('已删除');
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    wrapper.unmount();
  });

  it('删除失败时提示错误原因', async () => {
    repository.deleteProjects.mockRejectedValue(new Error('项目不存在或已被删除'));
    const wrapper = await mountHome();

    await deleteButton(wrapper).trigger('click');
    confirmButton().click();
    await flushPromises();

    expect(toasts.value.at(-1)).toMatchObject({ kind: 'error', text: '项目不存在或已被删除' });
    wrapper.unmount();
  });

  it('收藏成功提示「已收藏」，失败回滚并提示', async () => {
    repository.toggleProjectStar.mockResolvedValueOnce(undefined);
    const wrapper = await mountHome();

    await starButton(wrapper).trigger('click');
    await flushPromises();
    expect(repository.toggleProjectStar).toHaveBeenCalledWith('2100402580249108482', '1');
    expect(toasts.value.at(-1)).toMatchObject({ kind: 'success', text: '已收藏' });

    repository.toggleProjectStar.mockRejectedValueOnce(new Error('网络异常'));
    await starButton(wrapper).trigger('click');
    await flushPromises();
    expect(toasts.value.at(-1)).toMatchObject({ kind: 'error', text: '网络异常' });
    wrapper.unmount();
  });

  it('页数直接读列表返回的 pageCount', async () => {
    // 20261002-chenweihua：原先对每行调 countProjectPages，一页 24 张卡就是 25 个请求。
    // 现在后端一次 GROUP BY 随行带回页数，卡片直接读它。
    // 「不会再发 N+1」由类型系统保证 —— countProjectPages 已从 StudioRepository 移除。
    const wrapper = await mountHome();

    expect(wrapper.get('.studio-card__pages').text()).toBe('7 页');
    wrapper.unmount();
  });

  it('没有 coverUrl 时卡片仍有封面图', async () => {
    const wrapper = await mountHome();
    const src = wrapper.get('.studio-card__cover img').attributes('src');
    expect(src).toContain('data:image/svg+xml');

    // 有真实封面时以它为准
    wrapper.unmount();
    const withCover = await mountHome([projectRecord({ coverUrl: 'https://example.com/a.png' })]);
    expect(withCover.get('.studio-card__cover img').attributes('src')).toBe('https://example.com/a.png');
    withCover.unmount();
  });

  // 20261007：原先整张卡上只有封面和标题两块可点，时间、页数、卡片留白全是死区。
  // 这里锁住「封面+标题合成一个主体」，footer 的收藏/删除必须留在主体之外，
  // 否则会变成 button 里嵌 button，键盘与读屏都拿不到正确的角色。
  it('封面与标题合成一个可点主体，收藏删除留在主体之外', async () => {
    const wrapper = await mountHome();
    const body = wrapper.get('.studio-card__body');
    expect(body.find('.studio-card__cover').exists()).toBe(true);
    expect(body.find('.studio-card__name').exists()).toBe(true);
    expect(body.find('.studio-card__pages').exists()).toBe(true);
    expect(body.find('.studio-card__foot').exists()).toBe(false);
    expect(wrapper.find('.studio-card__foot .studio-icon-btn').exists()).toBe(true);
  });

  // 同上：空态原先只有一句「点右上角新建一个」，让人自己找按钮
  it('没有项目时空态直接给出可点的「新建项目」', async () => {
    const wrapper = await mountHome([]);
    const empty = wrapper.get('.studio-home__empty');
    expect(empty.text()).toContain('还没有项目');
    await empty.get('button').trigger('click');
    expect(wrapper.find('.studio-home__create').exists()).toBe(true);
  });

  // 加载态原先只有一行「加载中…」，首屏其余部分全空
  it('加载中铺骨架卡片而不是一行文字', async () => {
    // 请求挂起，把组件停在 loading 态；给 router 是为了不刷 injection 警告
    repository.listProjects.mockReturnValue(new Promise<void>(() => {}));
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { template: '<div />' } }]
    });
    await router.push('/');
    await router.isReady();
    const wrapper = mount(StudioHome, { attachTo: document.body, global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.findAll('.studio-card--skeleton').length).toBeGreaterThan(0);
    // 骨架屏是纯装饰，真正的状态播报在那行 sr-only 上
    expect(wrapper.get('.studio-home__grid').attributes('aria-hidden')).toBe('true');
    expect(wrapper.get('[role="status"]').attributes('aria-live')).toBe('polite');
    wrapper.unmount();
  });
});
