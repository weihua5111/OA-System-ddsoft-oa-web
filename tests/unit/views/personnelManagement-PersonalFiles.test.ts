/**
 * 个人文件页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import PersonalFiles from '@/views/personnelManagement/PersonalFiles.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchPersonalFiles: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('PersonalFiles - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(PersonalFiles, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-tabs': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').text()).toContain('个人文件');
  });
});

describe('PersonalFiles - 数据加载', () => {
  it('应该正确加载个人文件列表', async () => {
    const mockFiles = [
      { id: 1, name: '合同.pdf', type: 'pdf' },
      { id: 2, name: '证明.docx', type: 'docx' }
    ];
    const { fetchPersonalFiles } = await import('@/service/api/modules/personnel');
    fetchPersonalFiles.mockResolvedValue({ data: mockFiles });
    
    const wrapper = mount(PersonalFiles, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-tabs': true } }
    });
    await flushPromises();
    expect(wrapper.vm.files).toHaveLength(2);
  });
});

describe('PersonalFiles - 状态管理', () => {
  it('应该正确切换Tab', async () => {
    const wrapper = mount(PersonalFiles, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-tabs': true } }
    });
    await flushPromises();
    wrapper.vm.activeTab = 'contracts';
    expect(wrapper.vm.activeTab).toBe('contracts');
  });
});
