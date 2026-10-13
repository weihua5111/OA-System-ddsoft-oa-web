/**
 * 20261010-chenweihua:OKR 写链路 · 页面层接入测试。
 *
 * 本轮交付的原始症状是「所有涉及新建的操作都点不了」，核心是**入口存在**。
 *
 * 🔴 断言方式必须用文本而非 button DOM：测试环境未挂 unplugin 的组件自动注入 resolver，
 * 模板里的 N* 组件不会被解析成真实元素（wrapper.findAll('button') 恒为空）——
 * 这与既有 pages.spec.ts「渲染出真实内容」只断言 text 的做法同源。
 * 入口文案能出现，即证明按钮与其绑定的写入口都在模板里。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOkrStore } from '@/store/modules/okr';
import { resetMockData } from '../mock/store';
import Cycle from '../cycle/index.vue';
import ObjectiveList from '../objective/index.vue';
import KrList from '../key-result/index.vue';
import Review from '../review/index.vue';

async function mountPage(component: unknown, path: string) {
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [{ path, component: { template: '<div/>' } }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(component as never, {
    global: { plugins: [router], stubs: { teleport: true } }
  });
  await new Promise<void>(resolve => {
    setTimeout(resolve, 400);
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  // 用例之间互不影响：写链路会改内存数据源，不回滚会让后续断言看到上一条用例的写入
  resetMockData();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('🔴 四个写入口都在页面上（本轮原始症状的回归防线）', () => {
  it('目标管理页渲染出「新建目标」入口', async () => {
    const wrapper = await mountPage(ObjectiveList, '/okr/objective');
    expect(wrapper.text()).toContain('新建目标');
  });

  it('关键结果页渲染出「新建 KR」入口（本轮之前该页连按钮都没有）', async () => {
    const wrapper = await mountPage(KrList, '/okr/key-result');
    expect(wrapper.text()).toContain('新建 KR');
  });

  it('周期管理页渲染出「新建周期」入口（本轮之前该页连按钮都没有）', async () => {
    const wrapper = await mountPage(Cycle, '/okr/cycle');
    expect(wrapper.text()).toContain('新建周期');
  });

  it('复盘沉淀页渲染出「新建复盘」入口', async () => {
    const wrapper = await mountPage(Review, '/okr/review');
    expect(wrapper.text()).toContain('新建复盘');
  });
});

describe('🔴 写操作后必须 bump version（否则「提交成功但列表不变」）', () => {
  it('bump 使 version 递增', () => {
    const store = useOkrStore();
    const before = store.version;
    store.bump();
    expect(store.version).toBe(before + 1);
  });

  it('version 变化会触发 useOkrPage 重取数：写完之后列表才会拿到新数据', async () => {
    // 这是整条写链路最隐蔽的一环：漏了 bump，提交成功但列表不变，
    // 用户会认为「功能没生效」而反复点击。这里锁住 version → 重取 的契约。
    // 关键：Probe 必须与 store 处于**同一个 pinia**（useOkrPage 内部用 useOkrStore() 取 store），
    // 另起一个 pinia 会拿到另一份 store 实例，watch 不到 version 变化。
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useOkrStore();
    const { useOkrPage } = await import('../composables/useOkrPage');
    let calls = 0;
    // 放进真实组件上下文调用 composable，onMounted 与 watch 才会生效
    const Probe = {
      template: '<div/>',
      setup() {
        useOkrPage(() => {
          calls += 1;
          return Promise.resolve({ code: 0, message: 'success', data: [] });
        });
        return {};
      }
    };
    const wrapper = mount(Probe, { global: { plugins: [pinia] } });
    await flushPromises();
    const mounted = calls;
    expect(mounted).toBeGreaterThan(0);

    store.bump();
    await flushPromises();
    expect(calls).toBeGreaterThan(mounted);
    wrapper.unmount();
  });
});
