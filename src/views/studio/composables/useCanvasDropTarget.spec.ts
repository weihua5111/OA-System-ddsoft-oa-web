/**
 * 20261216-chenweihua
 * useCanvasDropTarget：投放目标的「注册/注销」必须跟随 enabled() 的取值变化。
 *
 * 回归点（本次修的 bug）：曾经只 watch(canvas 元素)，而元素只在挂载时变一次，
 * enabled 是个每帧都可能翻转的只读判定（本页锁定↔解锁、协同占用↔抢占编辑权）。
 * 于是「从被锁定的页面进编辑器 → 之后解锁」这一路，画布永远接不住拖拽 ——
 * 症状是模板/素材**点击能插入、拖进画布毫无反应**（点击链路不读投放目标，拖拽链路全靠它）。
 *
 * 这里用 mock 替掉 pragmatic，只验证「当前有多少个投放目标活着」这件事，
 * 不依赖 DragEvent（jsdom 也造不出可信的原生拖拽）。
 */

import { defineComponent, h, nextTick, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** 被 mock 的 pragmatic 行为：注册即入集合，cleanup 即出集合 */
const spies = vi.hoisted(() => {
  const live = new Set<HTMLElement>();
  return {
    live,
    dropTarget: vi.fn((args: { element: HTMLElement }) => {
      live.add(args.element);
      return () => {
        live.delete(args.element);
      };
    }),
    draggable: vi.fn(() => () => {}),
    preview: vi.fn()
  };
});

vi.mock('@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter', () => ({
  draggable: spies.draggable,
  dropTargetForElements: spies.dropTarget,
  setCustomNativeDragPreview: spies.preview
}));

const { useCanvasDropTarget } = await import('./useDragFromPanel');

/** 只读态由外部 ref 驱动，模拟 editor 传的 `:readonly="pageReadonly"` */
function harness(locked: { value: boolean }) {
  const canvas = ref<HTMLElement | null>(null);
  const host = defineComponent({
    setup() {
      useCanvasDropTarget({
        canvas,
        getView: () => ({ x: 0, y: 0, zoom: 1 }),
        onDrop: () => {},
        enabled: () => !locked.value
      });
      return () =>
        h('div', {
          ref: el => {
            canvas.value = el as HTMLElement;
          }
        });
    }
  });
  return mount(host);
}

beforeEach(() => {
  spies.live.clear();
  spies.dropTarget.mockClear();
});

describe('useCanvasDropTarget 的注册时机', () => {
  it('可写页挂载后注册一次投放目标', async () => {
    harness({ value: false });
    await nextTick();
    expect(spies.live.size).toBe(1);
  });

  it('挂载时就是只读页 → 不注册（预览/锁定页不该接住投放）', async () => {
    harness({ value: true });
    await nextTick();
    expect(spies.live.size).toBe(0);
  });

  it('只读 → 可写 翻转后补注册（解锁即恢复拖拽，本 bug 的核心）', async () => {
    const locked = ref(true);
    harness(locked);
    await nextTick();
    expect(spies.live.size).toBe(0);

    locked.value = false;
    await nextTick();
    expect(spies.live.size).toBe(1);
  });

  it('可写 → 只读 翻转后注销，再翻回来只留一个投放目标', async () => {
    const locked = ref(false);
    harness(locked);
    await nextTick();
    expect(spies.live.size).toBe(1);

    // 反复翻转不能把同一个元素绑第二遍（重复绑 = 一次投放插两份）
    locked.value = true;
    await nextTick();
    expect(spies.live.size).toBe(0);

    locked.value = false;
    await nextTick();
    expect(spies.live.size).toBe(1);

    locked.value = true;
    await nextTick();
    expect(spies.live.size).toBe(0);
  });
});
