/**
 * OKR 中期干预面板（组件级）
 *
 * 20261106-chenweihua：这个面板必须在组件级测，页面级测不到 ——
 * 风险看板把「强制干预」放在第二个 NTabs Tab 里，未激活的页签压根不进 DOM。
 *
 * 守的是四条**后端语义**，不是样式：
 * 1. 决策只有封闭三档，没有「维持现状」（后端 `InterventionTypeEnum` 就三个值）；
 * 2. 类型与说明都齐了才能提交，且说明会去掉首尾空格再 emit；
 * 3. 提交中（pendingId 命中本条）与「本条其实已决策」都必须挡住重复提交，
 *    因为后端对已决策的 KR 直接抛异常，重复点击只会变成一条错误提示；
 * 4. 落后原因与预期/实际进度**只用后端给的值**，面板自己不算 50% 规则。
 *
 * 面板本身不发请求（模块约定 #4：写接口与成功后刷新由页面编排），所以这里只看 emit。
 *
 * 🔴 props 走 scanInterventions / fetchInterventionDecisions 取，不直接吃 INTERVENTION_ITEMS：
 * 后端把数字以字符串下发（`cycleWeek: "11"`），归一是数据层做的，夹具是线上原始形态；
 * 直接把原始夹具当 props 传，测的就不是运行时真正交给面板的那份数据。
 */
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchInterventionDecisions, scanInterventions } from '@/service/api/okr';
import OkrInterventionPanel from '../OkrInterventionPanel.vue';
import { naiveStubs } from '../../__tests__/uiStubs';

vi.mock('@/service/request', async () => {
  const fake = await import('../../__tests__/fakeBackend');
  return { request: (config: never) => fake.fakeRequest(config) };
});

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/okr/objective/detail', component: { template: '<div />' } },
      { path: '/okr/key-result/detail', component: { template: '<div />' } }
    ]
  });
}

/** 归一之后的两份数组：与页面真正传给面板的那两份同形 */
async function normalizedProps() {
  const [scan, decisions] = await Promise.all([scanInterventions('c1'), fetchInterventionDecisions('c1')]);
  return { items: scan.data ?? [], decisions: decisions.data ?? [] };
}

type PanelProps = Awaited<ReturnType<typeof normalizedProps>>;

async function mountPanel(options: Partial<PanelProps> & { loading?: boolean; pendingId?: string | null } = {}) {
  const base = await normalizedProps();
  const wrapper = mount(OkrInterventionPanel, {
    props: {
      items: options.items ?? base.items,
      decisions: options.decisions ?? base.decisions,
      loading: options.loading ?? false,
      pendingId: options.pendingId ?? null,
      titleOf: (keyResultId: string) => `KR:${keyResultId}`
    },
    global: { plugins: [buildRouter()], stubs: naiveStubs }
  });
  return { wrapper, ...base };
}

type PanelWrapper = Awaited<ReturnType<typeof mountPanel>>['wrapper'];

/** 面板里的三档单选：用原生 radio，替身不需要额外配合 */
function optionInputs(wrapper: PanelWrapper) {
  return wrapper.findAll('input[type="radio"]');
}

function reasonInput(wrapper: PanelWrapper) {
  return wrapper.find('input.stub-input');
}

function positiveButton(wrapper: PanelWrapper) {
  return wrapper.find('button.stub-popconfirm-positive');
}

/** 「提交决策」按钮：面板里只有清单每条 KR 各一个 */
function submitButtons(wrapper: PanelWrapper) {
  return wrapper.findAll('button').filter(node => node.text() === '提交决策');
}

