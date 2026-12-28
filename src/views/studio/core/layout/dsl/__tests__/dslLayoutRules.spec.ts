/**
 * STUDIO-AI-04-WP1 单测：autoLayout / 约束 / 网格 / wrap 响应式重排与块级越界/重叠检测。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../../../types/schema';
import { compileDsl, relayoutAtWidth } from '../index';
import { validateLayoutGeometry } from '../validate';

function kidsOf(nodes: readonly ComponentSchema[], parentId: string): ComponentSchema[] {
  return nodes
    .filter(n => n.parentId === parentId)
    .sort((a, b) => (a.layoutOrder ?? 0) - (b.layoutOrder ?? 0) || a.zIndex - b.zIndex);
}

describe('autoLayout 对齐 / 填充', () => {
  it('row 两个 grow 子项等宽均分（含 gap）', () => {
    const layout = compileDsl({
      type: 'page',
      width: 800,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'row',
          gap: 10,
          children: [
            { type: 'text', grow: true, text: '左块' },
            { type: 'text', grow: true, text: '右块' }
          ]
        }
      ]
    });
    const row = layout.nodes[1];
    const [a, b] = kidsOf(layout.nodes, row.id);
    expect(a.width).toBeCloseTo(395, 6);
    expect(b.width).toBeCloseTo(395, 6);
    expect(a.left).toBe(0);
    expect(b.left).toBeCloseTo(405, 6);
    expect(a.width + 10 + b.width).toBeCloseTo(800, 6);
  });

  it('row primary=space-between 把两个固定宽子项贴到两端', () => {
    const layout = compileDsl({
      type: 'page',
      width: 600,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'row',
          primary: 'space-between',
          gap: 0,
          children: [
            { type: 'button', text: '左' },
            { type: 'button', text: '右' }
          ]
        }
      ]
    });
    const row = layout.nodes[1];
    const [a, b] = kidsOf(layout.nodes, row.id);
    expect(a.left).toBe(0);
    expect(a.width).toBe(120);
    expect(b.left).toBe(480);
    expect(b.left + b.width).toBe(600);
  });
});

describe('grid 栅格', () => {
  it('minColumnWidth 按容器内宽推导列数', () => {
    const layout = compileDsl({
      type: 'page',
      width: 800,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'grid',
          minColumnWidth: 200,
          gap: 12,
          children: [
            { type: 'text', text: 'A' },
            { type: 'text', text: 'B' },
            { type: 'text', text: 'C' }
          ]
        }
      ]
    });
    const grid = layout.nodes[1];
    const kids = kidsOf(layout.nodes, grid.id);
    // cols = floor((800 + 12) / (200 + 12)) = 3；colW = (800 - 24) / 3
    const colW = (800 - 12 * 2) / 3;
    expect(kids).toHaveLength(3);
    for (const kid of kids) {
      expect(kid.width).toBeCloseTo(colW, 6);
      expect(kid.top).toBe(0);
    }
    expect(kids[1].left).toBeCloseTo(colW + 12, 6);
    expect(kids[2].left).toBeCloseTo((colW + 12) * 2, 6);
  });

  it('grid 子项 span 跨列（span=2 占两列宽 + 一个 gap），剩余空间不足时后续子项换行', () => {
    const layout = compileDsl({
      type: 'page',
      width: 750,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'grid',
          columns: 3,
          gap: 10,
          children: [
            { type: 'text', span: 2, text: '跨两列' },
            { type: 'text', text: '第三列' },
            { type: 'text', text: '换行项' }
          ]
        }
      ]
    });
    const grid = layout.nodes[1];
    const kids = kidsOf(layout.nodes, grid.id);
    const colW = (750 - 10 * 2) / 3;
    // span=2：colW * 2 + gap
    expect(kids[0].width).toBeCloseTo(colW * 2 + 10, 6);
    expect(kids[0].left).toBe(0);
    expect(kids[0].top).toBe(0);
    expect(kids[1].width).toBeCloseTo(colW, 6);
    expect(kids[1].left).toBeCloseTo(colW * 2 + 10 + 10, 6);
    expect(kids[1].top).toBe(0);
    // 第三个放不下：换到第二行（24 + gapCross 10）
    expect(kids[2].width).toBeCloseTo(colW, 6);
    expect(kids[2].left).toBe(0);
    expect(kids[2].top).toBe(34);
    expect(grid.height).toBe(24 + 10 + 24);
  });
});

describe('容器宽度变化重排（响应式）', () => {
  it('wrap 栅格容器变窄折行、恢复变宽回到单行（复用 solver）', () => {
    const layout = compileDsl({
      type: 'page',
      width: 1300,
      height: 2000,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'grid',
          columns: 3,
          gap: 12,
          children: [
            { type: 'text', height: 40, text: 'A' },
            { type: 'text', height: 40, text: 'B' },
            { type: 'text', height: 40, text: 'C' }
          ]
        }
      ]
    });
    const nodes = layout.nodes;
    const rootId = layout.rootId;
    const gridId = nodes[1].id;
    const initialTops = kidsOf(nodes, gridId).map(k => k.top);
    expect(initialTops).toEqual([0, 0, 0]);
    expect(nodes[1].height).toBe(40);

    const narrowed = relayoutAtWidth(nodes, rootId, 700);
    expect(narrowed).toBe(true);
    expect(nodes[0].width).toBe(700);
    const narrowTops = kidsOf(nodes, gridId).map(k => k.top);
    // 列宽固定 ~425：700 内宽下每行只能放 1 个 → 三行
    expect(narrowTops).toEqual([0, 52, 104]);
    expect(nodes[1].height).toBe(40 * 3 + 12 * 2);

    const restored = relayoutAtWidth(nodes, rootId, 1300);
    expect(restored).toBe(true);
    const restoredTops = kidsOf(nodes, gridId).map(k => k.top);
    expect(restoredTops).toEqual([0, 0, 0]);
    expect(nodes[1].height).toBe(40);
  });

  it('fill 子项随根宽度变化重新分配（侧栏固定 + 主区 grow）', () => {
    const layout = compileDsl({
      type: 'page',
      width: 1440,
      height: 900,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'row',
          id: 'row-main',
          gap: 16,
          children: [
            { type: 'card', id: 'side', width: 240, title: '侧栏', children: [{ type: 'text', text: '导航' }] },
            { type: 'stack', id: 'main', grow: true, children: [{ type: 'text', text: '主内容' }] }
          ]
        }
      ]
    });
    const nodes = layout.nodes;
    const side = nodes.find(n => n.id === 'side') as ComponentSchema;
    const main = nodes.find(n => n.id === 'main') as ComponentSchema;
    // 1440 - 240 - 16 = 1184
    expect(main.width).toBe(1184);
    expect(side.width).toBe(240);

    relayoutAtWidth(nodes, layout.rootId, 1000);
    const sideAfter = nodes.find(n => n.id === 'side') as ComponentSchema;
    const mainAfter = nodes.find(n => n.id === 'main') as ComponentSchema;
    expect(sideAfter.width).toBe(240);
    expect(mainAfter.width).toBe(1000 - 240 - 16);
    expect(sideAfter.left + sideAfter.width + 16).toBeCloseTo(mainAfter.left, 6);
  });

  it('非 autoLayout 绝对定位容器：父 resize 时 constraints 生效（right/leftRight/center/topBottom）', () => {
    const layout = compileDsl({
      type: 'page',
      id: 'abs-root',
      layout: 'absolute',
      width: 800,
      height: 600,
      padding: 0,
      children: [
        {
          type: 'text',
          id: 'anchor-right',
          x: 700,
          y: 20,
          width: 80,
          height: 24,
          text: '右锚定',
          constraints: { horizontal: 'right', vertical: 'top' }
        },
        {
          type: 'text',
          id: 'stretch-xy',
          x: 20,
          y: 100,
          width: 200,
          height: 100,
          text: '双向拉伸',
          constraints: { horizontal: 'leftRight', vertical: 'topBottom' }
        },
        {
          type: 'text',
          id: 'center-x',
          x: 100,
          y: 300,
          width: 100,
          height: 24,
          text: '水平居中',
          constraints: { horizontal: 'center', vertical: 'top' }
        }
      ]
    });
    const nodes = layout.nodes;
    const root = nodes[0];
    expect(root.autoLayout).toBeUndefined();
    expect(validateLayoutGeometry(nodes).issues).toEqual([]);

    const changed = relayoutAtWidth(nodes, 'abs-root', 1000, { height: 700 });
    expect(changed).toBe(true);
    const get = (id: string): ComponentSchema => nodes.find(n => n.id === id) as ComponentSchema;
    expect(get('anchor-right')).toMatchObject({ left: 900, top: 20, width: 80 });
    // leftRight：width = 1000 - 20 - (800 - 20 - 200) = 400；topBottom：height = 700 - 100 - (600 - 100 - 100) = 200
    expect(get('stretch-xy')).toMatchObject({ left: 20, top: 100, width: 400, height: 200 });
    expect(get('center-x')).toMatchObject({ left: 200, top: 300 });
    // 绝对布局子项不参与 autoLayout 流，坐标由约束而非 solver 决定
    expect(validateLayoutGeometry(nodes).issues).toEqual([]);
  });
});

describe('块级几何校验 validateLayoutGeometry', () => {
  function buildValid(): ReturnType<typeof compileDsl> {
    return compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          id: 'stack-g',
          padding: 10,
          gap: 8,
          children: [
            { type: 'text', id: 'g-a', text: 'A' },
            { type: 'text', id: 'g-b', text: 'B' }
          ]
        }
      ]
    });
  }

  it('合法生成结果无越界、无重叠', () => {
    const layout = buildValid();
    const report = validateLayoutGeometry(layout.nodes);
    expect(report).toEqual({ ok: true, issues: [] });
  });

  it('越界：子节点超出父容器边界被检出（OUT_OF_BOUNDS）', () => {
    const layout = buildValid();
    const a = layout.nodes.find(n => n.id === 'g-a') as ComponentSchema;
    a.width = 5000;
    const report = validateLayoutGeometry(layout.nodes);
    expect(report.ok).toBe(false);
    const issue = report.issues.find(i => i.code === 'OUT_OF_BOUNDS' && i.nodeId === 'g-a');
    expect(issue).toBeTruthy();
    expect(issue?.parentId).toBe('stack-g');
  });

  it('重叠：autoLayout 父容器下流内兄弟矩形相交被检出（SIBLING_OVERLAP）', () => {
    const layout = buildValid();
    const a = layout.nodes.find(n => n.id === 'g-a') as ComponentSchema;
    const b = layout.nodes.find(n => n.id === 'g-b') as ComponentSchema;
    b.left = a.left;
    b.top = a.top;
    const report = validateLayoutGeometry(layout.nodes);
    expect(report.ok).toBe(false);
    const overlap = report.issues.find(i => i.code === 'SIBLING_OVERLAP' && i.parentId === 'stack-g');
    expect(overlap).toBeTruthy();
    expect(overlap?.nodeId).toBe('g-b');
    expect(overlap?.message).toContain('g-a');
  });

  it('隐藏节点跳过检测；absolute 节点与非 autoLayout 重叠不误报', () => {
    // 1) 隐藏节点重叠不报
    const hiddenLayout = buildValid();
    const a = hiddenLayout.nodes.find(n => n.id === 'g-a') as ComponentSchema;
    const b = hiddenLayout.nodes.find(n => n.id === 'g-b') as ComponentSchema;
    b.left = a.left;
    b.top = a.top;
    b.hidden = true;
    expect(validateLayoutGeometry(hiddenLayout.nodes).issues).toEqual([]);

    // 2) absolute 逃逸口节点与流内节点重叠不报
    const absoluteLayout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          padding: 0,
          gap: 0,
          children: [
            { type: 'text', text: '流内' },
            { type: 'text', position: 'absolute', x: 0, y: 0, width: 80, height: 24, text: '角标' }
          ]
        }
      ]
    });
    expect(validateLayoutGeometry(absoluteLayout.nodes).issues).toEqual([]);

    // 3) 非 autoLayout 绝对定位容器允许自由叠放，不检重叠
    const absoluteCanvas = compileDsl({
      type: 'page',
      layout: 'absolute',
      width: 400,
      height: 300,
      children: [
        { type: 'rect', x: 0, y: 0, width: 100, height: 100 },
        { type: 'ellipse', x: 20, y: 20, width: 60, height: 60 }
      ]
    });
    expect(validateLayoutGeometry(absoluteCanvas.nodes).issues).toEqual([]);
  });
});
