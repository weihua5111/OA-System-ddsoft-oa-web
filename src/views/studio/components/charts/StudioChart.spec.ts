/**
 * STUDIO-AI-02-B1-WP1：StudioChart 渲染测试
 * （ready / empty / loading / blocked 安全降级 / 主题 / props 响应 / 点击事件 / 初始化失败降级）。
 * jsdom 无 canvas 2d，通过 vi.mock 替换 engine.initChart，断言传给 echarts 的 option 经过白名单。
 */
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import type { ChartType } from '../../core/chart/types';
import { chartDefaultProps } from '../../core/chart/presets';
import { DARK_CHART_TOKENS } from '../../core/chart/theme';
import StudioChart from './StudioChart.vue';

const mocks = vi.hoisted(() => ({
  initChart: vi.fn()
}));

vi.mock('../../core/chart/engine', () => ({
  initChart: mocks.initChart
}));

interface MockInstance {
  setOption: ReturnType<typeof vi.fn>;
  resize: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  off: ReturnType<typeof vi.fn>;
}

let instance: MockInstance;

function makeInstance(): MockInstance {
  return {
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
    on: vi.fn(),
    off: vi.fn()
  };
}

function makeNode(props: Record<string, unknown>, overrides: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id: 'ch_1',
    type: 'chart',
    left: 0,
    top: 0,
    width: 480,
    height: 300,
    rotate: 0,
    name: '图表',
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 8,
    opacity: 1,
    props,
    ...overrides
  };
}

function nodeOf(chartType: ChartType, patch: Record<string, unknown> = {}, revision = 1) {
  const props = { ...chartDefaultProps(chartType), ...patch };
  return { node: makeNode(props), revision };
}

async function settle() {
  await flushPromises();
  await nextTick();
  await flushPromises();
  await nextTick();
}

