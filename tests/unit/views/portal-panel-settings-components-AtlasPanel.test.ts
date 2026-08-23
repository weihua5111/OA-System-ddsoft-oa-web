/**
 * 图册面板组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AtlasPanel from '@/views/portal/panel-settings/components/AtlasPanel.vue';

describe('AtlasPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { images: [], columns: 3 };

  it('应该正确挂载组件', () => {
    wrapper = mount(AtlasPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-image': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染图册网格', () => {
    wrapper = mount(AtlasPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-image': true } }
    });
    expect(wrapper.find('.atlas-grid').exists()).toBe(true);
  });
});

describe('AtlasPanel - 图片渲染', () => {
  it('应该正确渲染图片列表', () => {
    const testImages = [
      { id: 1, url: '/img1.jpg' },
      { id: 2, url: '/img2.jpg' }
    ];
    const wrapper = mount(AtlasPanel, {
      props: { images: testImages, columns: 3 },
      global: { stubs: { 'n-card': true, 'n-image': true } }
    });
    expect(wrapper.findAll('.atlas-item').length).toBe(2);
  });
});

describe('AtlasPanel - 用户交互', () => {
  it('应该触发图片点击事件', async () => {
    const wrapper = mount(AtlasPanel, {
      props: { images: [{ id: 1, url: '/img1.jpg' }], columns: 3 },
      global: { stubs: { 'n-card': true, 'n-image': true } }
    });
    await wrapper.find('.atlas-item').trigger('click');
    expect(wrapper.emitted('image-click')).toBeTruthy();
  });
});
