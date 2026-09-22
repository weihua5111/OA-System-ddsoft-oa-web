/**
 * 连线路径与端口跟随。
 * 20260919-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore } from '../../stores';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../types';
import {
  arrowPathD,
  layoutConnector,
  nearestPort,
  polylineMidpoint,
  portPoint,
  routePoints,
  syncConnectors
} from './route';

function box(id: string, left: number, top: number): ComponentSchema {
  return {
    id,
    type: 'rect',
    left,
    top,
    width: 80,
    height: 40,
    rotate: 0,
    name: id,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {}
  };
}

function link(fromId: string, toId: string): ComponentSchema {
  return {
    id: 'c',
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
    props: { route: 'straight' },
    from: { id: fromId },
    to: { id: toId }
  };
}

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202609190001',
    name: '测试文档',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#ffffff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId,
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

describe('connector/route', () => {
  it('右端口在盒子右边中点', () => {
    expect(portPoint({ left: 10, top: 20, width: 80, height: 40 }, 'right')).toEqual({ x: 90, y: 40 });
  });

  it('arrowPathD 可画起点或终点', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 }
    ];
    expect(arrowPathD(pts, 'end').startsWith('M100')).toBe(true);
    expect(arrowPathD(pts, 'start').startsWith('M0')).toBe(true);
    expect(
      arrowPathD(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 }
        ],
        'end'
      )
    ).toBe('');
  });

  it('折线有拐点，直线只有两端', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 100, y: 40 };
    expect(routePoints(from, 'right', to, 'left', 'straight')).toHaveLength(2);
    expect(routePoints(from, 'right', to, 'left', 'elbow').length).toBeGreaterThan(2);
  });

  it('折线中点落在半路径处', () => {
    expect(
      polylineMidpoint([
        { x: 0, y: 0 },
        { x: 100, y: 0 }
      ])
    ).toEqual({ x: 50, y: 0 });
    expect(
      polylineMidpoint([
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 40, y: 60 }
      ])
    ).toEqual({ x: 40, y: 10 });
  });

  it('目标在右侧时最近端口是 right', () => {
    expect(nearestPort({ left: 0, top: 0, width: 40, height: 40 }, { x: 200, y: 20 })).toBe('right');
  });

  it('两端都挂上后，移动起点会改连线盒子', () => {
    const a = box('a', 0, 0);
    const b = box('b', 200, 0);
    const c = link('a', 'b');
    const nodes = [a, b, c];
    expect(layoutConnector(c, new Map(nodes.map(item => [item.id, item])))).toBe(true);
    const before = c.left;
    a.left = 40;
    expect(syncConnectors(nodes, new Set(['a']))).toBe(true);
    expect(c.left).not.toBe(before);
    expect(c.from?.id).toBe('a');
    expect(c.to?.id).toBe('b');
  });
});

describe('connector 跟随几何提交', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('commitGeometry 后连线仍挂在端口上', () => {
    const page = createPage('页');
    const a = box('a', 0, 0);
    const b = box('b', 200, 80);
    const c = link('a', 'b');
    page.components = [a, b, c];
    const document = useDocumentStore();
    document.load({ document: makeDocument([page], page.id) });
    document.commitGeometry('a', { left: 30, top: 10, width: 80, height: 40, rotate: 0 });
    const moved = document.findComponent('c');
    expect(moved?.from?.id).toBe('a');
    expect(moved?.from?.port).toBeTruthy();
    expect((moved?.left ?? 0) + (moved?.from?.x ?? 0)).toBeGreaterThan(30);
  });
});
