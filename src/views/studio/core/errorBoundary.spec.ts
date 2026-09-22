/**
 * 错误边界文案与降级组件单测。20260922-chenweihua
 */
import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import StudioErrorBoundary from '../components/StudioErrorBoundary.vue';
import { formatBoundaryError } from './errorBoundary';

describe('formatBoundaryError', () => {
  it('Error / 字符串 / 空值', () => {
    expect(formatBoundaryError(new Error('boom'))).toBe('boom');
    expect(formatBoundaryError('x')).toBe('x');
    expect(formatBoundaryError(null)).toBe('未知错误');
    expect(formatBoundaryError(undefined)).toBe('未知错误');
  });

  it('过长截断', () => {
    const long = 'a'.repeat(300);
    const out = formatBoundaryError(long, 10);
    expect(out).toBe(`${'a'.repeat(10)}…`);
  });
});

describe('StudioErrorBoundary', () => {
  it('子组件抛错后显示降级，重试可恢复', async () => {
    let shouldThrow = true;
    const Boom = defineComponent({
      name: 'BoomChild',
      setup() {
        return () => {
          if (shouldThrow) throw new Error('canvas-crash');
          return h('span', { class: 'ok' }, 'alive');
        };
      }
    });

    const wrapper = mount(StudioErrorBoundary, {
      props: { title: '画布遇到问题' },
      slots: { default: () => h(Boom) }
    });

    await nextTick();
    expect(wrapper.text()).toContain('画布遇到问题');
    expect(wrapper.text()).toContain('canvas-crash');
    expect(wrapper.find('.ok').exists()).toBe(false);

    shouldThrow = false;
    await wrapper.get('button').trigger('click');
    await nextTick();
    expect(wrapper.find('.ok').exists()).toBe(true);
    expect(wrapper.text()).toContain('alive');
    wrapper.unmount();
  });

  it('默认不向上冒泡：外层壳仍在', async () => {
    const Boom = defineComponent({
      name: 'BoomOnce',
      setup() {
        return () => {
          throw new Error('inner');
        };
      }
    });
    const Root = defineComponent({
      components: { StudioErrorBoundary, Boom },
      template: `
        <div>
          <span class="shell">shell</span>
          <StudioErrorBoundary title="内">
            <Boom />
          </StudioErrorBoundary>
        </div>
      `
    });
    const wrapper = mount(Root);
    await nextTick();
    expect(wrapper.find('.shell').text()).toBe('shell');
    expect(wrapper.text()).toContain('内');
    expect(wrapper.text()).toContain('inner');
    wrapper.unmount();
  });
});
