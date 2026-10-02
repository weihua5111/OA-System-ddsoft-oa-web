/**
 * 20261002-chenweihua
 * 覆盖层「网格线颜色」的决议与重取用例。
 *
 * 钉住两条最容易回归的不变式：
 *   1. 决议规则 —— 自定义色非空时压过主题令牌，空串（未设置）时用令牌；
 *   2. palette 是**快照** —— 自定义色变化后必须重取一次 palette 再重绘，
 *      只重绘不重取的话画布上会一直是最初那个颜色（拖取色器看着像没反应）。
 *
 * 不测真实绘制结果（那是 overlayPainter.spec 的活），这里只看喂给 painter 的 palette。
 */

import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OverlayPalette } from './overlayPainter';
import OverlayCanvas from './OverlayCanvas.vue';

/**
 * jsdom 没有 ResizeObserver；onMounted 里会 new 一个，不 stub 会直接抛。
 * 这两个方法在用例里无事可做（尺寸变化不参与断言），用不到 this。
 */
class ResizeObserverStub {
  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  observe() {
    // 尺寸变化不参与断言
  }

  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  disconnect() {
    // 卸载时才调用
  }
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

/** jsdom 未实现 canvas：给个只记录调用的假上下文，让 paint() 能走到 painter */
const fakeCtx = { setTransform: vi.fn(), clearRect: vi.fn() };

/** rAF 改成同步执行，省掉等待帧的时序安排 */
vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
  cb(0);
  return 1;
});
vi.stubGlobal('cancelAnimationFrame', () => {});

/** 主题令牌替身：--st-grid 给一个可辨识的值 */
function tokenFor(name: string): string {
  return name === '--st-grid' ? '#abcdef' : '';
}

function mountWith(gridColor?: string) {
  const painter = vi.fn();
  const wrapper = mount(OverlayCanvas, { props: { painter, theme: 'light', gridColor } });
  return { painter, wrapper };
}

/** 取最后一次交给 painter 的 palette */
function lastPalette(painter: ReturnType<typeof vi.fn>): OverlayPalette {
  return painter.mock.calls.at(-1)?.[2] as OverlayPalette;
}

describe('engine/dom/OverlayCanvas 网格线颜色', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx as unknown as CanvasRenderingContext2D);
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: tokenFor
    } as unknown as CSSStyleDeclaration);
  });

  it('未设置自定义色（空串）时用主题令牌', () => {
    const { painter } = mountWith('');
    expect(lastPalette(painter).grid).toBe('#abcdef');
  });

  it('省略 gridColor 时同样回落到主题令牌', () => {
    const { painter } = mountWith();
    expect(lastPalette(painter).grid).toBe('#abcdef');
  });

  it('自定义色非空时压过主题令牌', () => {
    const { painter } = mountWith('#ff0000');
    expect(lastPalette(painter).grid).toBe('#ff0000');
  });

  it('网格线颜色变化后重取 palette 并重绘（否则画布一直是最初那个色）', async () => {
    const { painter, wrapper } = mountWith('');
    const callsBefore = painter.mock.calls.length;
    expect(lastPalette(painter).grid).toBe('#abcdef');

    await wrapper.setProps({ gridColor: '#00ff00' });

    expect(painter.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(lastPalette(painter).grid).toBe('#00ff00');
  });

  it('清回空串后重新跟随主题令牌', async () => {
    const { painter, wrapper } = mountWith('#00ff00');
    await wrapper.setProps({ gridColor: '' });

    expect(lastPalette(painter).grid).toBe('#abcdef');
  });
});
