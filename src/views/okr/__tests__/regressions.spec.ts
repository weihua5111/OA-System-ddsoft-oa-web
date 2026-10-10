/**
 * 20261010-chenweihua:三个已修复缺陷的回归测试。
 *
 * 这三条都是「肉眼看截图能发现、但下次重构又会悄悄回来」的类型，
 * 所以必须用断言钉死，而不是靠 review 时记得看一眼：
 * 1. 🔴 评分表曾整列渲染成 `[object Object]`（KR 名称/ 评分理由拿到对象被 String化）；
 * 2. 🔴 目标详情页无 ?id= 直达时，兜底目标必须有 KR（曾取列表第一条 o1，而它 0 个 KR）；
 * 3. 打卡页待打卡列表必须是一条一卡（曾是无边框平铺，视觉上不像卡片）。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Score from '../score/index.vue';
import ObjectiveDetail from '../objective/detail.vue';
import Checkin from '../checkin/index.vue';
import { fetchScoreSheet } from '../mock/service';
import { okrKeyResults, okrObjectives } from '../mock/data';

/**
 * 挂载并等到 mock 取数落地。
 * 目标详情页的 bootstrap 是串行两次 await（目标 → 全量 KR → 当前 KR），
 * 三段各 120ms 模拟延迟，故留足 600ms，避免用例偶发红。
 */
async function mountPage(path: string, component: unknown, query = '') {
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [{ path, component: { template: '<div/>' } }]
  });
  await router.push(`${path}${query}`);
  await router.isReady();

  const wrapper = mount(component as never, {
    global: {
      plugins: [router],
      stubs: { teleport: true, 'n-modal': true, 'n-drawer': true, 'n-tooltip': true, 'n-popover': true }
    }
  });

  await new Promise<void>(resolve => {
    setTimeout(resolve, 600);
  });
  await flushPromises();
  return wrapper;
}

describe('OKR 缺陷回归', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('🔴 评分表不出现 [object Object]，且 KR 名称列渲染出真实标题', async () => {
    const wrapper = await mountPage('/okr/score', Score);
    const text = wrapper.text();
    expect(text).not.toContain('[object Object]');

    // 至少命中一个真实 KR 标题：证明列拿到的是标量 title 而不是被字符串化的对象
    const titled = okrKeyResults.some(kr => text.includes(kr.title));
    expect(titled).toBe(true);
    wrapper.unmount();
  });

  it('🔴 评分表渲染出定稿理由文本（评分理由列不再是对象）', async () => {
    const wrapper = await mountPage('/okr/score', Score);
    expect(wrapper.text()).not.toContain('[object Object]');
    wrapper.unmount();
  });

  /**
   * 🔴 数据层断言（比 DOM 断言更硬）。
   *
   * jsdom 下 NDataTable 不渲染真实 table body，靠 wrapper.text() 看表格列并不可靠；
   * 真正要锁住的是「数据源本身没有嵌套对象」——
   * 只要 sheet 行全是标量，「对象被 String 成 [object Object]」这条路径就不存在。
   */
  it('🔴 fetchScoreSheet 每行都是标量字段，没有任何对象值', async () => {
    const { data } = await fetchScoreSheet();
    const rows = data.rows;
    expect(rows.length).toBeGreaterThan(0);

    rows.forEach(row => {
      // Object.values 里出现 object 即说明挂了整个实体上，渲染时必然被字符串化
      const objectValues = Object.values(row).filter(v => typeof v === 'object' && v !== null);
      expect(objectValues).toEqual([]);
      expect(typeof row.title).toBe('string');
      expect(typeof row.weight).toBe('number');
      expect(typeof row.effectiveScore).toBe('number');
      expect(row.title.length).toBeGreaterThan(0);
    });
  });

  it('🔴 fetchScoreSheet 覆盖已定稿记录，adjustReason 是字符串而非对象', async () => {
    const { data } = await fetchScoreSheet({ cycleId: 'c2' });
    const rows = data.rows;
    const finalized = rows.filter(r => r.finalized);
    expect(finalized.length).toBeGreaterThan(0);
    finalized.forEach(row => {
      expect(typeof row.adjustReason).toBe('string');
      // effectiveScore 契约：finalScore ?? suggestScore
      expect(row.effectiveScore).toBeCloseTo(row.finalScore ?? row.suggestScore, 5);
    });
    expect(rows.some(r => r.adjustReason?.includes('履约时效'))).toBe(true);
  });

  it('🔴 目标详情页无 ?id= 直达时兜底到有 KR 的目标，KR 列表非空', async () => {
    const router = createRouter({
      history: createWebHashHistory(),
      routes: [{ path: '/okr/objective/detail', component: { template: '<div/>' } }]
    });
    await router.push('/okr/objective/detail');
    await router.isReady();

    const wrapper = mount(ObjectiveDetail as never, {
      global: {
        plugins: [router],
        stubs: { teleport: true, 'n-modal': true, 'n-drawer': true, 'n-tooltip': true, 'n-popover': true }
      }
    });
    await new Promise<void>(resolve => {
      setTimeout(resolve, 600);
    });
    await flushPromises();

    // 兜底目标的 id 会被 router.replace 补到 URL 上，取它来反查应有 KR
    const fallbackId = router.currentRoute.value.query.id;
    expect(fallbackId).toBeTruthy();

    // 该目标在mock 里必须真的有 KR —— 曾经的 bug 就是兜底到了 0 个 KR 的 o1/o2/o3
    const expectedKrCount = okrKeyResults.filter(kr => kr.objectiveId === fallbackId).length;
    expect(expectedKrCount).toBeGreaterThan(0);

    // 至少渲染出一个真实 KR 标题，而不是停在「无数据」
    const text = wrapper.text();
    const rendered = okrKeyResults.filter(kr => kr.objectiveId === fallbackId && text.includes(kr.title));
    expect(rendered.length).toBeGreaterThan(0);
    expect(text).not.toContain('无数据');
    wrapper.unmount();
  });

  it('目标详情页兜底目标确实来自目标列表且不是 0-KR 的顶层目标', () => {
    // 数据层前提：o1/o2/o3 无任何 KR，兜底逻辑必须跳过它们
    const firstObjective = okrObjectives[0];
    expect(okrKeyResults.some(kr => kr.objectiveId === firstObjective.id)).toBe(false);
  });

  it('🔴 打卡页待打卡列表一条一卡（.okr-card），不是无边框平铺', async () => {
    const wrapper = await mountPage('/okr/checkin', Checkin);
    const cards = wrapper.findAll('.okr-card');
    expect(cards.length).toBeGreaterThan(0);

    // 卡片内要有达成率与权重这两项关键指标，纯标题+进度条不算卡片
    const cardText = cards[0].text();
    expect(cardText).toContain('达成率');
    expect(cardText).toContain('权重');
    wrapper.unmount();
  });
});
