/**
 * 门户首页 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PortalHomeIndex from '@/views/portal/portal-home/index.vue';

vi.mock('@/service/api/portal', () => ({
  fetchPortalData: vi.fn(),
  fetchPanels: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('PortalHomeIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示首页容器', () => {
    expect(wrapper.find('.portal-home').exists()).toBe(true);
  });

  it('应该初始化加载状态', () => {
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('PortalHomeIndex - 数据加载', () => {
  it('应该正确加载门户数据', async () => {
    const mockData = {
      panels: [
        { id: 1, type: 'card', title: '卡片面板' },
        { id: 2, type: 'chart', title: '图表面板' }
      ]
    };
    const { fetchPortalData } = await import('@/service/api/portal');
    fetchPortalData.mockResolvedValue({ data: mockData });

    const wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    expect(wrapper.vm.panels).toBeDefined();
  });

  it('应该处理加载错误', async () => {
    const { fetchPortalData } = await import('@/service/api/portal');
    fetchPortalData.mockRejectedValue(new Error('加载失败'));

    const wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    expect(wrapper.vm.panels).toBeDefined();
  });
});

describe('PortalHomeIndex - 面板渲染', () => {
  it('应该正确渲染面板列表', async () => {
    const mockData = {
      panels: [
        { id: 1, type: 'card' },
        { id: 2, type: 'chart' }
      ]
    };
    const { fetchPortalData } = await import('@/service/api/portal');
    fetchPortalData.mockResolvedValue({ data: mockData });

    const wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    expect(wrapper.findAll('.panel-item').length).toBe(2);
  });
});

describe('PortalHomeIndex - 用户交互', () => {
  it('应该触发面板刷新事件', async () => {
    const wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await wrapper.vm.handleRefresh();
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('PortalHomeIndex - 状态管理', () => {
  it('应该正确刷新面板数据', async () => {
    const wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    await wrapper.vm.handleRefresh();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('PortalHomeIndex - 错误处理', () => {
  it('应该处理刷新失败', async () => {
    const { fetchPortalData } = await import('@/service/api/portal');
    fetchPortalData.mockRejectedValue(new Error('刷新失败'));

    const wrapper = mount(PortalHomeIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleRefresh();
    } catch {}
    expect(wrapper.vm.loading).toBe(false);
  });
});
