/**
 * 连线几何单测。20260923-chenweihua（T28-05）
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import {
  connectorHitPolyline,
  connectorLocalRoute,
  expandActiveWithConnectors,
  hitConnectorStroke,
  resolveConnectorWorldPoints,
  shouldSampleConnectorPoint
} from './connectorGeom';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 100,
    height: 80,
    rotate: 0,
    name: partial.id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...partial
  };
}

describe('canvas2d/connectorGeom', () => {
  it('自由连线局部路由', () => {
    const c = node({
      id: 'c1',
      type: 'connector',
      left: 10,
      top: 20,
      width: 100,
      height: 50,
      from: { x: 0, y: 0 },
      to: { x: 100, y: 50 },
      props: { route: 'straight' }
    });
    const { points, kind } = connectorLocalRoute(c);
    expect(kind).toBe('straight');
    expect(points[0]).toEqual({ x: 10, y: 20 });
    expect(points[points.length - 1]).toEqual({ x: 110, y: 70 });
  });

  it('shouldSampleConnectorPoint 随 zoom', () => {
    const a = { x: 0, y: 0 };
    expect(shouldSampleConnectorPoint(undefined, a, 1)).toBe(true);
    expect(shouldSampleConnectorPoint(a, { x: 0.5, y: 0 }, 1)).toBe(false);
    expect(shouldSampleConnectorPoint(a, { x: 3, y: 0 }, 1)).toBe(true);
  });

  it('自由连线 getOffset 跟手', () => {
    const c = node({
      id: 'c1',
      type: 'connector',
      left: 10,
      top: 20,
      width: 100,
      height: 50,
      from: { x: 0, y: 0 },
      to: { x: 100, y: 50 },
      props: { route: 'straight' }
    });
    const moved = connectorLocalRoute(c, id => (id === 'c1' ? { dx: 5, dy: -3 } : null));
    expect(moved.points[0]).toEqual({ x: 15, y: 17 });
    expect(moved.points[moved.points.length - 1]).toEqual({ x: 115, y: 67 });
  });

  it('挂端口解析跟手 offset', () => {
    const a = node({ id: 'a', left: 0, top: 0, width: 40, height: 40, zIndex: 1 });
    const b = node({ id: 'b', left: 200, top: 0, width: 40, height: 40, zIndex: 1 });
    const c = node({
      id: 'c',
      type: 'connector',
      from: { id: 'a', port: 'right', x: 0, y: 0 },
      to: { id: 'b', port: 'left', x: 0, y: 0 },
      props: { route: 'straight' }
    });
    const byId = new Map([
      ['a', a],
      ['b', b],
      ['c', c]
    ]);
    const base = resolveConnectorWorldPoints(c, byId);
    expect(base.points[0]!.x).toBe(40);
    const moved = resolveConnectorWorldPoints(c, byId, id => (id === 'a' ? { dx: 10, dy: 0 } : null));
    expect(moved.points[0]!.x).toBe(50);
  });

  it('曲线采样命中', () => {
    const c = node({
      id: 'c1',
      type: 'connector',
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      from: { x: 0, y: 50 },
      to: { x: 100, y: 50 },
      style: { stroke: { color: '#000', width: 2 } },
      props: { route: 'curve' }
    });
    const { points, kind } = connectorLocalRoute(c);
    const poly = connectorHitPolyline(points, kind);
    expect(poly.length).toBeGreaterThan(3);
    const byId = new Map([['c1', c]]);
    expect(hitConnectorStroke({ x: 50, y: 62 }, c, byId, 8)).toBe(true);
    expect(hitConnectorStroke({ x: 50, y: 10 }, c, byId, 2)).toBe(false);
  });

  it('expandActiveWithConnectors 并入挂靠连线', () => {
    const a = node({ id: 'a', left: 0, top: 0, width: 40, height: 40 });
    const b = node({ id: 'b', left: 200, top: 0, width: 40, height: 40 });
    const c = node({
      id: 'c',
      type: 'connector',
      from: { id: 'a', port: 'right' },
      to: { id: 'b', port: 'left' }
    });
    const expanded = expandActiveWithConnectors([a, b, c], new Set(['a']));
    expect(expanded.has('a')).toBe(true);
    expect(expanded.has('c')).toBe(true);
    expect(expanded.has('b')).toBe(false);
  });
});
