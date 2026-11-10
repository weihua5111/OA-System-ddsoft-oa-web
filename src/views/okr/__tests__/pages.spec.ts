/**
 * 20261106-chenweihua：OKR 13 个页面的挂载冒烟 —— 替身下移到**请求底座**。
 *
 * 原用例依赖已删除的 `@/views/okr/mock/service`，切真实接口后整份失效。
 * 现在只桩掉 `@/service/request`（见 `./fakeBackend`），因此被测范围包含
 * 数据层的外壳归一、字符串数字归一、空参剔除，以及页面的取数链路与渲染分支。
 *
 * 断言钉的是「后端种子里的真实值确实出现在 DOM」，不是 `text.length > 20` 那种空壳断言 ——
 * 后者对「接口 200 但列表静默为空」这一类最难查的故障完全不设防。
 *
 * 🔴 环境约束：`vitest.config.ts` 只挂了 `@vitejs/plugin-vue`，没有 unplugin-vue-components，
 * 模板里的 `NSelect` / `NDataTable` 解析不到。未解析标签的**默认插槽内容**照样渲染
 * （所以页面的提示文案、卡片都能被测到），但「数据走 props」的表格渲染不出行，
 * 故必须带 `./uiStubs` 的替身 —— 否则「后端数据到底进没进表格」这条链路等于没测。
 * 需要读 naive-ui 内部 DOM 的场景（未激活 Tab 里的中期干预）交给组件级用例。
 */
import { flushPromises, mount } from '@vue/test-utils';
import type { Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Change from '../change/index.vue';
import CheckinCalendar from '../checkin/calendar.vue';
import Checkin from '../checkin/index.vue';
import Cycle from '../cycle/index.vue';
import Dashboard from '../dashboard/index.vue';
import KrDetail from '../key-result/detail.vue';
import KrList from '../key-result/index.vue';
import ObjectiveDetail from '../objective/detail.vue';
import ObjectiveList from '../objective/index.vue';
import Review from '../review/index.vue';
import Risk from '../risk/index.vue';
import Score from '../score/index.vue';
import Stat from '../stat/index.vue';
import { calls, resetBackend } from './fakeBackend';
import { naiveStubs } from './uiStubs';

vi.mock('@/service/request', async () => {
  const fake = await import('./fakeBackend');
  return { request: (config: never) => fake.fakeRequest(config) };
});

/** 页面清单：`expectText` 是后端种子里的真实值（或该页小节的固定标题），`id` 是详情页的定位参数 */
const PAGES: Array<{ name: string; path: string; component: unknown; expectText: string; id?: string }> = [
  { name: '总览看板', path: '/okr/dashboard', component: Dashboard, expectText: 'OKR 总览看板' },
  { name: '周期管理', path: '/okr/cycle', component: Cycle, expectText: '2026 年第四季度 OKR' },
  { name: '目标管理', path: '/okr/objective', component: ObjectiveList, expectText: '把新用户首日激活率做成行业标杆' },
  { name: '目标详情', path: '/okr/objective/detail', component: ObjectiveDetail, expectText: 'KR 指标口径', id: 'o1' },
  { name: '关键结果', path: '/okr/key-result', component: KrList, expectText: 'KR 列表' },
  {
    name: 'KR 详情',
    path: '/okr/key-result/detail',
    component: KrDetail,
    expectText: '任务完成不等于 KR 达成',
    id: 'kr1'
  },
  { name: '进度跟踪', path: '/okr/checkin', component: Checkin, expectText: '待打卡 KR' },
  { name: '打卡日历', path: '/okr/checkin/calendar', component: CheckinCalendar, expectText: '参与 KR 与筛选' },
  { name: '复盘沉淀', path: '/okr/review', component: Review, expectText: '本季复盘' },
  { name: '评分结算', path: '/okr/score', component: Score, expectText: '评分表' },
  { name: '变更记录', path: '/okr/change', component: Change, expectText: '注册流程提速，目标值收紧' },
  { name: '风险看板', path: '/okr/risk', component: Risk, expectText: '埋点数据口径与 BI 不一致' },
  { name: '统计分析', path: '/okr/stat', component: Stat, expectText: '统计分析' }
];

/** 全量路由表：页面之间的标题跳转（OkrTitleLink）与详情回退都依赖它 */
function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: PAGES.map(page => ({ path: page.path, component: { template: '<div />' } }))
  });
}

