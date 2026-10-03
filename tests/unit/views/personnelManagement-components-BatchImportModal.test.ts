/**
 * 批量导入弹窗 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import BatchImportModal from '@/views/personnelManagement/components/BatchImportModal.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  batchImport: vi.fn()
}));

describe('BatchImportModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    type: 'employees'
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(BatchImportModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-button': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(BatchImportModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-button': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('批量导入');
  });
});

describe('BatchImportModal - 文件上传', () => {
  it('应该允许选择上传文件', async () => {
    const wrapper = mount(BatchImportModal, {
      props: { visible: true, type: 'employees' },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.fileList).toBeDefined();
  });
});

describe('BatchImportModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(BatchImportModal, {
      props: { visible: true, type: 'employees' },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-upload': true, 'n-button': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
