/**
 * 图片上传组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ImageUpload from '@/views/portal/panel-settings/components/ImageUpload.vue';

describe('ImageUpload - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { value: '' };

  it('应该正确挂载组件', () => {
    wrapper = mount(ImageUpload, {
      props: defaultProps,
      global: { stubs: { 'n-upload': true, 'n-image': true, 'n-button': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示上传区域', () => {
    wrapper = mount(ImageUpload, {
      props: defaultProps,
      global: { stubs: { 'n-upload': true, 'n-image': true, 'n-button': true } }
    });
    expect(wrapper.find('.upload-area').exists()).toBe(true);
  });
});

describe('ImageUpload - 上传操作', () => {
  it('应该显示已上传图片', () => {
    const wrapper = mount(ImageUpload, {
      props: { value: '/uploaded/image.jpg' },
      global: { stubs: { 'n-upload': true, 'n-image': true, 'n-button': true } }
    });
    expect(wrapper.find('n-image').exists()).toBe(true);
  });
});

describe('ImageUpload - 用户交互', () => {
  it('应该触发删除事件', async () => {
    const wrapper = mount(ImageUpload, {
      props: { value: '/uploaded/image.jpg' },
      global: { stubs: { 'n-upload': true, 'n-image': true, 'n-button': true } }
    });
    await wrapper.find('.delete-btn').trigger('click');
    expect(wrapper.emitted('delete')).toBeTruthy();
  });
});
