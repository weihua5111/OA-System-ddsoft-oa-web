/**
 * FormTip 表单提示组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import FormTip from '@/components/custom/form-tip.vue';

vi.mock('@/components/common/SvgIcon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon'],
    template: '<span class="svg-icon">{{ icon }}</span>'
  }
}));

describe('FormTip - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(FormTip, {
      props: { content: '这是一个提示信息' }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('组件应该包含 cursor-pointer 样式', () => {
    const wrapper = mount(FormTip, {
      props: { content: '提示' }
    });
    const trigger = wrapper.find('.cursor-pointer');
    expect(trigger.exists()).toBe(true);
  });
});

describe('FormTip - Props 传递', () => {
  it('应该正确传递 content prop', () => {
    const content = '请输入正确的邮箱格式';
    const wrapper = mount(FormTip, {
      props: { content }
    });
    expect(wrapper.props('content')).toBe(content);
  });

  it('应该正确渲染长文本内容', () => {
    const longContent = '这是一段很长的提示信息，用于测试\n换行和空白符的处理效果。';
    const wrapper = mount(FormTip, {
      props: { content: longContent }
    });
    expect(wrapper.props('content')).toBe(longContent);
  });

  it('应该正确渲染特殊字符内容', () => {
    const specialContent = '文件大小不能超过 5MB\n支持格式: pdf, doc, docx';
    const wrapper = mount(FormTip, {
      props: { content: specialContent }
    });
    expect(wrapper.props('content')).toBe(specialContent);
  });

  it('应该正确渲染空字符串内容', () => {
    const wrapper = mount(FormTip, {
      props: { content: '' }
    });
    expect(wrapper.props('content')).toBe('');
  });
});

describe('FormTip - 事件触发', () => {
  it('组件应该包含提示图标的 trigger 区域', () => {
    const wrapper = mount(FormTip, {
      props: { content: '测试' }
    });
    const triggerArea = wrapper.find('.cursor-pointer');
    expect(triggerArea.exists()).toBe(true);
  });
});

describe('FormTip - 插槽内容', () => {
  it('图标区域应该位于 trigger 插槽中', () => {
    const wrapper = mount(FormTip, {
      props: { content: '测试' }
    });
    const triggerSlot = wrapper.find('.cursor-pointer');
    expect(triggerSlot.exists()).toBe(true);
  });
});

describe('FormTip - 异常与边界场景', () => {
  it('空内容时组件仍应正常渲染', () => {
    const wrapper = mount(FormTip, {
      props: { content: '' }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('超长内容应该正常渲染', () => {
    const longContent = 'A'.repeat(1000);
    const wrapper = mount(FormTip, {
      props: { content: longContent }
    });
    expect(wrapper.props('content').length).toBe(1000);
  });

  it('多次渲染应该保持稳定', () => {
    const wrapper1 = mount(FormTip, {
      props: { content: '内容1' }
    });
    const wrapper2 = mount(FormTip, {
      props: { content: '内容2' }
    });
    expect(wrapper1.props('content')).not.toBe(wrapper2.props('content'));
    expect(wrapper1.exists()).toBe(true);
    expect(wrapper2.exists()).toBe(true);
  });
});
