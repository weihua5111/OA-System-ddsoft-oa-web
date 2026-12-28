/**
 * STUDIO-AI-04-WP1 单测：内置页面骨架 block + 12 类页面原型可由布局 DSL 生成。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../../../types/schema';
import { validateUiDocument } from '../../../document';
import {
  BLOCK_FACTORIES,
  BUILTIN_BLOCK_NAMES,
  Content,
  DSL_ALLOWED_COMPONENT_SET,
  FilterBar,
  FormGrid,
  Header,
  PAGE_PROTOTYPES,
  PROTOTYPE_IDS,
  PageShell,
  Sidebar,
  StatsRow,
  TabsSection,
  TwoColumn,
  buildPrototype,
  compileDsl,
  toUiDocument
} from '../index';
import type { DslNode, DslPageNode } from '../types';
import { detectAutoLayoutMix, validateLayoutGeometry } from '../validate';

/** 把节点树压成「类型 + autoLayout 模式」的结构快照对象（不含随机 id，稳定可比） */
function structureOf(nodes: readonly ComponentSchema[], id: string): Record<string, unknown> {
  const node = nodes.find(n => n.id === id);
  if (!node) return { missing: id };
  const kids = nodes
    .filter(n => n.parentId === id)
    .sort((a, b) => (a.layoutOrder ?? 0) - (b.layoutOrder ?? 0) || a.zIndex - b.zIndex);
  const out: Record<string, unknown> = { type: node.type };
  if (node.autoLayout) out.mode = node.autoLayout.mode;
  if (kids.length > 0) out.children = kids.map(k => structureOf(nodes, k.id));
  return out;
}

function typesOf(nodes: readonly ComponentSchema[]): string[] {
  return nodes.map(n => n.type);
}

describe('内置页面骨架 block（DSL 预设）', () => {
  const blockCases: Array<{
    name: keyof typeof BLOCK_FACTORIES;
    build: () => DslNode;
    componentType: string;
    mode?: string;
  }> = [
    { name: 'Header', build: () => Header(), componentType: 'frame', mode: 'horizontal' },
    { name: 'Sidebar', build: () => Sidebar(), componentType: 'frame', mode: 'vertical' },
    {
      name: 'Content',
      build: () => Content({ children: [{ type: 'text', text: '内容' }] }),
      componentType: 'frame',
      mode: 'vertical'
    },
    { name: 'FilterBar', build: () => FilterBar(), componentType: 'frame', mode: 'horizontal' },
    { name: 'FormGrid', build: () => FormGrid(), componentType: 'frame', mode: 'wrap' },
    { name: 'StatsRow', build: () => StatsRow(), componentType: 'frame', mode: 'horizontal' },
    { name: 'TwoColumn', build: () => TwoColumn(), componentType: 'frame', mode: 'horizontal' },
    {
      name: 'TabsSection',
      build: () => TabsSection({ children: [{ type: 'text', text: '页签内容' }] }),
      componentType: 'tabs',
      mode: 'vertical'
    }
  ];

  it('内置 block 名称清单齐备（PageShell/Header/Sidebar/Content/FilterBar/FormGrid/StatsRow/TwoColumn/TabsSection）', () => {
    expect(BUILTIN_BLOCK_NAMES).toEqual([
      'PageShell',
      'Header',
      'Sidebar',
      'Content',
      'FilterBar',
      'FormGrid',
      'StatsRow',
      'TwoColumn',
      'TabsSection'
    ]);
    expect(Object.keys(BLOCK_FACTORIES)).toEqual([...BUILTIN_BLOCK_NAMES]);
    // 必需骨架均导出为函数
    expect(typeof PageShell).toBe('function');
    for (const name of [
      'PageShell',
      'Header',
      'Sidebar',
      'Content',
      'FilterBar',
      'FormGrid',
      'StatsRow',
      'TwoColumn'
    ]) {
      expect(BUILTIN_BLOCK_NAMES).toContain(name);
    }
  });

  it('PageShell 默认 1440×900 + vertical autoLayout + 24 内边距 + 16 间距', () => {
    const layout = compileDsl(PageShell({ children: [Header(), FilterBar()] }));
    const root = layout.nodes[0];
    expect(root.type).toBe('frame');
    expect(root.width).toBe(1440);
    expect(root.height).toBe(900);
    expect(root.autoLayout).toMatchObject({
      mode: 'vertical',
      gap: 16,
      pad: { top: 24, right: 24, bottom: 24, left: 24 },
      cross: 'stretch'
    });
    expect(layout.violations).toEqual([]);
    expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
    expect(validateLayoutGeometry(layout.nodes).issues).toEqual([]);
  });

  it.each(blockCases)('$name block 可编译为合法 autoLayout 结构且无越界/重叠', ({ build, componentType, mode }) => {
    const wrapped = PageShell({ padding: 0, gap: 0, children: [build()] });
    const layout = compileDsl(wrapped);
    expect(layout.nodes.length).toBeGreaterThan(1);
    const blockRoot = layout.nodes[1];
    expect(blockRoot.type).toBe(componentType);
    if (mode) expect(blockRoot.autoLayout?.mode).toBe(mode);
    expect(layout.violations).toEqual([]);
    expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
    const geometry = validateLayoutGeometry(layout.nodes);
    expect(geometry.issues).toEqual([]);
    for (const node of layout.nodes) {
      expect(DSL_ALLOWED_COMPONENT_SET.has(node.type)).toBe(true);
    }
    const summary = validateUiDocument(toUiDocument(layout.nodes), { catalogPolicy: 'strict' });
    expect(summary.errors).toEqual([]);
    expect(summary.warnings).toEqual([]);
  });
});

