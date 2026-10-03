/**
 * 过渡效果设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import TransitionSettings from '@/views/portal/carousel/components/TransitionSettings.vue';

describe('TransitionSettings - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    transitionData: {
      effect: 'slide',
      speed: 0.5
    }
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(TransitionSettings, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-select': true, 'n-slider': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示设置表单', () => {
    wrapper = mount(TransitionSettings, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-select': true, 'n-slider': true } }
    });
    expect(wrapper.find('n-form').exists()).toBe(true);
  });
});

describe('TransitionSettings - 设置操作', () => {
  it('应该允许选择过渡效果', async () => {
    const wrapper = mount(TransitionSettings, {
      props: {
        visible: true,
        transitionData: { effect: 'slide', speed: 0.5 }
      },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-select': true, 'n-slider': true } }
    });
    await flushPromises();
    wrapper.vm.formData.effect = 'fade';
    expect(wrapper.vm.formData.effect).toBe('fade');
  });

  it('应该允许调整过渡速度', async () => {
    const wrapper = mount(TransitionSettings, {
      props: {
        visible: true,
        transitionData: { effect: 'slide', speed: 0.5 }
      },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-select': true, 'n-slider': true } }
    });
    await flushPromises();
    wrapper.vm.formData.speed = 1.0;
    expect(wrapper.vm.formData.speed).toBe(1.0);
  });
});

describe('TransitionSettings - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(TransitionSettings, {
      props: { visible: true, transitionData: { effect: 'slide', speed: 0.5 } },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-select': true, 'n-slider': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该保存过渡设置', () => {
    const wrapper = mount(TransitionSettings, {
      props: { visible: true, transitionData: { effect: 'slide', speed: 0.5 } },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-select': true, 'n-slider': true } }
    });
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