describe('OkrInterventionPanel', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('🔴 数据层把后端下发的字符串数字归一成 number，面板才敢直接排进度条', async () => {
    const { items } = await normalizedProps();
    expect(items).toHaveLength(1);
    expect(typeof items[0].cycleWeek).toBe('number');
    expect(typeof items[0].expectedProgress).toBe('number');
    expect(typeof items[0].actualProgress).toBe('number');
  });

  it('🔴 决策只有封闭三档，界面上不存在「维持现状」', async () => {
    const { wrapper } = await mountPanel();
    const labels = optionInputs(wrapper).map(input => input.attributes('value'));
    expect(labels).toEqual(['adjust_target', 'adjust_resource', 'abandon']);
    const text = wrapper.text();
    expect(text).toContain('调整目标');
    expect(text).toContain('调整资源');
    expect(text).toContain('放弃');
    // 规则文案解释的是「为什么只有三项」，而不是提供一个第四项
    expect(text).toContain('没有决策等于没有复盘');
    expect(text).not.toContain('继续观察');
    wrapper.unmount();
  });

  it('预期/实际进度与落后原因全部用后端给的值，面板自己不算', async () => {
    const { wrapper } = await mountPanel();
    const text = wrapper.text();
    expect(text).toContain('第 11 周');
    expect(text).toContain('预期 77%');
    expect(text).toContain('实际 15%');
    expect(text).toContain('实际进度落后预期 62 个百分点');
    expect(text).toContain('存在未闭环的 critical 阻塞');
    // 进度条宽度同样直接取后端数字（77% 而不是前端按周次推算的百分比）
    const widths = wrapper.findAll('.okr-intervention__bar-fill').map(node => node.attributes('style'));
    expect(widths).toContain('width: 77%;');
    expect(widths).toContain('width: 15%;');
    wrapper.unmount();
  });

  it('🔴 没选类型或没写说明时提交按钮禁用，且点了也不 emit', async () => {
    const { wrapper } = await mountPanel({ decisions: [] });
    expect(submitButtons(wrapper)[0]?.attributes('disabled')).toBeDefined();
    await positiveButton(wrapper).trigger('click');
    expect(wrapper.emitted('decide')).toBeUndefined();

    await optionInputs(wrapper)[1].setValue('adjust_resource');
    expect(submitButtons(wrapper)[0]?.attributes('disabled')).toBeDefined();
    await positiveButton(wrapper).trigger('click');
    expect(wrapper.emitted('decide')).toBeUndefined();
    wrapper.unmount();
  });

  it('🔴 类型 + 说明齐备后确认提交：emit 的 payload 正好是后端 decide 的三个入参', async () => {
    // 用「本条尚未决策」的清单：canSubmit 的第二道判据就是 decidedIds
    const { wrapper } = await mountPanel({ decisions: [] });
    await optionInputs(wrapper)[1].setValue('adjust_resource');
    await reasonInput(wrapper).setValue('  增派两名前端至引导改版  ');
    expect(submitButtons(wrapper)[0]?.attributes('disabled')).toBeUndefined();

    await positiveButton(wrapper).trigger('click');
    const events = wrapper.emitted('decide');
    expect(events).toHaveLength(1);
    expect(events?.[0]?.[0]).toEqual({
      keyResultId: 'kr3',
      type: 'adjust_resource',
      reason: '增派两名前端至引导改版'
    });
    wrapper.unmount();
  });

  it('🔴 提交中（pendingId 命中本条）不能重复点：后端拒绝覆盖，只会变成一条错误', async () => {
    const { wrapper } = await mountPanel({ decisions: [], pendingId: 'kr3' });
    await optionInputs(wrapper)[0].setValue('adjust_target');
    await reasonInput(wrapper).setValue('把目标值从 80% 降到 60%');
    expect(submitButtons(wrapper)[0]?.attributes('disabled')).toBeDefined();
    await positiveButton(wrapper).trigger('click');
    expect(wrapper.emitted('decide')).toBeUndefined();
    wrapper.unmount();
  });

  it('🔴 清单里出现已决策的 KR 时同样拒绝再次提交（后端 change_log 是唯一判据）', async () => {
    const { wrapper } = await mountPanel();
    await optionInputs(wrapper)[2].setValue('abandon');
    await reasonInput(wrapper).setValue('引导改版并入下季度');
    await positiveButton(wrapper).trigger('click');
    expect(wrapper.emitted('decide')).toBeUndefined();
    wrapper.unmount();
  });

  it('已决策记录只读展示：中文档位、说明、操作人与时间都在，且没有任何编辑入口', async () => {
    const { wrapper, items } = await mountPanel();
    const row = wrapper.find('.okr-intervention__decided-row');
    expect(row.exists()).toBe(true);
    expect(row.text()).toContain('调整资源');
    expect(row.text()).toContain('增派两名前端至引导改版');
    expect(row.text()).toContain('张伟');
    expect(row.text()).toContain('2026-11-06');
    // 「修改决策」在系统里不存在：整块只有清单里那条 KR 的一个提交按钮
    expect(submitButtons(wrapper)).toHaveLength(items.length);
    wrapper.unmount();
  });

  it('计数文案取真实条数，空清单走空态而不是留着半张卡', async () => {
    const { wrapper } = await mountPanel();
    expect(wrapper.text()).toContain('待决策 1 条 · 本周期已决策 1 条');
    wrapper.unmount();

    const empty = (await mountPanel({ items: [], decisions: [] })).wrapper;
    expect(empty.text()).toContain('当前没有需要强制干预的 KR');
    expect(empty.findAll('input[type="radio"]')).toHaveLength(0);
    empty.unmount();
  });
});
