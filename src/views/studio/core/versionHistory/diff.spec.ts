/**
 * 版本结构 diff 单测。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioPage } from '../../types';
import type { PageVersionSlice } from './persist';
import {
  VERSION_DIFF_LIST_CAP,
  diffHighlightNodeIds,
  diffVersionSlices,
  formatDiffCounts,
  formatDiffItem
} from './diff';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: 'n',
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

function page(id: string, components: ComponentSchema[], name = id): StudioPage {
  return {
    id,
    canvasId: 'cv',
    name,
    sortOrder: 0,
    components,
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  };
}

function slice(id: string, components: ComponentSchema[]): PageVersionSlice {
  return {
    id,
    components,
    comments: [],
    guides: [],
    background: null,
    view: { x: 0, y: 0, zoom: 1 }
  };
}

describe('versionHistory/diff', () => {
  it('无差异', () => {
    const n = node({ id: 'a', left: 1 });
    const summary = diffVersionSlices([page('p1', [n])], [slice('p1', [n])]);
    expect(formatDiffCounts(summary.counts)).toBe('与当前相同');
    expect(summary.items).toHaveLength(0);
  });

  it('页增删与节点增删改', () => {
    const base = slice('p1', [node({ id: 'a', left: 0 }), node({ id: 'b', left: 0 })]);
    const current = [
      page('p1', [node({ id: 'a', left: 5, name: '改名' }), node({ id: 'c', left: 0 })], '首页'),
      page('p2', [], '新页')
    ];
    const summary = diffVersionSlices(current, [base, slice('gone', [])]);
    expect(summary.counts.pagesAdded).toBe(1);
    expect(summary.counts.pagesRemoved).toBe(1);
    expect(summary.counts.nodesAdded).toBe(1);
    expect(summary.counts.nodesRemoved).toBe(1);
    expect(summary.counts.nodesChanged).toBe(1);
    expect(summary.items.some(item => item.kind === 'node-changed' && item.changes?.includes('位置'))).toBe(
      true
    );
    expect(summary.items.some(item => item.kind === 'node-changed' && item.changes?.includes('名称'))).toBe(
      true
    );
  });

  it('画板背景变更', () => {
    const base: PageVersionSlice = {
      ...slice('p1', []),
      background: { type: 'solid', color: '#fff' }
    };
    const current = page('p1', []);
    current.background = { type: 'solid', color: '#000' };
    const summary = diffVersionSlices([current], [base]);
    expect(summary.counts.backgroundsChanged).toBe(1);
    expect(summary.counts.nodesChanged).toBe(0);
    expect(summary.items[0]?.kind).toBe('page-background');
  });

  it('列表封顶并标记 truncated', () => {
    const components = Array.from({ length: VERSION_DIFF_LIST_CAP + 20 }, (_, i) =>
      node({ id: `n${i}` })
    );
    const summary = diffVersionSlices([page('p1', components)], [slice('p1', [])]);
    expect(summary.counts.nodesAdded).toBe(VERSION_DIFF_LIST_CAP + 20);
    expect(summary.items).toHaveLength(VERSION_DIFF_LIST_CAP);
    expect(summary.totalItems).toBe(VERSION_DIFF_LIST_CAP + 20);
    expect(summary.truncated).toBe(true);
  });

  it('diffHighlightNodeIds 只取当前页增改节点', () => {
    const summary = diffVersionSlices(
      [
        page('p1', [node({ id: 'a', left: 1 }), node({ id: 'b' })], '首页'),
        page('p2', [node({ id: 'c' })], '二')
      ],
      [slice('p1', [node({ id: 'a', left: 0 })])]
    );
    expect(diffHighlightNodeIds(summary, 'p1').sort()).toEqual(['a', 'b']);
    expect(diffHighlightNodeIds(summary, 'p2')).toEqual([]);
  });

  it('formatDiffItem 可读', () => {
    expect(
      formatDiffItem({
        kind: 'node-changed',
        pageId: 'p',
        pageName: '首页',
        nodeId: 'n',
        nodeName: '矩形',
        changes: ['位置', '样式']
      })
    ).toBe('~ [首页] 矩形（位置、样式）');
  });
});
