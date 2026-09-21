/**
 * 思维导图 Tab 子级落点。
 * 20260919-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore, useHistoryStore } from '../../stores';
import type { ComponentSchema } from '../../types';
import { listedMindmapChildren, planMindmapChild, spawnMindmapPair } from './spawn';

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

describe('mindmap/spawn', () => {
  it('非便签不规划子级', () => {
    const rect = { ...sticky('a', 0, 0), type: 'rect' as const };
    expect(planMindmapChild(rect, [rect])).toBeNull();
  });

  it('首个子级与父顶对齐、落在右侧', () => {
    const a = sticky('a', 10, 20);
    const plan = planMindmapChild(a, [a]);
    expect(plan).toEqual({ left: 10 + 160 + 80, top: 20, width: 160, height: 160 });
  });

  it('第二个子级接到已有子级下方', () => {
    const a = sticky('a', 0, 0);
    const b = sticky('b', 240, 0);
    const c = edge('e', 'a', 'b');
    const plan = planMindmapChild(a, [a, b, c]);
    expect(plan?.top).toBe(160 + 24);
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
});

describe('document.spawnMindmapChild', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('入页后子便签与连线同批一条撤销', () => {
    const page = createPage('页');
    const a = sticky('a', 0, 0);
    page.components = [a];
    const document = useDocumentStore();
    document.load({
      document: {
        id: '100',
        docNo: 'ST',
        name: '测试',
        mode: 'design',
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
    const history = useHistoryStore();
    const childId = document.spawnMindmapChild('a');
    expect(childId).toBeTruthy();
    expect(document.findComponent(childId!)?.type).toBe('sticky');
    expect(document.orderedComponents.some(n => n.type === 'connector' && n.from?.id === 'a')).toBe(true);
    expect(history.past).toHaveLength(1);
    expect(history.past[0].label).toBe('思维导图');
  });
});
