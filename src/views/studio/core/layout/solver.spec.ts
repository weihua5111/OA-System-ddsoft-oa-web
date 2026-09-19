/**
 * 自动布局求解器单测（文档 07 §2.2 / M8）。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { defaultAutoLayout } from '../../types/layout';
import { type LayoutNodeInput, solveAllLayouts } from './solver';

function node(partial: Partial<LayoutNodeInput> & { id: string }): LayoutNodeInput {
  return {
    left: 0,
    top: 0,
    width: 40,
    height: 20,
    hidden: false,
    parentId: null,
    zIndex: 0,
    sizeH: 'fixed',
    sizeV: 'fixed',
    ...partial
  };
}

describe('solveAllLayouts 水平主轴', () => {
  it('按 zIndex 升序累加 gap，写回绝对坐标', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 10;
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 100, top: 50, width: 400, height: 100, autoLayout: layout, zIndex: 0 }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1 }),
      node({ id: 'b', parentId: 'p', width: 60, height: 20, zIndex: 2 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.a).toMatchObject({ left: 100, top: 50, width: 40, height: 20 });
    expect(byId.b).toMatchObject({ left: 150, top: 50, width: 60, height: 20 });
  });

  it('space-between 均分主轴空隙', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.primary = 'space-between';
    layout.gap = 0;
    // 子项初始 left 故意偏离目标，否则 left=0 无变化不出补丁
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 200, height: 40, autoLayout: layout }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1, left: 99 }),
      node({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2, left: 99 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    // 剩余 120，一个 gap → a@0, b@160
    expect(byId.a.left).toBe(0);
    expect(byId.b.left).toBe(160);
  });

  it('fill 子项均分剩余主轴空间', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 0;
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 300, height: 40, autoLayout: layout }),
      node({ id: 'fixed', parentId: 'p', width: 100, height: 20, zIndex: 1 }),
      node({ id: 'f1', parentId: 'p', width: 10, height: 20, zIndex: 2, sizeH: 'fill' }),
      node({ id: 'f2', parentId: 'p', width: 10, height: 20, zIndex: 3, sizeH: 'fill' })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.f1.width).toBe(100);
    expect(byId.f2.width).toBe(100);
    expect(byId.f1.left).toBe(100);
    expect(byId.f2.left).toBe(200);
  });

  it('父 hug + 子 fill：子不 fill，父收缩到内容', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 8;
    const nodes = [
      node({
        id: 'p',
        left: 0,
        top: 0,
        width: 999,
        height: 40,
        autoLayout: layout,
        sizeH: 'hug',
        sizeV: 'fixed'
      }),
      node({ id: 'a', parentId: 'p', width: 50, height: 20, zIndex: 1, sizeH: 'fill' }),
      node({ id: 'b', parentId: 'p', width: 30, height: 20, zIndex: 2 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.p.width).toBe(50 + 8 + 30);
    // a 宽未变则不出补丁；确认 fill 被抑制
    expect(byId.a).toBeUndefined();
  });
});

describe('solveAllLayouts 垂直与嵌套 hug', () => {
  it('垂直方向累加', () => {
    const layout = defaultAutoLayout('vertical');
    layout.gap = 4;
    const nodes = [
      node({ id: 'p', left: 10, top: 20, width: 80, height: 200, autoLayout: layout }),
      node({ id: 'a', parentId: 'p', width: 40, height: 10, zIndex: 1 }),
      node({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.a.top).toBe(20);
    expect(byId.b.top).toBe(34);
  });

  it('三层 hug 自底向上收缩', () => {
    const outer = defaultAutoLayout('horizontal');
    outer.gap = 0;
    const mid = defaultAutoLayout('horizontal');
    mid.gap = 0;
    const nodes = [
      node({ id: 'o', left: 0, top: 0, width: 500, height: 100, autoLayout: outer, sizeH: 'hug', sizeV: 'hug' }),
      node({
        id: 'm',
        parentId: 'o',
        left: 0,
        top: 0,
        width: 400,
        height: 80,
        autoLayout: mid,
        sizeH: 'hug',
        sizeV: 'hug',
        zIndex: 1
      }),
      node({ id: 'c', parentId: 'm', width: 70, height: 25, zIndex: 1 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.m.width).toBe(70);
    expect(byId.m.height).toBe(25);
    expect(byId.o.width).toBe(70);
    expect(byId.o.height).toBe(25);
  });

  it('hidden / absolute 不进流', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 0;
    layout.ignoreAbsolute = true;
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 200, height: 40, autoLayout: layout, sizeH: 'hug' }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1 }),
      node({ id: 'h', parentId: 'p', width: 40, height: 20, zIndex: 2, hidden: true }),
      node({ id: 'abs', parentId: 'p', width: 40, height: 20, zIndex: 3, absolute: true })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.p.width).toBe(40);
    expect(byId.h).toBeUndefined();
    expect(byId.abs).toBeUndefined();
  });
});

describe('solveAllLayouts wrap', () => {
  it('固定宽容器按 innerW 换行，gapCross 为行距', () => {
    const layout = defaultAutoLayout('wrap');
    layout.gap = 10;
    layout.gapCross = 6;
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 100, height: 200, autoLayout: layout, sizeV: 'hug' }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1, left: 9, top: 9 }),
      node({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2, left: 9, top: 9 }),
      node({ id: 'c', parentId: 'p', width: 40, height: 20, zIndex: 3, left: 9, top: 9 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.a).toMatchObject({ left: 0, top: 0 });
    expect(byId.b).toMatchObject({ left: 50, top: 0 });
    expect(byId.c).toMatchObject({ left: 0, top: 26 });
    expect(byId.p.height).toBe(20 + 6 + 20);
  });

  it('wrapAlign=end 把行块压到交叉轴末端', () => {
    const layout = defaultAutoLayout('wrap');
    layout.gap = 0;
    layout.gapCross = 0;
    layout.wrapAlign = 'end';
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 40, height: 100, autoLayout: layout }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1, top: 0 }),
      node({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2, top: 0 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    // 两行共高 40，容器 100 → freeCross=60 → end 起点 60
    expect(byId.a.top).toBe(60);
    expect(byId.b.top).toBe(80);
  });

  it('内容超出容器时 center/end 不把子项推到 padding 外', () => {
    const layout = defaultAutoLayout('wrap');
    layout.gap = 0;
    layout.gapCross = 0;
    layout.primary = 'center';
    layout.wrapAlign = 'center';
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 40, height: 10, autoLayout: layout }),
      node({ id: 'a', parentId: 'p', width: 80, height: 20, zIndex: 1, left: -20, top: -20 })
    ];
    const patches = solveAllLayouts(nodes);
    const byId = Object.fromEntries(patches.map(p => [p.id, p]));
    expect(byId.a.left).toBe(0);
    expect(byId.a.top).toBe(0);
  });
});

describe('space-around / space-evenly / baseline / text hug', () => {
  function afterSolve(nodes: LayoutNodeInput[]) {
    const patches = solveAllLayouts(nodes);
    const byId: Record<string, { left: number; top: number; width: number; height: number }> = {};
    for (const n of nodes) {
      byId[n.id] = { left: n.left, top: n.top, width: n.width, height: n.height };
    }
    for (const p of patches) byId[p.id] = p;
    return byId;
  }

  it('space-evenly：两端与项间等分', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.primary = 'space-evenly';
    layout.gap = 0;
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 300, height: 40, autoLayout: layout }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1, left: 9 }),
      node({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2, left: 9 })
    ];
    // free=220, n+1=3 → gap=220/3；a@73.33, b@186.66
    const byId = afterSolve(nodes);
    const g = 220 / 3;
    expect(byId.a.left).toBeCloseTo(g, 5);
    expect(byId.b.left).toBeCloseTo(g + 40 + g, 5);
  });

  it('space-around：两端半份', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.primary = 'space-around';
    layout.gap = 0;
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 200, height: 40, autoLayout: layout }),
      node({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1, left: 1 }),
      node({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2, left: 1 })
    ];
    // free=120, edge=30, between=60
    const byId = afterSolve(nodes);
    expect(byId.a.left).toBe(30);
    expect(byId.b.left).toBe(130);
  });

  it('baseline：按文本基线对齐非文本底边', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.cross = 'baseline';
    layout.gap = 0;
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({ id: 'p', left: 0, top: 0, width: 400, height: 100, autoLayout: layout }),
      node({
        id: 't',
        parentId: 'p',
        width: 50,
        height: 40,
        zIndex: 1,
        isText: true,
        textIntrinsic: { width: 50, height: 40, baseline: 30 },
        top: 0
      }),
      node({ id: 'box', parentId: 'p', width: 40, height: 20, zIndex: 2, top: 0 })
    ];
    // maxBaseline=30；text top=0；box baseline=height=20 → top=10
    const byId = afterSolve(nodes);
    expect(byId.t.top).toBe(0);
    expect(byId.box.top).toBe(10);
  });

  it('baseline + 父 hug：交叉轴按 ascent+descent 占位，不溢出', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.cross = 'baseline';
    layout.gap = 0;
    layout.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    const nodes = [
      node({
        id: 'p',
        left: 0,
        top: 0,
        width: 400,
        height: 10,
        autoLayout: layout,
        sizeV: 'hug'
      }),
      node({
        id: 't',
        parentId: 'p',
        width: 50,
        height: 40,
        zIndex: 1,
        isText: true,
        // baseline 偏上 → below=30；非文本底边基线=20
        textIntrinsic: { width: 50, height: 40, baseline: 10 },
        top: 0
      }),
      node({ id: 'box', parentId: 'p', width: 40, height: 20, zIndex: 2, top: 0 })
    ];
    // maxBaseline=20, maxBelow=30 → hug 高 50
    const byId = afterSolve(nodes);
    expect(byId.p.height).toBe(50);
    expect(byId.t.top).toBe(10);
    expect(byId.box.top).toBe(0);
    expect(byId.t.top + 40).toBe(50);
  });

  it('文本 hug：用 textIntrinsic 收缩', () => {
    const nodes = [
      node({
        id: 't',
        left: 0,
        top: 0,
        width: 200,
        height: 100,
        isText: true,
        sizeH: 'hug',
        sizeV: 'hug',
        textIntrinsic: { width: 72, height: 24, baseline: 18 }
      })
    ];
    const byId = afterSolve(nodes);
    expect(byId.t.width).toBe(72);
    expect(byId.t.height).toBe(24);
  });
});
