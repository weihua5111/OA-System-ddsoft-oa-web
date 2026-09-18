/**
 * 20260918-chenweihua
 * layerTree：扁平缩进、子孙检测、拖拽落点。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import { applyLayerFlatDrag, buildLayerRows, isLayerDescendant } from './layerTree';

function node(id: string, overrides: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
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
    props: {},
    ...overrides
  };
}

describe('buildLayerRows', () => {
  it('根节点按 zIndex 降序；子挂在父后并缩进', () => {
    const rows = buildLayerRows([
      node('root', { type: 'frame', zIndex: 2 }),
      node('child', { parentId: 'root', zIndex: 1 }),
      node('sib', { zIndex: 1 })
    ]);
    expect(rows.map(r => r.id)).toEqual(['root', 'child', 'sib']);
    expect(rows[0].depth).toBe(0);
    expect(rows[1].depth).toBe(1);
    expect(rows[2].depth).toBe(0);
  });

  it('孤儿 parent 提升为根', () => {
    const rows = buildLayerRows([node('x', { parentId: 'missing', zIndex: 1 })]);
    expect(rows).toHaveLength(1);
    expect(rows[0].depth).toBe(0);
  });
});

describe('isLayerDescendant', () => {
  it('多级子孙为 true；旁支为 false', () => {
    const components = [
      node('a', { type: 'frame' }),
      node('b', { parentId: 'a', type: 'frame' }),
      node('c', { parentId: 'b' }),
      node('d')
    ];
    expect(isLayerDescendant(components, 'a', 'c')).toBe(true);
    expect(isLayerDescendant(components, 'a', 'd')).toBe(false);
    expect(isLayerDescendant(components, 'a', 'a')).toBe(true);
  });
});

describe('applyLayerFlatDrag', () => {
  it('同级重排刷新 zIndex（列表越前越大）', () => {
    const components = [node('a', { zIndex: 2 }), node('b', { zIndex: 1 })];
    const changed = applyLayerFlatDrag(components, ['b', 'a'], { movedId: 'b' });
    expect(changed).toBe(true);
    expect(components.find(c => c.id === 'b')?.zIndex).toBe(2);
    expect(components.find(c => c.id === 'a')?.zIndex).toBe(1);
  });

  it('Alt 落到容器上成为其子', () => {
    const components = [node('frame', { type: 'frame', zIndex: 2 }), node('leaf', { zIndex: 1 })];
    applyLayerFlatDrag(components, ['frame', 'leaf'], { movedId: 'leaf', nestIntoPrev: true });
    expect(components.find(c => c.id === 'leaf')?.parentId).toBe('frame');
  });

  it('禁止挂到自身子孙', () => {
    const components = [
      node('a', { type: 'frame', zIndex: 2 }),
      node('b', { parentId: 'a', type: 'frame', zIndex: 1 })
    ];
    applyLayerFlatDrag(components, ['b', 'a'], { movedId: 'a', nestIntoPrev: true });
    expect(components.find(c => c.id === 'a')?.parentId).not.toBe('b');
  });
});
