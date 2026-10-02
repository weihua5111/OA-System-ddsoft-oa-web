/**
 * 20261002-chenweihua
 * 辅助网格线的描边用例。
 *
 * 只钉一跳：网格线的颜色必须**原样**取自 palette.grid。自定义色与主题令牌的分支
 * 在 OverlayCanvas.resolvePalette() 里做（palette 是快照，那边另有 watch 重取），
 * 这里要保证的是「拿到什么色就画什么色」—— 绘制侧若再插一层默认值，
 * 面板里选的自定义色就会被悄悄吃掉。
 *
 * 不用 jsdom 的 canvas 实现：drawGrid 只碰几个 2D 上下文成员，给个记录用的假上下文
 * 足以断言，也不必承受 getContext 在测试环境返回 null 的麻烦。
 */

import { describe, expect, it, vi } from 'vitest';
import type { ContainerSize } from '../../core/coords';
import type { OverlayPalette, PaintTarget } from './overlayPainter';
import { drawGrid } from './overlayPainter';

const SIZE: ContainerSize = { width: 200, height: 100 };

/** 只需要 drawGrid 会碰的那几个成员，不必搭完整 2D 上下文 */
function makeCtx() {
  return {
    strokeStyle: '',
    lineWidth: 0,
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn()
  };
}

type Ctx = ReturnType<typeof makeCtx>;

function makeTarget(ctx: Ctx, grid: string = '#e8e8e8', view: Partial<{ x: number; y: number; zoom: number }> = {}) {
  const palette: OverlayPalette = {
    guide: '#f24822',
    pageGuide: '#0d99ff',
    gap: '#f24822',
    marquee: '#0d99ff',
    marqueeFill: 'rgba(13, 153, 255, 0.12)',
    grid
  };
  return { ctx, size: SIZE, view: { x: 0, y: 0, zoom: 1, ...view }, palette } as unknown as PaintTarget;
}

/** 第一条竖线的屏幕 x，用来判断网格是否随视图平移 */
function firstLineX(ctx: Ctx): number {
  return ctx.moveTo.mock.calls[0]?.[0] as number;
}

describe('engine/dom/overlayPainter drawGrid', () => {
  it('未开启时不描边', () => {
    const ctx = makeCtx();
    drawGrid(makeTarget(ctx), 8, false);
    expect(ctx.stroke).not.toHaveBeenCalled();
  });

  it('间距非法或屏幕间距小于 4px 时跳过（密到糊成灰不如不画）', () => {
    const tooDense = makeCtx();
    drawGrid(makeTarget(tooDense, '#e8e8e8', { zoom: 0.4 }), 8, true);
    expect(tooDense.stroke).not.toHaveBeenCalled();

    const badSize = makeCtx();
    drawGrid(makeTarget(badSize), 0, true);
    expect(badSize.stroke).not.toHaveBeenCalled();
  });

  it('线宽恒为 1 屏幕像素，颜色取自 palette.grid', () => {
    const ctx = makeCtx();
    drawGrid(makeTarget(ctx), 20, true);

    expect(ctx.strokeStyle).toBe('#e8e8e8');
    expect(ctx.lineWidth).toBe(1);
    expect(ctx.stroke).toHaveBeenCalledTimes(1);
  });

  it('自定义网格线色（含透明度）原样落笔', () => {
    const ctx = makeCtx();
    drawGrid(makeTarget(ctx, '#ff0000aa'), 20, true);

    expect(ctx.strokeStyle).toBe('#ff0000aa');
  });

  it('平移时网格跟着视图走：起点按取模对齐到最近格线，不粘在视口上', () => {
    const atOrigin = makeCtx();
    const shifted = makeCtx();
    drawGrid(makeTarget(atOrigin), 20, true);
    drawGrid(makeTarget(shifted, '#e8e8e8', { x: 7 }), 20, true);

    expect(firstLineX(atOrigin)).toBe(0.5);
    expect(firstLineX(shifted)).toBe(7.5);
  });
});