describe('StudioChart 渲染与安全降级', () => {
  beforeEach(() => {
    mocks.initChart.mockReset();
    instance = makeInstance();
    mocks.initChart.mockReturnValue(instance);
  });

  it('ready：安全 option 传给 echarts.setOption，并绑定 chart type 属性', async () => {
    const { node, revision } = nodeOf('line');
    const wrapper = mount(StudioChart, { props: { node, revision, interactive: true } });
    await settle();

    expect(wrapper.attributes('data-chart-state')).toBe('ready');
    expect(wrapper.attributes('data-chart-type')).toBe('line');
    expect(mocks.initChart).toHaveBeenCalledTimes(1);
    expect(instance.setOption).toHaveBeenCalledTimes(1);
    const [option, opts] = instance.setOption.mock.calls[0] as [Record<string, unknown>, { notMerge: boolean }];
    expect((option.series as { type: string }[])[0]!.type).toBe('line');
    expect(opts).toEqual({ notMerge: true });
    expect(instance.on).toHaveBeenCalledWith('click', expect.any(Function));

    wrapper.unmount();
    expect(instance.dispose).toHaveBeenCalledTimes(1);
  });

  it('空态：无数据时渲染空态文案且不初始化 echarts', async () => {
    const { node, revision } = nodeOf('line', { series: [], categories: [], emptyText: '暂无图表数据' });
    const wrapper = mount(StudioChart, { props: { node, revision } });
    await settle();

    expect(wrapper.attributes('data-chart-state')).toBe('empty');
    expect(wrapper.find('.studio-chart__empty').exists()).toBe(true);
    expect(wrapper.text()).toContain('暂无图表数据');
    expect(mocks.initChart).not.toHaveBeenCalled();
    expect(instance.setOption).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('加载态：props.loading 控制加载提示；关闭后恢复渲染', async () => {
    const { node, revision } = nodeOf('bar', { loading: true, loadingText: '加载数据中…' });
    const wrapper = mount(StudioChart, { props: { node, revision } });
    await settle();

    expect(wrapper.attributes('data-chart-state')).toBe('loading');
    expect(wrapper.find('.studio-chart__loading').exists()).toBe(true);
    expect(wrapper.text()).toContain('加载数据中…');
    expect(mocks.initChart).not.toHaveBeenCalled();
    expect(instance.setOption).not.toHaveBeenCalled();

    const nextNode = makeNode({ ...node.props, loading: false });
    await wrapper.setProps({ node: nextNode, revision: revision + 1 });
    await settle();

    expect(wrapper.attributes('data-chart-state')).toBe('ready');
    expect(instance.setOption).toHaveBeenCalledTimes(1);
    expect((instance.setOption.mock.calls[0]![0] as { series: { type: string }[] }).series[0]!.type).toBe('bar');
    wrapper.unmount();
  });

  it('安全降级：非法 option（HTML 注入）显示空态、记录错误、绝不调用 echarts', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { node, revision } = nodeOf('line', { title: '<img src=x onerror=alert(1)>' });
    const wrapper = mount(StudioChart, { props: { node, revision } });
    await settle();

    expect(wrapper.attributes('data-chart-state')).toBe('blocked');
    expect(wrapper.find('.studio-chart__empty').exists()).toBe(true);
    expect(wrapper.text()).toContain('暂无数据');
    expect(mocks.initChart).not.toHaveBeenCalled();
    expect(instance.setOption).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
    expect(String(warnSpy.mock.calls[0]![0])).toContain('[studio-chart]');
    warnSpy.mockRestore();
    wrapper.unmount();
  });

  it('props 变化响应：revision 更新后重新构建并 setOption', async () => {
    const { node, revision } = nodeOf('line');
    const wrapper = mount(StudioChart, { props: { node, revision } });
    await settle();
    expect(instance.setOption).toHaveBeenCalledTimes(1);

    instance.setOption.mockClear();
    const nextNode = makeNode({ ...node.props, title: '新标题' });
    await wrapper.setProps({ node: nextNode, revision: revision + 1 });
    await settle();

    expect(instance.setOption).toHaveBeenCalledTimes(1);
    const option = instance.setOption.mock.calls[0]![0] as { title: { text: string } };
    expect(option.title.text).toBe('新标题');
    wrapper.unmount();
  });

  it('点击事件：echarts click 回调 emit chartClick 并冒泡 studio-chart-click', async () => {
    const { node, revision } = nodeOf('pie');
    const wrapper = mount(StudioChart, { props: { node, revision, interactive: true } });
    await settle();

    const clickCall = instance.on.mock.calls.find(call => call[0] === 'click');
    expect(clickCall).toBeDefined();
    const handler = clickCall![1] as (params: unknown) => void;
    let domDetail: unknown = null;
    wrapper.element.addEventListener('studio-chart-click', (event: Event) => {
      domDetail = (event as CustomEvent).detail;
    });
    handler({ name: '直接访问', seriesName: '访问来源', dataIndex: 0, seriesIndex: 0, value: 335 });

    const emitted = wrapper.emitted('chartClick');
    expect(emitted).toBeDefined();
    expect(emitted![0]![0]).toEqual({
      chartType: 'pie',
      name: '直接访问',
      seriesName: '访问来源',
      dataIndex: 0,
      seriesIndex: 0,
      value: 335
    });
    expect(domDetail).toEqual(emitted![0]![0]);
    wrapper.unmount();
  });

  it('暗色主题：theme=dark 时 option 使用暗色调色令牌', async () => {
    const { node, revision } = nodeOf('line', { theme: 'dark' });
    const wrapper = mount(StudioChart, { props: { node, revision } });
    await settle();

    const option = instance.setOption.mock.calls[0]![0] as { tooltip: { backgroundColor: string } };
    expect(option.tooltip.backgroundColor).toBe(DARK_CHART_TOKENS.tooltipBg);
    wrapper.unmount();
  });

  it('初始化失败（canvas 不可用）时降级显示错误提示', async () => {
    mocks.initChart.mockImplementationOnce(() => {
      throw new Error('canvas 不可用');
    });
    const { node, revision } = nodeOf('line');
    const wrapper = mount(StudioChart, { props: { node, revision } });
    await settle();

    expect(wrapper.attributes('data-chart-state')).toBe('error');
    expect(wrapper.text()).toContain('图表渲染失败');
    expect(instance.setOption).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
