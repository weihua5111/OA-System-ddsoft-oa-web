/**
 * 组件缩略图单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  clearThumbnailCache,
  componentThumbnailDataUrl,
  findMainNode,
  thumbnailCacheSizeForTest
} from './thumbnail';
import type { ComponentSchema } from '../../types/schema';

function makeNode(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    name: partial.id,
    left: 0,
    top: 0,
    width: 80,
    height: 40,
    rotate: 0,
    opacity: 1,
    radius: 4,
    zIndex: 0,
    locked: false,
    hidden: false,
    parentId: null,
    groupId: null,
    style: { fill: { type: 'solid', color: '#3b82f6' } },
    props: {},
    ...partial
  } as ComponentSchema;
}

describe('component/thumbnail', () => {
  it('无主节点返回空占位', () => {
    clearThumbnailCache();
    const url = componentThumbnailDataUrl(null);
    expect(url.startsWith('data:')).toBe(true);
  });

  it('同 key 命中缓存；structureVersion 变另开条目', () => {
    clearThumbnailCache();
    const main = makeNode({ id: 'm1' });
    const a = componentThumbnailDataUrl(main, 1);
    const b = componentThumbnailDataUrl(main, 1);
    expect(a).toBe(b);
    expect(thumbnailCacheSizeForTest()).toBe(1);
    componentThumbnailDataUrl(main, 2);
    expect(thumbnailCacheSizeForTest()).toBe(2);
  });

  it('findMainNode 跨页查找', () => {
    const n = makeNode({ id: 'main' });
    expect(findMainNode([{ components: [] }, { components: [n] }], 'main')).toBe(n);
    expect(findMainNode([{ components: [n] }], 'x')).toBeUndefined();
  });
});
