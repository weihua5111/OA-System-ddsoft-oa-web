/**
 * 迷你饼图组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import MiniPie from '@/views/portal/portal-home/panels/components/MiniPie.vue';

describe('MiniPie - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { data: [], title: '饼图' };

  it('应该正确挂载组件', () => {
    wrapper = mount(MiniPie, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-progress': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示饼图标题', () => {
    wrapper = mount(MiniPie, {
      props: { data: [], title: '销售占比' },
      global: { stubs: { 'n-card': true, 'n-progress': true } }
    });
    expect(wrapper.find('.chart-title').text()).toContain('销售占比');
  });
});

describe('MiniPie - 数据渲染', () => {
  it('应该正确渲染数据项', () => {
    const testData = [
      { name: '类目1', value: 30, color: '#ff0000' },
      { name: '类目2', value: 70, color: '#00ff00' }
    ];
    const wrapper = mount(MiniPie, {
      props: { data: testData, title: '饼图' },
      global: { stubs: { 'n-card': true, 'n-progress': true } }
    });
    expect(wrapper.findAll('.pie-item').length).toBe(2);
  });
});

describe('MiniPie - 用户交互', () => {
  it('应该触发图例点击事件', async () => {
    const wrapper = mount(MiniPie, {
      props: { data: [{ name: '类目1', value: 50 }], title: '饼图' },
      global: { stubs: { 'n-card': true, 'n-progress': true } }
    });
    await wrapper.find('.legend-item').trigger('click');
    expect(wrapper.emitted('legend-click')).toBeTruthy();
  });
});
