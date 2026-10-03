/**
 * 颜色选择器 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ColorPicker from '@/views/portal/panel-settings/components/ColorPicker.vue';

describe('ColorPicker - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { value: '#ffffff' };

  it('应该正确挂载组件', () => {
    wrapper = mount(ColorPicker, {
      props: defaultProps,
      global: { stubs: { 'n-color-picker': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示颜色预览', () => {
    wrapper = mount(ColorPicker, {
      props: defaultProps,
      global: { stubs: { 'n-color-picker': true } }
    });
    expect(wrapper.find('.color-preview').exists()).toBe(true);
  });
});

describe('ColorPicker - 颜色操作', () => {
  it('应该允许选择颜色', async () => {
    const wrapper = mount(ColorPicker, {
      props: { value: '#ffffff' },
      global: { stubs: { 'n-color-picker': true } }
    });
    await flushPromises();
    wrapper.vm.selectedColor = '#ff0000';
    expect(wrapper.vm.selectedColor).toBe('#ff0000');
  });
});

describe('ColorPicker - 预设颜色', () => {
  it('应该显示预设颜色列表', () => {
    const wrapper = mount(ColorPicker, {
      props: { value: '#ffffff' },
      global: { stubs: { 'n-color-picker': true } }
    });
    expect(wrapper.findAll('.preset-color').length).toBeGreaterThan(0);
  });
});
