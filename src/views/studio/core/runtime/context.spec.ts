/**
 * 运行时上下文（provide/inject）单测。
 *
 * 20261013-chenweihua
 * 关键验证点：inject 拿不到时必须回落到中性默认而不是抛错 ——
 * 单测经常直接 shallowMount 组件、没有祖先 provider，若此时抛异常，
 * 74 个组件的测试全部要额外包一层 provider，那正是「难测」的起点。
 */

import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { STUDIO_RUNTIME_KEY, useStudioRuntime } from './context';
import type { StudioRuntimeContext } from './context';

/** 探针组件：把注入到的上下文挂到 data 上，便于断言 */
const Probe = defineComponent({
  setup() {
    return { rt: useStudioRuntime() };
  },
  render() {
    return h('div');
  }
});

describe('core/runtime/context', () => {
  it('有 provider 时拿到注入的值', () => {
    const ctx: StudioRuntimeContext = {
      mode: 'preview',
      interactive: true,
      pageId: 'p1',
      nodeId: 'n1',
      node: null
    };
    const wrapper = mount(Probe, {
      global: { provide: { [STUDIO_RUNTIME_KEY as symbol]: ctx } }
    });
    const rt = (wrapper.vm as unknown as { rt: StudioRuntimeContext }).rt;
    expect(rt.nodeId).toBe('n1');
    expect(rt.mode).toBe('preview');
    expect(rt.interactive).toBe(true);
    expect(rt.pageId).toBe('p1');
  });

  it('没有 provider → 回落中性默认，不抛错（单测可直接 shallowMount）', () => {
    const wrapper = mount(Probe);
    const rt = (wrapper.vm as unknown as { rt: StudioRuntimeContext }).rt;
    expect(rt.mode).toBe('editor');
    // 拿不到上下文时默认「不可交互」：比默认为可交互安全
    expect(rt.interactive).toBe(false);
    expect(rt.nodeId).toBeNull();
    expect(rt.pageId).toBe('');
  });
});
