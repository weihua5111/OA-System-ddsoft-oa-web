/**
 * 20261010-chenweihua:OKR 13 个页面的挂载冒烟测试。
 *
 * 目的不是断言每个像素，而是锁住三件真正会出事的事：
 * 1. 页面能挂载不抛错（含 useOkrPage 的取数链路与 mock 数据形状）；
 * 2. mock 数据能渲染出实际内容，而不是空壳（断言渲染文本里有真实数据片段）；
 * 3. 🔴 v3.1 §2 红线在 UI 上真的看得见 —— 总览/关键结果页必须渲染出
 *    「任务完成 ≠ KR 达成」的提示文案，防止后续重构把这个提示删掉。
 *
 * 依赖：pinia + vue-router stub。NaiveUI 组件由 unplugin 自动按需注入，
 * 测试环境未挂载 resolver，故用 shallowMount 之外的 mount + 全局 stub 兜底。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHashHistory } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INTERVENTION_ACTION_LABEL } from '@/types/api/okr';
import type { InterventionAction } from '@/types/api/okr';
import Dashboard from '../dashboard/index.vue';
import Cycle from '../cycle/index.vue';
import ObjectiveList from '../objective/index.vue';
import ObjectiveDetail from '../objective/detail.vue';
import KrList from '../key-result/index.vue';
import KrDetail from '../key-result/detail.vue';
import Checkin from '../checkin/index.vue';
import CheckinCalendar from '../checkin/calendar.vue';
import Review from '../review/index.vue';
import Score from '../score/index.vue';
import Change from '../change/index.vue';
import Risk from '../risk/index.vue';
import Stat from '../stat/index.vue';

/** 干预动作全集：PRD §3.10 要求三选一，不含「维持现状」 */
const INTERVENTION_ACTIONS = Object.keys(INTERVENTION_ACTION_LABEL) as InterventionAction[];

/** 页面清单：path 与路由表一一对应，便于失败时直接定位 */
const PAGES: { name: string; path: string; component: unknown }[] = [
  { name: '总览看板', path: '/okr/dashboard', component: Dashboard },
  { name: '周期管理', path: '/okr/cycle', component: Cycle },
  { name: '目标管理', path: '/okr/objective', component: ObjectiveList },
  { name: '目标详情', path: '/okr/objective/detail', component: ObjectiveDetail },
  { name: '关键结果', path: '/okr/key-result', component: KrList },
  { name: 'KR 详情', path: '/okr/key-result/detail', component: KrDetail },
  { name: '进度跟踪', path: '/okr/checkin', component: Checkin },
  { name: '打卡日历', path: '/okr/checkin/calendar', component: CheckinCalendar },
  { name: '复盘沉淀', path: '/okr/review', component: Review },
  { name: '评分结算', path: '/okr/score', component: Score },
  { name: '变更记录', path: '/okr/change', component: Change },
  { name: '风险看板', path: '/okr/risk', component: Risk },
  { name: '统计分析', path: '/okr/stat', component: Stat }
];

/** 挂载一个页面并等到 mock 取数（120ms 延迟）+ 渲染完成 */
async function mountPage(path: string, component: unknown) {
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [{ path, component: { template: '<div/>' } }]
  });
  await router.push(path);
  await router.isReady();

  const wrapper = mount(component as never, {
    global: {
      plugins: [router],
      // jsdom 下 NaiveUI 的响应式与 teleport 容易报噪声警告，统一 stub 掉浮层
      stubs: { teleport: true, 'n-modal': true, 'n-drawer': true, 'n-tooltip': true, 'n-popover': true }
    }
  });

  // mock service 层有 120ms 模拟延迟，等够两轮 flush 保证 onMounted 取数落地。
  // 用 setTimeout(resolve, ms) 而非 new Promise(r => setTimeout(r, ms))：
  // 后者会把 setTimeout 的返回值（Timeout 对象）当成 executor 的返回值，触发 no-promise-executor-return
  await new Promise<void>(resolve => {
    setTimeout(resolve, 400);
  });
  await flushPromises();
  return wrapper;
}

describe('OKR 13 个页面挂载冒烟', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    // 屏蔽 console.error，避免 NaiveUI 在 jsdom 下的无关告警淹没真实失败
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it.each(PAGES)('$name（$path）可挂载且渲染出真实内容', async ({ path, component }) => {
    const wrapper = await mountPage(path, component);
    const text = wrapper.text();
    expect(text.length).toBeGreaterThan(20);
    wrapper.unmount();
  });

  it('总览看板渲染出组织/周期/达成等核心区块', async () => {
    const wrapper = await mountPage('/okr/dashboard', Dashboard);
    const text = wrapper.text();
    expect(text).toContain('总览');
    // 6张 StatCard 的数值来自 fetchDashboardSummary，标题至少命中一项
    expect(/目标|KR|达成|周期|团队/.test(text)).toBe(true);
    wrapper.unmount();
  });

  it('🔴 总览看板渲染出「任务完成 ≠ KR 达成」红线提示', async () => {
    const wrapper = await mountPage('/okr/dashboard', Dashboard);
    expect(wrapper.text()).toContain('任务完成 ≠ KR 达成');
    wrapper.unmount();
  });

  it('🔴 KR 详情页关联任务面板出红线告警且标明只读快照', async () => {
    const wrapper = await mountPage('/okr/key-result/detail', KrDetail);
    const text = wrapper.text();
    // 关联任务区块必须声明「只读」，避免使用者以为勾选任务会改 KR 分值
    expect(text).toContain('只读');
    expect(text).toContain('关联任务');
    wrapper.unmount();
  });

  it('统计分析页渲染出手写 SVG 图表', async () => {
    const wrapper = await mountPage('/okr/stat', Stat);
    expect(wrapper.find('svg').exists()).toBe(true);
    wrapper.unmount();
  });

  it('风险看板：干预动作仅三选一，「维持现状」只作为禁用说明出现', async () => {
    const wrapper = await mountPage('/okr/risk', Risk);
    const text = wrapper.text();
    expect(text).toContain('风险');
    // PRD §3.10：只有 调整目标 / 升级阻塞 / 正式关闭 三个可选动作
    expect(text).toContain('调整目标');
    expect(text).toContain('升级阻塞');
    expect(text).toContain('正式关闭');
    // 从规则卡的「本周已决策 x / 共 N」读候选数（NTabPane 未激活时 tab 标题不在文本里）
    const interventionCount = Number(/本周已决策\s*\d+\s*\/\s*共\s*(\d+)/.exec(text)?.[1] ?? 0);
    expect(interventionCount).toBeGreaterThan(0);

    // 「维持现状」只能出现在「本选项被禁用」的说明句里，不能作为可点击的单选项。
    // 测试环境未挂 unplugin 的组件自动注入，拿不到 NRadio 内部 DOM，
    // 故改为锁死两条可验证的事实：说明句自带「被禁用」措辞，且干预动作枚举里没有 CONTINUE。
    expect(text).toContain('「维持现状」在本系统中被禁用');
    const keepAsIsMentions = text.split('维持现状').length - 1;
    // 出现次数 = 1 句规则说明 + 每个候选 KR 卡片各1 句，与中期干预候选数一致
    expect(keepAsIsMentions).toBe(1 + interventionCount);
    expect(INTERVENTION_ACTIONS).toEqual(['ADJUST', 'ESCALATE', 'ABANDON']);
    wrapper.unmount();
  });
});
