/**
 * 思维导图 Tab 子级 / Enter 同级落点。
 * 20260919-chenweihua；贴边缩 gap/换列、同级 20260923-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore, useHistoryStore } from '../../stores';
import type { ComponentSchema } from '../../types';
import {
  findMindmapParentId,
  listedMindmapChildren,
  planMindmapChild,
  spawnMindmapPair,
  spawnMindmapSiblingPair
} from './spawn';

function sticky(id: string, left: number, top: number): ComponentSchema {
  return {
    id,
    type: 'sticky',
    left,
    top,
    width: 160,
    height: 160,
    rotate: 0,
    name: id,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#fde68a', opacity: 1 } },
    radius: 0,
    opacity: 1,
    props: { text: id }
  };
}

function edge(id: string, fromId: string, toId: string): ComponentSchema {
  return {
    id,
    type: 'connector',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: '连线',
    zIndex: 2,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: { route: 'elbow' },
    from: { id: fromId, port: 'right' },
    to: { id: toId, port: 'left' }
  };
}

function overlaps(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number }
): boolean {
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

describe('mindmap/spawn', () => {
  it('非便签不规划子级', () => {
    const rect = { ...sticky('a', 0, 0), type: 'rect' as const };
    expect(planMindmapChild(rect, [rect])).toBeNull();
  });

  it('首个子级与父顶对齐、落在右侧', () => {
    const a = sticky('a', 10, 20);
    const plan = planMindmapChild(a, [a]);
    expect(plan).toEqual({ left: 10 + 160 + 80, top: 20, width: 160, height: 160, side: 'right' });
  });

  it('第二个子级接到已有子级下方', () => {
    const a = sticky('a', 0, 0);
    const b = sticky('b', 240, 0);
    const c = edge('e', 'a', 'b');
    const plan = planMindmapChild(a, [a, b, c]);
    expect(plan?.top).toBe(160 + 24);
    expect(plan?.side).toBe('right');
    expect(listedMindmapChildren('a', [a, b, c])).toHaveLength(1);
  });

  it('spawnMindmapPair 产出子便签与挂好端口的折线', () => {
    const a = sticky('a', 0, 0);
    const pair = spawnMindmapPair('a', [a]);
    expect(pair).toBeTruthy();
    expect(pair!.child.type).toBe('sticky');
    expect(pair!.connector.from?.id).toBe('a');
    expect(pair!.connector.to?.id).toBe(pair!.child.id);
    expect(pair!.connector.props?.route).toBe('elbow');
    expect(pair!.connector.width).toBeGreaterThan(10);
  });

  it('锁定或隐藏父便签不生子级', () => {
    const locked = { ...sticky('a', 0, 0), locked: true };
    expect(spawnMindmapPair('a', [locked])).toBeNull();
    const hidden = { ...sticky('b', 0, 0), hidden: true };
    expect(spawnMindmapPair('b', [hidden])).toBeNull();
  });

  it('cloneMindmapStyle 改子 fill 不污染父', () => {
    const a = sticky('a', 0, 0);
    a.style = { fill: { type: 'solid', color: '#fde68a', opacity: 1 }, color: '#111' };
    const pair = spawnMindmapPair('a', [a])!;
    const childFill = pair.child.style.fill;
    if (childFill && childFill.type === 'solid') childFill.color = '#ff0000';
    expect(a.style.fill).toEqual({ type: 'solid', color: '#fde68a', opacity: 1 });
  });

  it('画布贴边时落点钳制在画布内', () => {
    const a = sticky('a', 900, 0);
    a.width = 160;
    const plan = planMindmapChild(a, [a], { width: 1000, height: 800 });
    expect(plan).toBeTruthy();
    expect(plan!.left + plan!.width).toBeLessThanOrEqual(1000);
    expect(plan!.left).toBeGreaterThanOrEqual(0);
  });

  it('贴边钳制后不与父便签重叠', () => {
    // 父靠右：理想子点会越界，钳制后若仍与父相交必须下移
    const a = sticky('a', 700, 40);
    a.width = 160;
    a.height = 160;
    const plan = planMindmapChild(a, [a], { width: 1000, height: 800 });
    expect(plan).toBeTruthy();
    expect(overlaps(plan!, a)).toBe(false);
    expect(plan!.top).toBeGreaterThanOrEqual(a.top + a.height);
  });

  it('右缘且竖直空间不够时换到父左侧列', () => {
    // 画布矮：下移会被钳回仍与父叠 → 应换左列
    const a = sticky('a', 700, 20);
    a.width = 160;
    a.height = 160;
    const plan = planMindmapChild(a, [a], { width: 1000, height: 200 });
    expect(plan).toBeTruthy();
    expect(overlaps(plan!, a)).toBe(false);
    expect(plan!.side).toBe('left');
    expect(plan!.left + plan!.width).toBeLessThanOrEqual(a.left);
  });

  it('findMindmapParentId / spawnMindmapSiblingPair：同级挂父，根回退生子', () => {
    const a = sticky('a', 0, 0);
    const b = sticky('b', 240, 0);
    const e = edge('e', 'a', 'b');
    expect(findMindmapParentId('b', [a, b, e])).toBe('a');
    expect(findMindmapParentId('a', [a, b, e])).toBeNull();

    const sib = spawnMindmapSiblingPair('b', [a, b, e])!;
    expect(sib.connector.from?.id).toBe('a');
    expect(sib.child.top).toBe(160 + 24);

    const root = spawnMindmapSiblingPair('a', [a])!;
    expect(root.connector.from?.id).toBe('a');
  });
});

describe('document.spawnMindmapChild / Sibling', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  function loadWithSticky(mode: 'design' | 'whiteboard', node: ComponentSchema) {
    const page = createPage('页');
    page.components = [node];
    const document = useDocumentStore();
    document.load({
      document: {
        id: '100',
        docNo: 'ST',
        name: '测试',
        mode,
        width: 1440,
        height: 900,
        background: { type: 'solid', color: '#fff' },
        canvases: [],
        folders: [],
        componentDefs: [],
        componentSets: [],
        tokenCollections: [],
        currentCanvasId: '',
        pages: [page],
        currentPageId: page.id,
        thumbnail: '',
        starred: false,
        ownerId: null,
        pageCount: 1,
        componentCount: 0,
        createdAt: 0,
        updatedAt: 0
      }
    });
    return document;
  }

  it('入页后子便签与连线同批一条撤销', () => {
    const document = loadWithSticky('design', sticky('a', 0, 0));
    const history = useHistoryStore();
    const childId = document.spawnMindmapChild('a');
    expect(childId).toBeTruthy();
    expect(document.findComponent(childId!)?.type).toBe('sticky');
    expect(document.orderedComponents.some(n => n.type === 'connector' && n.from?.id === 'a')).toBe(true);
    expect(history.past).toHaveLength(1);
    expect(history.past[0].label).toBe('思维导图');
  });

  it('whiteboard 模式同样入页（Canvas2D 共享 document）', () => {
    const document = loadWithSticky('whiteboard', sticky('a', 0, 0));
    const childId = document.spawnMindmapChild('a');
    expect(childId).toBeTruthy();
    const child = document.findComponent(childId!);
    expect(child?.type).toBe('sticky');
    expect(child?.left).toBe(0 + 160 + 80);
    const edgeNode = document.orderedComponents.find(n => n.type === 'connector' && n.from?.id === 'a');
    expect(edgeNode?.to?.id).toBe(childId);
    expect(edgeNode?.from?.port).toBe('right');
    expect(edgeNode?.to?.port).toBe('left');
  });

  it('spawnMindmapSibling：子便签 Enter 同级挂同一父', () => {
    const document = loadWithSticky('whiteboard', sticky('a', 0, 0));
    const first = document.spawnMindmapChild('a')!;
    const second = document.spawnMindmapSibling(first)!;
    expect(second).toBeTruthy();
    const edges = document.orderedComponents.filter(n => n.type === 'connector' && n.from?.id === 'a');
    expect(edges).toHaveLength(2);
    expect(edges.every(n => n.to?.id === first || n.to?.id === second)).toBe(true);
  });
});
