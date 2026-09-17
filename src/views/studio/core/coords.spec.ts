/**
 * 坐标换算的单测
 *
 * 20260917-chenweihua
 * 这里守的是「投放落点准确」这条体验底线：偏移一个面板宽度、缩放后吸附不准，
 * 根因几乎都在坐标换算。逐条断言三个空间的互转，尤其是 zoomAt 的锚点不变性 ——
 * 那条性质一旦破了，滚轮缩放会表现为"画面向左上跑"。
 */

import { describe, expect, it } from 'vitest';
import type { ViewState } from '../types/schema';
import { clampToCanvas, clientToWorld, fitRect, worldToClient, worldToLocal, zoomAt } from './coords';

/** 画布视口：左边有 280 面板、上面有 48 顶栏，这是最容易漏减偏移的典型布局 */
const BOX = { left: 280, top: 48 };

describe('core/coords', () => {
  it('clientToWorld 在无平移无缩放时只减容器偏移', () => {
    const view: ViewState = { x: 0, y: 0, zoom: 1 };
    expect(clientToWorld({ x: 380, y: 148 }, BOX, view)).toEqual({ x: 100, y: 100 });
  });

  it('clientToWorld 扣掉平移量并除以缩放', () => {
    const view: ViewState = { x: 50, y: -20, zoom: 2 };
    // (480 - 280 - 50) / 2 = 75；(168 - 48 + 20) / 2 = 70
    expect(clientToWorld({ x: 480, y: 168 }, BOX, view)).toEqual({ x: 75, y: 70 });
  });

  it('worldToLocal 把世界坐标换算成容器局部像素', () => {
    const view: ViewState = { x: -40, y: 15, zoom: 2 };
    expect(worldToLocal({ x: 100, y: 50 }, view)).toEqual({ x: 160, y: 115 });
  });

  it('worldToClient 与 clientToWorld 互为逆运算', () => {
    const view: ViewState = { x: -120, y: 60, zoom: 1.75 };
    const world = { x: 321.5, y: 87.25 };
    const back = clientToWorld(worldToClient(world, BOX, view), BOX, view);
    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.y).toBeCloseTo(world.y, 6);
  });

  it('zoomAt 保持锚点下的世界坐标不变', () => {
    const view: ViewState = { x: 40, y: -10, zoom: 1 };
    const anchor = { x: 500, y: 300 };
    const before = clientToWorld({ x: anchor.x + BOX.left, y: anchor.y + BOX.top }, BOX, view);

    const next = zoomAt(view, anchor, 3.5);
    const after = clientToWorld({ x: anchor.x + BOX.left, y: anchor.y + BOX.top }, BOX, next);

    // 锚点处的世界坐标必须原封不动，否则画面会"离心"
    expect(after.x).toBeCloseTo(before.x, 4);
    expect(after.y).toBeCloseTo(before.y, 4);
    expect(next.zoom).toBe(3.5);
  });

  it('zoomAt 把缩放钳制在允许区间内', () => {
    const view: ViewState = { x: 0, y: 0, zoom: 1 };
    expect(zoomAt(view, { x: 0, y: 0 }, 999).zoom).toBe(64);
    expect(zoomAt(view, { x: 0, y: 0 }, 0.0001).zoom).toBe(0.02);
  });

  it('fitRect 让矩形居中并留出边距', () => {
    const view = fitRect({ left: 0, top: 0, width: 800, height: 600 }, { width: 1000, height: 800 }, 40);
    // 可用 920 × 720 → 取 min(1.15, 1.2) = 1.15
    expect(view.zoom).toBeCloseTo(1.15, 2);
    // 中心 (400,300) 应落到视口中心 (500,400)
    expect(400 * view.zoom + view.x).toBeCloseTo(500, 4);
    expect(300 * view.zoom + view.y).toBeCloseTo(400, 4);
  });

  it('fitRect 在零尺寸矩形上退化为居中而不产生 Infinity', () => {
    const view = fitRect({ left: 10, top: 10, width: 0, height: 0 }, { width: 600, height: 400 });
    expect(Number.isFinite(view.x)).toBe(true);
    expect(Number.isFinite(view.y)).toBe(true);
    expect(view.zoom).toBe(1);
  });

  it('clampToCanvas 把越界矩形拉回画布内', () => {
    expect(clampToCanvas({ left: -30, top: -10, width: 100, height: 50 }, { width: 800, height: 600 })).toEqual({
      left: 0,
      top: 0,
      width: 100,
      height: 50
    });
  });

  it('clampToCanvas 对超出画布的组件贴左上角', () => {
    expect(clampToCanvas({ left: 100, top: 100, width: 2000, height: 2000 }, { width: 800, height: 600 })).toEqual({
      left: 0,
      top: 0,
      width: 800,
      height: 600
    });
  });
});
