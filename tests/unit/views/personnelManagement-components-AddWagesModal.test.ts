/**
 * 添加工资记录弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AddWagesModal from '@/views/personnelManagement/components/AddWagesModal.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  batchCreateWages: vi.fn()
}));

describe('AddWagesModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(AddWagesModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(AddWagesModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('批量导入工资');
  });
});

describe('AddWagesModal - 文件上传', () => {
  it('应该允许选择上传文件', async () => {
    const wrapper = mount(AddWagesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.fileList).toBeDefined();
  });
});

describe('AddWagesModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AddWagesModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
