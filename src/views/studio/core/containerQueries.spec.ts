/**
 * 容器查询纯函数单测（P3-T39-08）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import { filterContainerQueryNodes, matchesContainerQuery, normalizeContainerQuery } from './containerQueries';

function node(id: string, patch: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    name: id,
    left: 0,
    top: 0,
    width: 100,
    height: 100,
    rotate: 0,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...patch
  };
}

describe('containerQueries', () => {
  it('normalizes reversed and empty ranges safely', () => {
    expect(normalizeContainerQuery({ minWidth: 900, maxWidth: 400 })).toEqual({
      minWidth: 400,
      maxWidth: 900
    });
    expect(normalizeContainerQuery({})).toBeNull();
  });

  it('matches inclusive boundaries', () => {
    const query = { minWidth: 400, maxWidth: 800 };
    expect(matchesContainerQuery(query, 400)).toBe(true);
    expect(matchesContainerQuery(query, 800)).toBe(true);
    expect(matchesContainerQuery(query, 399)).toBe(false);
    expect(matchesContainerQuery(query, 801)).toBe(false);
  });

  it('filters by the nearest parent container width', () => {
    const root = node('root', { type: 'frame', width: 600 });
    const visible = node('visible', {
      parentId: root.id,
      containerQuery: { minWidth: 500 }
    });
    const hidden = node('hidden', {
      parentId: root.id,
      containerQuery: { minWidth: 700 }
    });
    expect(filterContainerQueryNodes([root, visible, hidden]).map(item => item.id)).toEqual(['root', 'visible']);
  });

  it('keeps roots and fails open when the parent is unavailable', () => {
    const root = node('root', { containerQuery: { minWidth: 900 } });
    const orphan = node('orphan', {
      parentId: 'missing',
      containerQuery: { minWidth: 900 }
    });
    expect(filterContainerQueryNodes([root, orphan]).map(item => item.id)).toEqual(['root', 'orphan']);
  });
});
