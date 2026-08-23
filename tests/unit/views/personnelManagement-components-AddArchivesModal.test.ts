/**
 * 新增档案弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AddArchivesModal from '@/views/personnelManagement/components/AddArchivesModal.vue';

const mockApi = {
  createArchive: vi.fn()
};

vi.mock('@/service/api/modules/personnel', () => mockApi);
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() })
}));

describe('AddArchivesModal - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    expect(wrapper.find('.n-card-header').text()).toContain('新增档案');
  });

  it('应该初始化表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.name).toBe('');
  });

  it('应该设置默认性别为男', () => {
    expect(wrapper.vm.formData.gender).toBe('1');
  });

  it('应该设置默认婚姻状况', () => {
    expect(wrapper.vm.formData.maritalStatus).toBe('0');
  });

  it('应该设置默认员工类型', () => {
    expect(wrapper.vm.formData.employeeType).toBe('正式');
  });
});

describe('AddArchivesModal - 表单验证', () => {
  it('应该验证必填姓名', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    await wrapper.vm.handleSubmit();
    expect(mockApi.createArchive).not.toHaveBeenCalled();
  });

  it('应该验证必填身份证', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '';
    wrapper.vm.formData.phone = '13800138000';
    await wrapper.vm.handleSubmit();
    expect(mockApi.createArchive).not.toHaveBeenCalled();
  });

  it('应该验证必填手机号', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '';
    await wrapper.vm.handleSubmit();
    expect(mockApi.createArchive).not.toHaveBeenCalled();
  });

  it('应该通过完整表单验证', async () => {
    mockApi.createArchive.mockResolvedValue({ data: true });
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    await wrapper.vm.handleSubmit();
    expect(mockApi.createArchive).toHaveBeenCalled();
  });
});

describe('AddArchivesModal - 表单操作', () => {
  it('应该允许输入姓名', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '李四';
    expect(wrapper.vm.formData.name).toBe('李四');
  });

  it('应该允许选择性别', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.gender = '2';
    expect(wrapper.vm.formData.gender).toBe('2');
  });

  it('应该允许输入身份证号', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.idCard = '110101199001011234';
    expect(wrapper.vm.formData.idCard).toBe('110101199001011234');
  });

  it('应该允许输入手机号', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.phone = '13900000000';
    expect(wrapper.vm.formData.phone).toBe('13900000000');
  });

  it('应该允许选择婚姻状况', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.maritalStatus = '1';
    expect(wrapper.vm.formData.maritalStatus).toBe('1');
  });

  it('应该允许选择学历', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.education = '5';
    expect(wrapper.vm.formData.education).toBe('5');
  });

  it('应该允许选择政治面貌', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.politicalStatus = '2';
    expect(wrapper.vm.formData.politicalStatus).toBe('2');
  });

  it('应该允许输入民族', async () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.nation = '汉族';
    expect(wrapper.vm.formData.nation).toBe('汉族');
  });
});

describe('AddArchivesModal - 状态管理', () => {
  it('应该默认提交状态为false', () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.vm.submitting).toBe(false);
  });

  it('提交中应该禁用提交按钮', async () => {
    mockApi.createArchive.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    wrapper.vm.handleSubmit();
    expect(wrapper.vm.submitting).toBe(true);
  });

  it('提交后应该重置提交状态', async () => {
    mockApi.createArchive.mockResolvedValue({ data: true });
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    await wrapper.vm.handleSubmit();
    expect(wrapper.vm.submitting).toBe(false);
  });

  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该正确处理提交成功', async () => {
    mockApi.createArchive.mockResolvedValue({ data: true });
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    await wrapper.vm.handleSubmit();
    expect(wrapper.emitted('success')).toBeTruthy();
  });
});

describe('AddArchivesModal - 错误处理', () => {
  it('应该处理提交失败', async () => {
    mockApi.createArchive.mockRejectedValue(new Error('提交失败'));
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    try {
      await wrapper.vm.handleSubmit();
    } catch {}
    expect(wrapper.vm.submitting).toBe(false);
  });

  it('应该处理网络错误', async () => {
    mockApi.createArchive.mockRejectedValue(new Error('Network Error'));
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    try {
      await wrapper.vm.handleSubmit();
    } catch {}
    expect(wrapper.vm.submitting).toBe(false);
  });

  it('应该处理服务器错误', async () => {
    mockApi.createArchive.mockRejectedValue(new Error('服务器内部错误'));
    const wrapper = mount(AddArchivesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-grid': true, 'n-gi': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '张三';
    wrapper.vm.formData.idCard = '110101199001011234';
    wrapper.vm.formData.phone = '13800138000';
    try {
      await wrapper.vm.handleSubmit();
    } catch {}
    expect(wrapper.vm.submitting).toBe(false);
  });
});
