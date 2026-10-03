/**
 * 合同文件预览 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ContractFilePreview from '@/views/personnelManagement/contract/ContractFilePreview.vue';

describe('ContractFilePreview - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    fileUrl: '/contract/test.pdf',
    visible: true
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(ContractFilePreview, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-spin': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示预览区域', () => {
    wrapper = mount(ContractFilePreview, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-spin': true } }
    });
    expect(wrapper.find('.preview-area').exists()).toBe(true);
  });
});

describe('ContractFilePreview - 文件预览', () => {
  it('应该正确显示PDF文件', () => {
    const wrapper = mount(ContractFilePreview, {
      props: {
        fileUrl: '/contract/test.pdf',
        visible: true
      },
      global: { stubs: { 'n-modal': true, 'n-spin': true } }
    });
    expect(wrapper.find('embed, iframe, .pdf-viewer').exists()).toBe(true);
  });
});