describe('12 类页面原型骨架全部可由布局 DSL 生成', () => {
  const requiredTypesByPrototype: Record<string, string[]> = {
    login: ['input', 'button', 'image', 'checkbox'],
    workbench: ['table', 'timeline', 'button', 'card'],
    dashboard: ['chart', 'table', 'select', 'input', 'card'],
    'crud-list': ['table', 'input', 'select', 'date', 'button'],
    'tree-table': ['tree', 'table', 'input', 'button'],
    detail: ['table', 'timeline', 'button', 'card'],
    form: ['input', 'select', 'date', 'switch', 'textarea', 'button'],
    approval: ['steps', 'input', 'textarea', 'date', 'button', 'tag'],
    calendar: ['biz-calendar', 'table', 'input', 'select', 'date', 'button'],
    kanban: ['card', 'tag', 'input', 'select', 'button'],
    report: ['chart', 'table', 'select', 'date', 'button'],
    settings: ['avatar', 'tabs', 'input', 'select', 'textarea', 'switch', 'button']
  };

  it('原型注册表共 12 类，序号 1..12 与规划文档 §3.1 一致', () => {
    expect(PAGE_PROTOTYPES).toHaveLength(12);
    expect(PAGE_PROTOTYPES.map(p => p.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(new Set(PROTOTYPE_IDS).size).toBe(12);
    expect(PROTOTYPE_IDS).toEqual([
      'login',
      'workbench',
      'dashboard',
      'crud-list',
      'tree-table',
      'detail',
      'form',
      'approval',
      'calendar',
      'kanban',
      'report',
      'settings'
    ]);
    expect(buildPrototype('login')).toEqual(PAGE_PROTOTYPES[0].build());
    expect(() => buildPrototype('nope' as never)).toThrowError(/未知页面原型/);
  });

  it.each(PAGE_PROTOTYPES.map(spec => [spec.index, spec.id, spec.name, spec] as const))(
    '#%i %s（%s）：可编译、无越界/重叠、v2 strict 校验通过、结构快照稳定',
    (_index, id, _name, spec) => {
      const dsl: DslPageNode = spec.build();
      const layout = compileDsl(dsl, { idPrefix: `p${spec.index}` });
      expect(layout.violations).toEqual([]);
      expect(layout.nodes[0].id).toBe(layout.rootId);
      expect(layout.nodes[0].type).toBe('frame');
      expect(layout.nodes[0].autoLayout?.mode).toBe('vertical');

      // 节点图完整性 + 类型均在 Catalog 可生成白名单内
      const ids = new Set(layout.nodes.map(n => n.id));
      expect(ids.size).toBe(layout.nodes.length);
      for (const node of layout.nodes) {
        expect(DSL_ALLOWED_COMPONENT_SET.has(node.type), `未注册/不可生成类型: ${node.type}`).toBe(true);
        if (node.parentId) expect(ids.has(node.parentId), `悬空 parentId: ${node.parentId}`).toBe(true);
      }

      // autoLayout 子节点无绝对坐标混用 + 块级无越界/重叠
      expect(detectAutoLayoutMix(layout.nodes)).toEqual([]);
      const geometry = validateLayoutGeometry(layout.nodes);
      expect(geometry.issues, JSON.stringify(geometry.issues)).toEqual([]);

      // 必需组件覆盖（按原型语义）
      const types = new Set(typesOf(layout.nodes));
      for (const required of requiredTypesByPrototype[id]) {
        expect(types.has(required), `${id} 缺少必需组件类型 ${required}`).toBe(true);
      }
      if (id === 'dashboard') {
        const chartTypes = layout.nodes.filter(n => n.type === 'chart').map(n => n.props.chartType);
        expect(chartTypes).toContain('line');
        expect(chartTypes).toContain('pie');
      }
      if (id === 'report') {
        const chartTypes = layout.nodes.filter(n => n.type === 'chart').map(n => n.props.chartType);
        expect(chartTypes).toContain('bar');
        expect(chartTypes).toContain('line');
      }

      // AI-03 UI Document v2 严格校验（类型/属性/Catalog 对齐均通过）
      const doc = toUiDocument(layout.nodes, { name: spec.name, pageId: `proto-${id}` });
      const summary = validateUiDocument(doc, { catalogPolicy: 'strict' });
      expect(summary.errors).toEqual([]);
      expect(summary.warnings).toEqual([]);
      expect(summary.ok).toBe(true);

      // 结构快照（仅 type + autoLayout.mode + 子节点层级）
      expect(structureOf(layout.nodes, layout.rootId)).toMatchSnapshot(`${spec.index}-${id}`);
    }
  );
});