/**
 * 取数是逐级 Promise 链（ensureCycleLoaded → fetcher → request → 出参归一），
 * 之后还有 computed 重算与 DOM 更新，一次 flush 收不完。
 * 写成递归而不是 for + await：轮次之间必须串行，但 `no-await-in-loop` 会把这种
 * 「刻意串行」的等待一并报成错误，递归形态既免抑制也更能表达「等空了再下一轮」。
 */
function settle(round = 0): Promise<void> {
  if (round >= 12) return Promise.resolve();
  return flushPromises().then(() => settle(round + 1));
}

/** 挂载页面；详情页靠 `query.id` 定位，故 id 必须能传进去 */
async function mountPage(path: string, component: unknown, query: Record<string, string> = {}) {
  const router = buildRouter();
  await router.push({ path, query });
  await router.isReady();

  const wrapper = mount(component as never, {
    global: { plugins: [router, createPinia()], stubs: naiveStubs }
  });
  await settle();
  return wrapper;
}

describe('OKR 13 个页面挂载冒烟（桩在请求底座）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetBackend();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it.each(PAGES)('$name（$path）挂载后渲染出后端下发的数据', async ({ path, component, expectText, id }) => {
    const wrapper = await mountPage(path, component, id ? { id } : {});
    expect(wrapper.text()).toContain(expectText);
    wrapper.unmount();
  });

  it('每个页面都先解析当前周期，再带 cycleId 取业务数据', async () => {
    await mountPage('/okr/dashboard', Dashboard);
    expect(calls.some(call => call.url === '/okr/cycle/current')).toBe(true);
    const goalPage = calls.find(call => call.url === '/okr/goal/page');
    expect(goalPage?.params).toMatchObject({ cycleId: 'c1' });
  });

  it('总览看板的统计卡显示归一后的数字，平均分不是 0', async () => {
    const wrapper = await mountPage('/okr/dashboard', Dashboard);
    const text = wrapper.text();
    expect(text).toContain('正常推进');
    expect(text).toContain('已偏航');
    // avgScore 后端下发字符串 '0.62'，归一后 formatScore 才出 0.62；没归一会显示 --
    expect(text).toContain('0.62');
    // 六张卡逐个钉值：后端把数字以字符串下发（'3'/'1'），归一 + 展示这条链断在任何一环都会红
    expect(wrapper.findAll('.okr-stat-card__value').map(node => node.text())).toEqual([
      '3',
      '3',
      '1',
      '1',
      '1',
      '0.62'
    ]);
  });

  it('总览看板把顶层目标列成可点进详情的真实链接', async () => {
    const wrapper = await mountPage('/okr/dashboard', Dashboard);
    const hrefs = wrapper.findAll('a').map(link => link.attributes('href'));
    expect(hrefs).toContain('/okr/objective/detail?id=o1');
    // o3 也是顶层（parentId='0'），漏列就等于少一个目标
    expect(hrefs).toContain('/okr/objective/detail?id=o3');
  });

  it('周期管理页的「当前周期」取后端 is_current 那一条，列表仍在', async () => {
    const wrapper = await mountPage('/okr/cycle', Cycle);
    const text = wrapper.text();
    expect(text).toContain('2026 年第四季度 OKR');
    expect(text).toContain('2026 年第三季度 OKR');
  });

  it('目标管理页渲染出目标卡片并带负责人姓名', async () => {
    const wrapper = await mountPage('/okr/objective', ObjectiveList);
    const text = wrapper.text();
    expect(text).toContain('把新用户首日激活率做成行业标杆');
    expect(text).toContain('张伟');
  });

  it('目标详情页按 route.query.id 请求单条目标', async () => {
    await mountPage('/okr/objective/detail', ObjectiveDetail, { id: 'o2' });
    expect(calls.some(call => call.url === '/okr/goal/o2')).toBe(true);
  });

  it('KR 详情页显示打卡说明、关联任务与只读快照声明', async () => {
    const wrapper = await mountPage('/okr/key-result/detail', KrDetail, { id: 'kr1' });
    const text = wrapper.text();
    expect(text).toContain('引导页改版灰度 20%');
    expect(text).toContain('补齐激活事件埋点');
    expect(text).toContain('只读');
  });

  /**
   * 关联业务对象卡（KR 页 / 目标页共用同一个面板组件）。
   *
   * 20261110-chenweihua：断言钉的是「兜底标题确实出现在 DOM」而不是标题本身 ——
   * 假后端没有登记项目/合同的按 id 详情端点，所以这里走的就是关系表拿不到标题的真实形态：
   * 行必须在、文案必须是「类型 · #id」，界面不能因为取不到标题就把这一行吞掉
   * （吞掉了用户连「移除」都点不到，那条关联就成了删不掉的脏数据）。
   */
  it('KR 详情页的关联卡逐行列出后端下发的关联，取不到标题时是兜底文案', async () => {
    const wrapper = await mountPage('/okr/key-result/detail', KrDetail, { id: 'kr1' });
    const text = wrapper.text();
    expect(text).toContain('关联业务对象');
    expect(text).toContain('项目 · #p1');
    expect(text).toContain('合同 · #ct1');
    wrapper.unmount();
  });

  it('目标详情页同样挂出关联卡，并把发起方换成 objective', async () => {
    const wrapper = await mountPage('/okr/objective/detail', ObjectiveDetail, { id: 'o1' });
    expect(wrapper.text()).toContain('关联业务对象');
    expect(calls.some(call => call.url === '/okr/relation/list/objective/o1')).toBe(true);
    wrapper.unmount();
  });

  it('点「移除」打的是 /okr/relation/{id}/remove，只删这条边', async () => {
    const wrapper = await mountPage('/okr/objective/detail', ObjectiveDetail, { id: 'o1' });
    const firstItem = wrapper.find('.okr-relation-panel__item');
    expect(firstItem.exists()).toBe(true);
    await firstItem.find('button').trigger('click');
    await settle();
    expect(calls.some(call => call.url === '/okr/relation/rel-1/remove')).toBe(true);
    wrapper.unmount();
  });

  it('风险看板列出未闭环阻塞（含已升级的那条）', async () => {
    const wrapper = await mountPage('/okr/risk', Risk);
    const text = wrapper.text();
    expect(text).toContain('埋点数据口径与 BI 不一致');
    expect(text).toContain('新手引导需要前端排期');
  });

  it('统计分析页渲染手写 SVG，并展开后端装配好的对齐树', async () => {
    const wrapper = await mountPage('/okr/stat', Stat);
    expect(wrapper.find('svg').exists()).toBe(true);
    expect(wrapper.text()).toContain('搭建自助式新手引导体系');
  });

  it('变更记录页把 jsonb 还原成字段级对比，不直接抛 JSON 文本', async () => {
    const wrapper = await mountPage('/okr/change', Change);
    const text = wrapper.text();
    expect(text).toContain('注册流程提速，目标值收紧');
    // 字段级留痕的前后值是裸标量，页面应显示 90 → 60 而不是原文
    expect(text).toContain('目标值');
    expect(text).not.toContain('{"title"');
  });

  it('评分结算页不出现 [object Object]', async () => {
    const wrapper = await mountPage('/okr/score', Score);
    expect(wrapper.text()).not.toContain('[object Object]');
  });

  it('🔴 接口 500 时页面如实报错，而不是显示假数据（v3.1 §5.4）', async () => {
    resetBackend({ fail: ['/okr/stat/summary'] });
    const wrapper = await mountPage('/okr/dashboard', Dashboard);
    const text = wrapper.text();
    expect(text).toContain('/okr/stat/summary');
    expect(text).toContain('KR 平均得分');
    expect(text).not.toContain('0.62');
    // 🔴 六个统计卡一律退回 --：写 0 会被读成「这个范围内没有目标」，那是界面编出来的数据
    expect(wrapper.findAll('.okr-stat-card__value').map(node => node.text())).toEqual([
      '--',
      '--',
      '--',
      '--',
      '--',
      '--'
    ]);
  });
});
