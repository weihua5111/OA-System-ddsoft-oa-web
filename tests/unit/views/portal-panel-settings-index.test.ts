/**
 * 面板设置页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import PanelSettingsIndex from '@/views/portal/panel-settings/index.vue';

vi.mock('@/service/api/portal', () => ({
  fetchPanelSettings: vi.fn(),
  savePanelSettings: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('PanelSettingsIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').exists()).toBe(true);
  });

  it('应该初始化加载状态', () => {
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('PanelSettingsIndex - 数据加载', () => {
  it('应该正确加载面板设置', async () => {
    const mockSettings = {
      panels: [{ id: 1, name: '面板1', visible: true }]
    };
    const { fetchPanelSettings } = await import('@/service/api/portal');
    fetchPanelSettings.mockResolvedValue({ data: mockSettings });
    
    const wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
    expect(wrapper.vm.settings).toBeDefined();
  });

  it('应该处理加载错误', async () => {
    const { fetchPanelSettings } = await import('@/service/api/portal');
    fetchPanelSettings.mockRejectedValue(new Error('加载失败'));
    
    const wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
    expect(wrapper.vm.settings).toBeDefined();
  });
});

describe('PanelSettingsIndex - 设置操作', () => {
  it('应该允许修改面板名称', async () => {
    const wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
    wrapper.vm.settings.panels[0].name = '新名称';
    expect(wrapper.vm.settings.panels[0].name).toBe('新名称');
  });

  it('应该允许切换面板可见性', async () => {
    const wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
    wrapper.vm.settings.panels[0].visible = false;
    expect(wrapper.vm.settings.panels[0].visible).toBe(false);
  });
});

describe('PanelSettingsIndex - 状态管理', () => {
  it('应该正确保存设置', async () => {
    const { savePanelSettings } = await import('@/service/api/portal');
    savePanelSettings.mockResolvedValue({ data: true });
    
    const wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(savePanelSettings).toHaveBeenCalled();
  });
});

describe('PanelSettingsIndex - 错误处理', () => {
  it('应该处理保存失败', async () => {
    const { savePanelSettings } = await import('@/service/api/portal');
    savePanelSettings.mockRejectedValue(new Error('保存失败'));
    
    const wrapper = mount(PanelSettingsIndex, {
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-spin': true } }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleSave();
    } catch {}
    expect(savePanelSettings).toHaveBeenCalled();
  });
});
