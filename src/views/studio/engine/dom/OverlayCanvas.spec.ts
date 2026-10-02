/**
 * 20261002-chenweihua
 * 覆盖层「网格线颜色」的决议与重取用例。
 *
 * 钉住三条最容易回归的不变式：
 *   1. 决议规则 —— 自定义色非空时压过主题令牌，空串（未设置）时用令牌；
 *   2. palette 是**快照** —— 自定义色变化后必须重取一次 palette 再重绘，
 *      只重绘不重取的话画布上会一直是最初那个颜色（拖取色器看着像没反应）。
 *   3. 主题变化后同样要重取 palette —— 否则换主题后网格线停在上一套令牌色。
 *
 * 不测真实绘制结果（那是 overlayPainter.spec 的活），这里只看喂给 painter 的 palette。
 */

import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedTheme } from '../../route';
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

/**
 * 主题令牌替身值。故意与兜底常量（#e8e8e8）不同：断言命中它才证明确实读了令牌，
 * 而不是碰巧落到了写死的默认色上。深浅两个值用来验证「换主题会重取 palette」。
 */
const TOKEN_LIGHT = '#abcdef';
const TOKEN_DARK = '#123456';

/** 当前替身返回的令牌值；用例可改写它模拟切换主题 */
let gridToken = TOKEN_LIGHT;

/** 主题令牌替身：--st-grid 给当前替身值 */
function tokenFor(name: string): string {
  return name === '--st-grid' ? gridToken : '';
}

function mountWith(gridColor?: string, theme: ResolvedTheme = 'light') {
  const painter = vi.fn();
  const wrapper = mount(OverlayCanvas, { props: { painter, theme, gridColor } });
  return { painter, wrapper };
}

/** 取最后一次交给 painter 的 palette */
function lastPalette(painter: ReturnType<typeof vi.fn>): OverlayPalette {
  return painter.mock.calls.at(-1)?.[2] as OverlayPalette;
}

describe('engine/dom/OverlayCanvas 网格线颜色', () => {
  beforeEach(() => {
    gridToken = TOKEN_LIGHT;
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

  it('主题变化后重取 palette 并重绘（否则换主题后网格线停在上一套令牌色）', async () => {
    const { painter, wrapper } = mountWith('');
    expect(lastPalette(painter).grid).toBe(TOKEN_LIGHT);

    // 换主题时令牌值跟着变（浅 #e8e8e8 / 深 #3a3a3a）
    gridToken = TOKEN_DARK;
    await wrapper.setProps({ theme: 'dark' });
    // 实现里是 nextTick(() => resolvePalette())，等整条微任务链跑完再断言
    await flushPromises();

    expect(lastPalette(painter).grid).toBe(TOKEN_DARK);
  });
});
