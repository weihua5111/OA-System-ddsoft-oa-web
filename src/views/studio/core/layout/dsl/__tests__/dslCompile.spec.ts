/**
 * STUDIO-AI-04-WP1 单测：布局 DSL → ComponentSchema 编译器（容器/叶子/autoLayout 坐标/归一化/v2 校验）。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../../../types/schema';
import { readDocument, validateUiDocument, writeDocumentV2 } from '../../../document';
import {
  CHART_TYPES,
  DSL_ALLOWED_COMPONENTS,
  DSL_ALLOWED_COMPONENT_SET,
  DslCompileError,
  LEAF_SPECS,
  compileDsl,
  toUiDocument
} from '../index';
import type { DslNode } from '../types';
import { detectAutoLayoutMix, normalizeAutoLayout } from '../validate';

function childList(nodes: readonly ComponentSchema[], parentId: string): ComponentSchema[] {
  return nodes
    .filter(n => n.parentId === parentId)
    .sort((a, b) => (a.layoutOrder ?? 0) - (b.layoutOrder ?? 0) || a.zIndex - b.zIndex);
}

describe('DSL 容器编译 → autoLayout 友好结构', () => {
  it('page（page shell）→ frame + vertical autoLayout + 交叉轴 stretch + clip', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 24,
      gap: 16,
      children: [{ type: 'text', text: '标题' }]
    });
    const root = layout.nodes[0];
    expect(layout.nodes).toHaveLength(2);
    expect(layout.rootId).toBe(root.id);
    expect(root.type).toBe('frame');
    expect(root.parentId).toBeNull();
    expect(root.width).toBe(1440);
    expect(root.height).toBe(900);
    expect(root.props).toEqual({ clip: true });
    expect(root.autoLayout).toMatchObject({
      mode: 'vertical',
      gap: 16,
      pad: { top: 24, right: 24, bottom: 24, left: 24 },
      primary: 'start',
      cross: 'stretch',
      ignoreAbsolute: true
    });
    expect(root.sizeH).toBe('fixed');
    expect(root.sizeV).toBe('fixed');
    const child = childList(layout.nodes, root.id)[0];
    expect(child.type).toBe('text');
    expect(child.props.text).toBe('标题');
    expect(child.left).toBe(root.left + 24);
    expect(child.top).toBe(root.top + 24);
    expect(child.width).toBe(1440 - 48);
    expect(child.height).toBe(24);
    expect(layout.violations).toEqual([]);
  });

  it('stack → vertical autoLayout，gap/pad 生效、高度 hug 内容、子项由 solver 垂直累加', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      cross: 'start',
      children: [
        {
          type: 'stack',
          padding: 12,
          gap: 10,
          width: 400,
          children: [
            { type: 'text', text: '第一行' },
            { type: 'text', text: '第二行' }
          ]
        }
      ]
    });
    const stack = childList(layout.nodes, layout.rootId)[0];
    expect(stack.autoLayout).toMatchObject({ mode: 'vertical', gap: 10, cross: 'stretch' });
    expect(stack.sizeV).toBe('hug');
    expect(stack.width).toBe(400);
    // 高度 = pad 24 + 24 + gap 10 + 24 = 82
    expect(stack.height).toBe(82);
    const kids = childList(layout.nodes, stack.id);
    expect(kids).toHaveLength(2);
    expect(kids[0]).toMatchObject({ left: stack.left + 12, top: stack.top + 12, width: 400 - 24, height: 24 });
    expect(kids[1]).toMatchObject({ left: stack.left + 12, top: stack.top + 12 + 24 + 10, width: 400 - 24 });
  });

  it('row → horizontal autoLayout，grow 子项 fill 均分剩余主轴空间', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'row',
          padding: 5,
          gap: 10,
          children: [
            { type: 'text', width: 80, text: '左' },
            { type: 'text', grow: true, text: '中' },
            { type: 'text', width: 60, text: '右' }
          ]
        }
      ]
    });
    const row = childList(layout.nodes, layout.rootId)[0];
    expect(row.autoLayout).toMatchObject({ mode: 'horizontal', gap: 10, cross: 'center' });
    expect(row.width).toBe(1440);
    expect(row.height).toBe(24 + 10);
    const kids = childList(layout.nodes, row.id);
    // inner = 1440 - 10 = 1430；固定 80 + 60；gap 20；fill = 1430 - 140 - 20 = 1270
    expect(kids[0]).toMatchObject({ left: 5, width: 80 });
    expect(kids[1]).toMatchObject({ left: 5 + 80 + 10, width: 1270, sizeH: 'fill' });
    expect(kids[2]).toMatchObject({ left: 5 + 80 + 10 + 1270 + 10, width: 60 });
    expect(kids[2].left + kids[2].width).toBe(1440 - 5);
  });

  it('grid → wrap autoLayout，按 columns 固定子项列宽并按行打包换行', () => {
    const texts: DslNode[] = Array.from({ length: 6 }, (_, i) => ({
      type: 'text' as const,
      text: `格 ${i + 1}`,
      height: 20
    }));
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [{ type: 'grid', columns: 3, gap: 12, children: texts }]
    });
    const grid = childList(layout.nodes, layout.rootId)[0];
    expect(grid.autoLayout).toMatchObject({ mode: 'wrap', gap: 12, gapCross: 12 });
    const kids = childList(layout.nodes, grid.id);
    const colW = (1440 - 12 * 2) / 3;
    expect(kids).toHaveLength(6);
    for (const kid of kids) {
      expect(kid.width).toBeCloseTo(colW, 6);
      expect(kid.sizeH).toBe('fixed');
    }
    expect(kids.slice(0, 3).map(k => k.top)).toEqual([0, 0, 0]);
    expect(kids.slice(3).map(k => k.top)).toEqual([32, 32, 32]);
    expect(kids[1].left).toBeCloseTo(colW + 12, 6);
    expect(kids[2].left).toBeCloseTo((colW + 12) * 2, 6);
    expect(kids[3].left).toBe(0);
    expect(grid.height).toBe(20 + 12 + 20);
  });

  it('split → horizontal autoLayout，起始侧按 ratio 固定、另一侧 fill 占满', () => {
    const layout = compileDsl({
      type: 'page',
      width: 1000,
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'split',
          ratio: 0.3,
          gap: 10,
          children: [
            { type: 'card', title: '左栏', children: [{ type: 'text', text: '左侧' }] },
            { type: 'stack', children: [{ type: 'text', text: '右侧' }] }
          ]
        }
      ]
    });
    const split = childList(layout.nodes, layout.rootId)[0];
    expect(split.autoLayout).toMatchObject({ mode: 'horizontal', gap: 10 });
    const kids = childList(layout.nodes, split.id);
    expect(kids).toHaveLength(2);
    const startW = (1000 - 10) * 0.3;
    const endW = 1000 - 10 - startW;
    expect(kids[0].width).toBeCloseTo(startW, 6);
    expect(kids[0].sizeH).toBe('fixed');
    expect(kids[1].width).toBeCloseTo(endW, 6);
    expect(kids[1].sizeH).toBe('fill');
    expect(kids[0].left).toBe(0);
    expect(kids[1].left).toBeCloseTo(startW + 10, 6);
    expect(kids[0].left + kids[0].width + 10 + kids[1].width).toBeCloseTo(1000, 6);
  });

  it('split 非 2 子节点 / 非法 ratio 抛 DslCompileError', () => {
    expect(() =>
      compileDsl({
        type: 'page',
        children: [{ type: 'split', children: [{ type: 'text', text: '仅一个' }] }]
      })
    ).toThrowError(DslCompileError);
    try {
      compileDsl({
        type: 'page',
        children: [
          {
            type: 'split',
            ratio: 1.5,
            children: [
              { type: 'text', text: 'a' },
              { type: 'text', text: 'b' }
            ]
          }
        ]
      });
      expect.unreachable('应当抛出 DSL_INVALID_RATIO');
    } catch (error) {
      expect(error).toBeInstanceOf(DslCompileError);
      expect((error as DslCompileError).code).toBe('DSL_INVALID_RATIO');
    }
    try {
      compileDsl({
        type: 'page',
        children: [{ type: 'split', children: [{ type: 'text', text: '仅一个' }] }]
      });
      expect.unreachable('应当抛出 DSL_SPLIT_CHILDREN');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_SPLIT_CHILDREN');
    }
  });

  it('card → card 类型 + title/desc/extra + 白底描边圆角 + vertical autoLayout', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'card',
          title: '卡片标题',
          desc: '卡片描述',
          extra: '更多',
          children: [{ type: 'text', text: '内容' }]
        }
      ]
    });
    const card = childList(layout.nodes, layout.rootId)[0];
    expect(card.type).toBe('card');
    expect(card.props).toEqual({ title: '卡片标题', desc: '卡片描述', extra: '更多' });
    expect(card.autoLayout).toMatchObject({ mode: 'vertical', gap: 12, cross: 'stretch' });
    expect(card.radius).toBe(12);
    expect(card.style.fill).toEqual({ type: 'solid', color: '#ffffff', opacity: 1 });
    expect(card.style.stroke).toMatchObject({ color: '#e5e7eb', width: 1 });
    expect(card.height).toBe(16 * 2 + 24);
    const child = childList(layout.nodes, card.id)[0];
    expect(child.left).toBe(card.left + 16);
    expect(child.top).toBe(card.top + 16);
    expect(child.width).toBe(card.width - 32);
  });

  it('tabs → tabs 类型 + items/active/variant/optionSource + 内容区 vertical autoLayout', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'tabs',
          items: [{ text: '资料编辑' }, { text: '安全设置' }],
          active: 1,
          variant: 'card',
          children: [{ type: 'text', text: '页签内容' }]
        }
      ]
    });
    const tabs = childList(layout.nodes, layout.rootId)[0];
    expect(tabs.type).toBe('tabs');
    expect(tabs.props).toEqual({
      items: [{ text: '资料编辑' }, { text: '安全设置' }],
      active: 1,
      variant: 'card',
      optionSource: 'custom'
    });
    expect(tabs.autoLayout).toMatchObject({ mode: 'vertical', gap: 12, cross: 'stretch' });
    expect(tabs.autoLayout?.pad).toEqual({ top: 12, right: 12, bottom: 12, left: 12 });
    const child = childList(layout.nodes, tabs.id)[0];
    expect(child.left).toBe(tabs.left + 12);
    expect(child.top).toBe(tabs.top + 12);
  });

  it('叶子节点映射既有 ComponentType + props 透传（text/button/image/table/chart/input/select）', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        { type: 'text', text: '文本内容' },
        { type: 'button', text: '提交', props: { tone: 'primary', size: 'md' } },
        { type: 'image', src: 'https://example.com/a.png', props: { alt: '示例图', fit: 'cover' } },
        {
          type: 'table',
          cells: [
            ['列1', '列2'],
            ['a', 'b']
          ],
          props: { header: true, colWidths: [0.5, 0.5] }
        },
        { type: 'chart', props: { chartType: 'bar', title: '柱状图' } },
        { type: 'input', props: { label: '姓名', placeholder: '请输入姓名' } },
        { type: 'select', props: { label: '部门', placeholder: '请选择部门' } }
      ]
    });
    const kids = childList(layout.nodes, layout.rootId);
    expect(kids.map(k => k.type)).toEqual(['text', 'button', 'image', 'table', 'chart', 'input', 'select']);
    expect(kids[0].props).toEqual({ text: '文本内容' });
    expect(kids[1].props).toMatchObject({ text: '提交', tone: 'primary', size: 'md' });
    expect(kids[2].props).toMatchObject({ src: 'https://example.com/a.png', alt: '示例图', fit: 'cover' });
    expect(kids[3].cells).toEqual([
      ['列1', '列2'],
      ['a', 'b']
    ]);
    expect(kids[3].props).toMatchObject({ header: true, colWidths: [0.5, 0.5] });
    expect(kids[4].props).toMatchObject({ chartType: 'bar', title: '柱状图' });
    expect(kids[5].props).toMatchObject({ label: '姓名', placeholder: '请输入姓名' });
    expect(kids[6].props).toMatchObject({ label: '部门', placeholder: '请选择部门' });
  });

  it('widget 通用叶子：仅允许 Catalog 可生成类型；未注册/不可生成类型被拒绝', () => {
    const ok = compileDsl({
      type: 'page',
      children: [
        {
          type: 'widget',
          component: 'biz-calendar',
          props: { config: { type: 'calendar' }, type: 'calendar' }
        }
      ]
    });
    const widget = childList(ok.nodes, ok.rootId)[0];
    expect(widget.type).toBe('biz-calendar');
    expect(widget.props).toEqual({ config: { type: 'calendar' }, type: 'calendar' });

    for (const bad of ['not-a-component', 'shapeRect', 'vector', 'group', 'sticky']) {
      expect(() => compileDsl({ type: 'page', children: [{ type: 'widget', component: bad as never }] })).toThrowError(
        DslCompileError
      );
      try {
        compileDsl({ type: 'page', children: [{ type: 'widget', component: bad as never }] });
      } catch (error) {
        expect((error as DslCompileError).code).toBe('DSL_UNKNOWN_COMPONENT');
      }
    }
    try {
      compileDsl({ type: 'page', children: [{ type: 'widget' }] });
      expect.unreachable('widget 缺 component 应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_WIDGET_COMPONENT_REQUIRED');
    }
  });

  it('非法 DSL 节点 / 重复 id / 非法数字 / 非法 chartType 均抛 DslCompileError', () => {
    expect(() => compileDsl({ type: 'nope' } as unknown as DslNode)).toThrowError(DslCompileError);
    try {
      compileDsl({ type: 'page', children: [{ type: 'unknown-leaf' } as unknown as DslNode] });
      expect.unreachable('未知节点类型应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_UNKNOWN_TYPE');
    }
    try {
      compileDsl({
        type: 'page',
        children: [
          { type: 'text', id: 'dup', text: 'a' },
          { type: 'text', id: 'dup', text: 'b' }
        ]
      });
      expect.unreachable('重复 id 应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_DUPLICATE_ID');
    }
    try {
      compileDsl({ type: 'page', children: [{ type: 'text', width: Number.NaN, text: 'a' }] });
      expect.unreachable('NaN 宽度应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_INVALID_NUMBER');
    }
    try {
      compileDsl({ type: 'page', children: [{ type: 'chart', props: { chartType: 'donut' } }] });
      expect.unreachable('非法 chartType 应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_INVALID_CHART_TYPE');
    }
    try {
      compileDsl({ type: 'page', children: [{ type: 'grid', columns: 0, children: [] }] });
      expect.unreachable('非法 columns 应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_INVALID_GRID');
    }
    try {
      compileDsl({
        type: 'page',
        children: [
          {
            type: 'grid',
            columns: 2,
            children: [{ type: 'text', span: 0, text: 'x' }]
          }
        ]
      });
      expect.unreachable('非法 span 应抛错');
    } catch (error) {
      expect((error as DslCompileError).code).toBe('DSL_INVALID_SPAN');
    }
  });

  it('叶子规格与可生成类型白名单自洽（12 类图表 / 121 种可生成组件）', () => {
    expect(CHART_TYPES).toHaveLength(12);
    expect(DSL_ALLOWED_COMPONENTS).toHaveLength(121);
    expect(new Set(DSL_ALLOWED_COMPONENTS).size).toBe(121);
    for (const spec of Object.values(LEAF_SPECS)) {
      expect(DSL_ALLOWED_COMPONENT_SET.has(spec.component)).toBe(true);
    }
  });
});

describe('autoLayout 父容器下子节点不写绝对 left/top', () => {
  it('流内子节点缺省 left/top 仅为占位（等于父原点），求解后由 solver 定位', () => {
    const dsl: DslNode = {
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          id: 'stack-1',
          padding: 10,
          gap: 8,
          width: 300,
          children: [
            { type: 'text', id: 't-a', text: 'A' },
            { type: 'text', id: 't-b', text: 'B' }
          ]
        }
      ]
    };
    const unsolved = compileDsl(dsl, { solve: false });
    const stack = unsolved.nodes.find(n => n.id === 'stack-1') as ComponentSchema;
    const taBefore = unsolved.nodes.find(n => n.id === 't-a') as ComponentSchema;
    const tbBefore = unsolved.nodes.find(n => n.id === 't-b') as ComponentSchema;
    // 未求解：流内子节点 left/top 与父起点相同（没有写入绝对坐标）
    expect(taBefore.left).toBe(stack.left);
    expect(taBefore.top).toBe(stack.top);
    expect(tbBefore.left).toBe(stack.left);
    expect(tbBefore.top).toBe(stack.top);

    const solved = compileDsl(dsl);
    const stackAfter = solved.nodes.find(n => n.id === 'stack-1') as ComponentSchema;
    const ta = solved.nodes.find(n => n.id === 't-a') as ComponentSchema;
    const tb = solved.nodes.find(n => n.id === 't-b') as ComponentSchema;
    expect(ta.left).toBe(stackAfter.left + 10);
    expect(ta.top).toBe(stackAfter.top + 10);
    expect(tb.left).toBe(stackAfter.left + 10);
    expect(tb.top).toBe(stackAfter.top + 10 + 24 + 8);
    expect(detectAutoLayoutMix(solved.nodes)).toEqual([]);
  });

  it('负向：autoLayout 子节点写 x/y 被剥离并记录 AUTO_LAYOUT_CHILD_XY_STRIPPED，坐标仍由 solver 计算', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          id: 'stack-main',
          padding: 12,
          gap: 8,
          children: [{ type: 'text', id: 'child-xy', x: 777, y: 888, text: '带绝对坐标的子节点' }]
        }
      ]
    });
    expect(layout.violations).toHaveLength(1);
    const violation = layout.violations[0];
    expect(violation.code).toBe('AUTO_LAYOUT_CHILD_XY_STRIPPED');
    expect(violation.nodeId).toBe('child-xy');
    expect(violation.parentId).toBe('stack-main');
    expect(violation.before).toEqual({ x: 777, y: 888 });
    expect(violation.repair).toBeTruthy();

    const stack = layout.nodes.find(n => n.id === 'stack-main') as ComponentSchema;
    const child = layout.nodes.find(n => n.id === 'child-xy') as ComponentSchema;
    // 绝对坐标被剥离：最终位置来自 solver，而不是 DSL 输入的 777/888
    expect(child.left).toBe(stack.left + 12);
    expect(child.top).toBe(stack.top + 12);
    expect(child.left).not.toBe(777);
    expect(child.top).not.toBe(888);
    expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
  });

  it('逃逸口：position=absolute 子节点保留相对坐标（脱离布局流，不计违规）', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          id: 'stack-host',
          padding: 10,
          gap: 8,
          children: [
            { type: 'text', id: 'flow-text', text: '流内' },
            { type: 'text', id: 'abs-badge', position: 'absolute', x: 20, y: 30, text: '浮层角标' }
          ]
        }
      ]
    });
    expect(layout.violations).toEqual([]);
    const host = layout.nodes.find(n => n.id === 'stack-host') as ComponentSchema;
    const flow = layout.nodes.find(n => n.id === 'flow-text') as ComponentSchema;
    const abs = layout.nodes.find(n => n.id === 'abs-badge') as ComponentSchema;
    expect(flow.left).toBe(host.left + 10);
    expect(flow.top).toBe(host.top + 10);
    expect(abs.absolute).toBe(true);
    expect(abs.left).toBe(host.left + 20);
    expect(abs.top).toBe(host.top + 30);
    expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
  });

  it('非 autoLayout 绝对定位场景（layout=absolute）保留坐标与 constraints', () => {
    const layout = compileDsl({
      type: 'page',
      id: 'abs-page',
      layout: 'absolute',
      width: 800,
      height: 600,
      padding: 0,
      children: [
        { type: 'text', id: 'abs-a', x: 50, y: 60, width: 100, height: 24, text: 'A' },
        {
          type: 'button',
          id: 'abs-b',
          x: 200,
          y: 60,
          constraints: { horizontal: 'right', vertical: 'top' }
        }
      ]
    });
    const page = layout.nodes.find(n => n.id === 'abs-page') as ComponentSchema;
    const a = layout.nodes.find(n => n.id === 'abs-a') as ComponentSchema;
    const b = layout.nodes.find(n => n.id === 'abs-b') as ComponentSchema;
    expect(page.autoLayout).toBeUndefined();
    expect(a).toMatchObject({ left: 50, top: 60, width: 100, height: 24 });
    expect(b).toMatchObject({ left: 200, top: 60 });
    expect(b.constraints).toEqual({ horizontal: 'right', vertical: 'top' });
    expect(layout.violations).toEqual([]);
    expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
    const normalized = normalizeAutoLayout(layout.nodes);
    expect(normalized.violations).toEqual([]);
    expect(normalized.changed).toBe(false);
    expect(normalized.nodes.find(n => n.id === 'abs-a')).toMatchObject({ left: 50, top: 60 });
  });
});

describe('normalizeAutoLayout 归一化 / 拦截（防定位叠加）', () => {
  function buildSample(): ReturnType<typeof compileDsl> {
    return compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          id: 'stack-n',
          padding: 10,
          gap: 8,
          children: [
            { type: 'text', id: 'n-a', text: 'A' },
            { type: 'text', id: 'n-b', text: 'B' }
          ]
        }
      ]
    });
  }

  it('检测并剥离 autoLayout 子节点上混用的绝对 left/top，报告违规与修复前后坐标', () => {
    const layout = buildSample();
    const originalA = layout.nodes.find(n => n.id === 'n-a') as ComponentSchema;
    const expectedLeft = originalA.left;
    const expectedTop = originalA.top;
    // 人为注入「绝对定位叠加」：把子节点搬到与父/兄弟不一致的位置
    originalA.left = expectedLeft + 123;
    originalA.top = expectedTop + 45;

    const detected = detectAutoLayoutMix(layout.nodes);
    expect(detected).toHaveLength(1);
    expect(detected[0]).toMatchObject({
      code: 'AUTO_LAYOUT_ABSOLUTE_MIXED',
      nodeId: 'n-a',
      parentId: 'stack-n',
      before: { left: expectedLeft + 123, top: expectedTop + 45 },
      after: { left: expectedLeft, top: expectedTop }
    });
    expect(detected[0].repair).toContain('solver');
    expect(detected[0].path).toBe('$.nodes[2]');

    const normalized = normalizeAutoLayout(layout.nodes);
    expect(normalized.changed).toBe(true);
    expect(normalized.violations).toHaveLength(1);
    expect(normalized.violations[0].nodeId).toBe('n-a');
    expect(normalized.nodes).not.toBe(layout.nodes);
    // 入参未被改写
    expect(originalA.left).toBe(expectedLeft + 123);
    const fixedA = normalized.nodes.find(n => n.id === 'n-a') as ComponentSchema;
    expect(fixedA.left).toBe(expectedLeft);
    expect(fixedA.top).toBe(expectedTop);
    expect(detectAutoLayoutMix(normalized.nodes)).toEqual([]);
  });

  it('absolute 子节点与非 autoLayout 绝对定位坐标在归一化时原样保留', () => {
    const layout = compileDsl({
      type: 'page',
      padding: 0,
      gap: 0,
      children: [
        {
          type: 'stack',
          id: 'host',
          padding: 10,
          gap: 8,
          children: [
            { type: 'text', id: 'flow-x', text: '流内' },
            { type: 'text', id: 'abs-x', position: 'absolute', x: 20, y: 30, text: '绝对' }
          ]
        }
      ]
    });
    const abs = layout.nodes.find(n => n.id === 'abs-x') as ComponentSchema;
    abs.left = 999;
    abs.top = 999;
    expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
    const normalized = normalizeAutoLayout(layout.nodes);
    expect(normalized.violations).toEqual([]);
    const absAfter = normalized.nodes.find(n => n.id === 'abs-x') as ComponentSchema;
    expect(absAfter).toMatchObject({ left: 999, top: 999, absolute: true });
  });
});

describe('生成结果通过 AI-03 UI Document v2 校验 / 往返', () => {
  function sampleDoc(): ReturnType<typeof toUiDocument> & { nodes: ComponentSchema[] } {
    const layout = compileDsl({
      type: 'page',
      padding: 16,
      gap: 12,
      children: [
        {
          type: 'row',
          gap: 12,
          children: [
            { type: 'text', grow: true, text: '标题' },
            { type: 'button', text: '保存' }
          ]
        },
        {
          type: 'grid',
          columns: 2,
          gap: 12,
          children: [{ type: 'input', props: { placeholder: '姓名' } }, { type: 'select' }]
        },
        {
          type: 'split',
          ratio: 0.5,
          children: [
            { type: 'card', title: '左', children: [{ type: 'text', text: '内容' }] },
            { type: 'tabs', children: [{ type: 'chart', props: { chartType: 'line', title: '趋势' } }] }
          ]
        }
      ]
    });
    expect(layout.violations).toEqual([]);
    return toUiDocument(layout.nodes, { name: 'DSL 校验样本' }) as ReturnType<typeof toUiDocument> & {
      nodes: ComponentSchema[];
    };
  }

  it('validateUiDocument(catalogPolicy=strict) 通过且零 error / 零 warning', () => {
    const doc = sampleDoc();
    expect(doc.version).toBe('2.0');
    const summary = validateUiDocument(doc, { catalogPolicy: 'strict' });
    expect(summary.errors).toEqual([]);
    expect(summary.warnings).toEqual([]);
    expect(summary.ok).toBe(true);
  });

  it('writeDocumentV2 → readDocument 往返成功（v2 幂等读取、节点完全一致）', () => {
    const doc = sampleDoc();
    const json = writeDocumentV2(doc, { catalogPolicy: 'strict' });
    const read = readDocument(json, { catalogPolicy: 'strict' });
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.upgradedFrom).toBe('v2');
      expect(read.document.nodes).toEqual(doc.nodes);
      expect(read.document.version).toBe('2.0');
      expect(read.document.dataSources).toEqual([]);
      expect(read.document.theme.mode).toBe('light');
    }
  });

  it('strict 模式拒绝未注册的 node.type（编译器侧 widget 白名单同样拒绝）', () => {
    const doc = sampleDoc();
    const base = doc.nodes[0];
    const fake: ComponentSchema = {
      ...base,
      id: 'fake-unregistered',
      type: 'futureWidget' as ComponentSchema['type'],
      parentId: null
    };
    const badDoc = { ...doc, nodes: [...doc.nodes, fake] };
    const strict = validateUiDocument(badDoc, { catalogPolicy: 'strict' });
    expect(strict.ok).toBe(false);
    expect(strict.errors.some(e => e.code === 'CATALOG_TYPE_NOT_LISTED')).toBe(true);
    const tolerant = validateUiDocument(badDoc, { catalogPolicy: 'tolerant' });
    expect(tolerant.ok).toBe(true);
    expect(tolerant.warnings.some(w => w.code === 'CATALOG_TYPE_NOT_LISTED')).toBe(true);
  });
});
