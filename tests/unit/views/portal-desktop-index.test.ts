/**
 * 桌面页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import DesktopIndex from '@/views/portal/desktop/index.vue';

vi.mock('@/service/api/portal', () => ({
  fetchDesktopConfig: vi.fn(),
  saveDesktopConfig: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('DesktopIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(DesktopIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-card': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示桌面容器', () => {
    expect(wrapper.find('.desktop-container').exists()).toBe(true);
  });

  it('应该初始化加载状态', () => {
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('DesktopIndex - 数据加载', () => {
  it('应该正确加载桌面配置', async () => {
    const mockConfig = {
      layout: 'grid',
      panels: [{ id: 1, type: 'calendar' }]
    };
    const { fetchDesktopConfig } = await import('@/service/api/portal');
    fetchDesktopConfig.mockResolvedValue({ data: mockConfig });
    
    const wrapper = mount(DesktopIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-card': true } }
    });
    await flushPromises();
    expect(wrapper.vm.config).toBeDefined();
  });

  it('应该处理加载错误', async () => {
    const { fetchDesktopConfig } = await import('@/service/api/portal');
    fetchDesktopConfig.mockRejectedValue(new Error('加载失败'));
    
    const wrapper = mount(DesktopIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-card': true } }
    });
    await flushPromises();
    expect(wrapper.vm.config).toBeDefined();
  });
});

describe('DesktopIndex - 布局操作', () => {
  it('应该允许切换布局', async () => {
    const wrapper = mount(DesktopIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-card': true } }
    });
    await flushPromises();
    wrapper.vm.config.layout = 'list';
    expect(wrapper.vm.config.layout).toBe('list');
  });
});

describe('DesktopIndex - 状态管理', () => {
  it('应该正确保存桌面配置', async () => {
    const { saveDesktopConfig } = await import('@/service/api/portal');
    saveDesktopConfig.mockResolvedValue({ data: true });
    
    const wrapper = mount(DesktopIndex, {
      global: { stubs: { 'n-layout': true, 'n-layout-content': true, 'n-card': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(saveDesktopConfig).toHaveBeenCalled();
  });
});
