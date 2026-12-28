/**
 * STUDIO-FE-05：选区编辑只读摘要与几何投影纯函数单测。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { describe, expect, it } from 'vitest';
import {
  SELECTION_SUMMARY_MAX_CHARS,
  SELECTION_SUMMARY_MAX_NODES,
  buildSelectionSummary,
  computePatchHighlightRects,
  computeSelectionEntryPosition,
  normalizeSelectionNodeIds
} from '../../../core/ai/selectionEditTypes';

describe('selectionEditTypes.normalizeSelectionNodeIds', () => {
  it('去空白、去重并忽略非字符串项', () => {
    expect(normalizeSelectionNodeIds([' a ', 'a', '', 3, null, 'b', 'b'])).toEqual(['a', 'b']);
  });

  it('非数组返回空列表，数量上限生效', () => {
    expect(normalizeSelectionNodeIds('a')).toEqual([]);
    expect(normalizeSelectionNodeIds(null)).toEqual([]);
    expect(normalizeSelectionNodeIds(['a', 'b', 'c', 'd'], 2)).toEqual(['a', 'b']);
    const many = Array.from({ length: 60 }, (_, i) => `n${i}`);
    expect(normalizeSelectionNodeIds(many)).toHaveLength(50);
  });
});

describe('selectionEditTypes.buildSelectionSummary', () => {
  it('仅输出白名单只读字段，截断长文本并标记 truncated', () => {
    const longName = '名称'.repeat(80);
    const longText = '文本'.repeat(80);
    const nodes = [
      {
        id: 'a',
        type: 'text',
        name: longName,
        left: 10,
        top: 20,
        width: 100,
        height: 40,
        parentId: null,
        props: { text: longText, secret: 'top-secret', style: { background: 'url(evil)' } }
      }
    ];
    const summary = buildSelectionSummary(nodes);
    expect(summary.count).toBe(1);
    expect(summary.truncated).toBe(true);
    expect(summary.omittedNodes).toBe(0);
    expect(summary.charCount).toBeLessThanOrEqual(SELECTION_SUMMARY_MAX_CHARS);
    const node = summary.nodes[0];
    expect(node.id).toBe('a');
    expect(node.type).toBe('text');
    expect(node.name).toHaveLength(80);
    expect(node.text).toHaveLength(80);
    expect(node.bounds).toEqual({ left: 10, top: 20, width: 100, height: 40 });
    expect(Object.keys(node)).not.toContain('secret');
    expect(Object.keys(node)).not.toContain('style');
    expect(JSON.stringify(node)).not.toContain('top-secret');
  });

  it('最多 20 个节点，超出部分记为 omittedNodes', () => {
    const nodes = Array.from({ length: 25 }, (_, i) => ({
      id: `n${i}`,
      type: 'rect',
      name: `节点${i}`,
      left: i,
      top: i,
      width: 10,
      height: 10
    }));
    const summary = buildSelectionSummary(nodes);
    expect(summary.count).toBe(25);
    expect(summary.nodes.length).toBeLessThanOrEqual(SELECTION_SUMMARY_MAX_NODES);
    expect(summary.omittedNodes).toBe(25 - summary.nodes.length);
    expect(summary.truncated).toBe(true);
    expect(summary.charCount).toBeLessThanOrEqual(SELECTION_SUMMARY_MAX_CHARS);
  });

  it('JSON 字符数不超过 2048 上限并保持 truncated 标记', () => {
    const nodes = Array.from({ length: 20 }, (_, i) => ({
      id: `node-${i}-${'x'.repeat(40)}`,
      type: 'rect',
      name: `长名称节点-${i}-${'名'.repeat(30)}`,
      text: undefined,
      left: i * 5,
      top: i * 7,
      width: 120,
      height: 60,
      props: { text: '内容'.repeat(35) }
    }));
    const summary = buildSelectionSummary(nodes);
    const serialized = JSON.stringify({
      count: summary.count,
      nodes: summary.nodes,
      truncated: summary.truncated,
      omittedNodes: summary.omittedNodes
    });
    expect(serialized.length).toBeLessThanOrEqual(SELECTION_SUMMARY_MAX_CHARS);
    expect(summary.charCount).toBeLessThanOrEqual(SELECTION_SUMMARY_MAX_CHARS);
    expect(summary.truncated).toBe(true);
    expect(summary.nodes.length).toBeLessThanOrEqual(SELECTION_SUMMARY_MAX_NODES);
  });

  it('统计层级子树数量且不修改输入节点', () => {
    const nodeA = Object.freeze({
      id: 'a',
      type: 'frame',
      name: '容器',
      left: 0,
      top: 0,
      width: 300,
      height: 200,
      props: Object.freeze({})
    });
    const nodeB = Object.freeze({ id: 'b', type: 'rect', parentId: 'a', left: 1, top: 1, width: 10, height: 10 });
    const nodeC = Object.freeze({ id: 'c', type: 'rect', parentId: 'a', left: 2, top: 2, width: 10, height: 10 });
    const nodeD = Object.freeze({ id: 'd', type: 'rect', parentId: 'b', left: 3, top: 3, width: 10, height: 10 });
    const snapshot = JSON.stringify([nodeA, nodeB, nodeC, nodeD]);
    const summary = buildSelectionSummary([nodeA, nodeB], [nodeA, nodeB, nodeC, nodeD]);
    expect(summary.count).toBe(2);
    expect(summary.nodes.find(item => item.id === 'a')?.childCount).toBe(2);
    expect(summary.nodes.find(item => item.id === 'b')?.childCount).toBe(1);
    expect(summary.nodes.find(item => item.id === 'b')?.parentId).toBe('a');
    expect(JSON.stringify([nodeA, nodeB, nodeC, nodeD])).toBe(snapshot);
    expect(buildSelectionSummary([]).count).toBe(0);
    expect(buildSelectionSummary([]).truncated).toBe(false);
  });
});

describe('selectionEditTypes.computePatchHighlightRects', () => {
  const nodes = [
    { id: 'a', left: 10, top: 20, width: 100, height: 50 },
    { id: 'b', left: -5, top: 0, width: 10, height: 10 }
  ];

  it('仅输出当前页面存在的目标 id，并按视口变换换算屏幕矩形', () => {
    const rects = computePatchHighlightRects(nodes, ['b', 'missing', 'a', 'b'], { x: 50, y: 30, zoom: 2 });
    expect(rects.map(item => item.id)).toEqual(['b', 'a']);
    expect(rects[0]).toEqual({ id: 'b', left: 40, top: 30, width: 20, height: 20 });
    expect(rects[1]).toEqual({ id: 'a', left: 70, top: 70, width: 200, height: 100 });
  });

  it('空目标或全部不存在时返回空列表', () => {
    expect(computePatchHighlightRects(nodes, [], { x: 0, y: 0, zoom: 1 })).toEqual([]);
    expect(computePatchHighlightRects(nodes, ['ghost'], { x: 0, y: 0, zoom: 1 })).toEqual([]);
  });
});

describe('selectionEditTypes.computeSelectionEntryPosition', () => {
  const viewport = { width: 800, height: 600 };

  it('默认在选区上方显示，左右与上下均做视口钳制', () => {
    expect(
      computeSelectionEntryPosition({ left: 100, top: 100, width: 200, height: 80 }, { x: 0, y: 0, zoom: 1 }, viewport)
    ).toEqual({ left: 100, top: 64 });
    expect(
      computeSelectionEntryPosition({ left: 780, top: 300, width: 100, height: 40 }, { x: 0, y: 0, zoom: 1 }, viewport)
    ).toEqual({ left: 684, top: 264 });
  });

  it('选区贴近顶部时改到选区下方，仍越界则钳制', () => {
    expect(
      computeSelectionEntryPosition({ left: 10, top: 5, width: 50, height: 20 }, { x: 0, y: 0, zoom: 1 }, viewport)
    ).toEqual({
      left: 10,
      top: 33
    });
    expect(
      computeSelectionEntryPosition({ left: 0, top: 0, width: 10, height: 10 }, { x: 0, y: 0, zoom: 1 }, viewport)
    ).toEqual({
      left: 4,
      top: 18
    });
  });

  it('应用缩放与平移，非法输入返回 null', () => {
    expect(
      computeSelectionEntryPosition(
        { left: 100, top: 100, width: 200, height: 80 },
        { x: 10, y: 20, zoom: 2 },
        viewport
      )
    ).toEqual({ left: 210, top: 184 });
    expect(computeSelectionEntryPosition(null, { x: 0, y: 0, zoom: 1 }, viewport)).toBeNull();
    expect(
      computeSelectionEntryPosition({ left: 1, top: 1, width: 10, height: 10 }, { x: 0, y: 0, zoom: 0 }, viewport)
    ).toBeNull();
    expect(
      computeSelectionEntryPosition(
        { left: 1, top: 1, width: 10, height: 10 },
        { x: 0, y: 0, zoom: 1 },
        { width: 0, height: 0 }
      )
    ).toBeNull();
  });
});
