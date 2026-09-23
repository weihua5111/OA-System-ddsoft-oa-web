/**
 * 操作应用：同字段后写、删除后拒绝修改、增页。
 * 20260920-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { StudioPage } from '../../types';
import { type CollabOp, applyCollabOp } from './apply';

function page(): StudioPage {
  return {
    id: 'p1',
    canvasId: 'c1',
    name: '页',
    sortOrder: 0,
    components: [
      {
        id: 'n1',
        type: 'rect',
        left: 0,
        top: 0,
        width: 10,
        height: 10,
        rotate: 0,
        name: 'n1',
        zIndex: 1,
        locked: false,
        hidden: false,
        groupId: null,
        parentId: null,
        style: { fill: '#fff' },
        radius: 0,
        opacity: 1,
        props: {}
      }
    ],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  };
}

function op(kind: string, payload: Record<string, unknown>, pageId = 'p1'): CollabOp {
  return { clientOpId: 'c1', baseSeq: 1, pageId, kind, payload };
}

describe('collab/apply', () => {
  it('不同字段都保留', () => {
    const pages = [page()];
    applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { left: 4 } }));
    applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { top: 9, style: { fill: '#000' } } }));
    expect(pages[0].components[0].left).toBe(4);
    expect(pages[0].components[0].top).toBe(9);
    expect(pages[0].components[0].style.fill).toBe('#000');
  });

  it('删除后的修改拒绝', () => {
    const pages = [page()];
    applyCollabOp(pages, op('node.delete', { ids: ['n1'] }));
    const outcome = applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { left: 3 } }));
    expect(outcome.type).toBe('reject');
    expect(pages[0].components).toHaveLength(0);
  });

  it('表格格子整表写入', () => {
    const pages = [page()];
    const cells = [
      ['甲', '乙'],
      ['丙', '丁']
    ];
    applyCollabOp(
      pages,
      op('node.patch', { id: 'n1', fields: { cells, props: { merges: [{ r: 0, c: 0, rs: 1, cs: 2 }] } } })
    );
    expect(pages[0].components[0].cells).toEqual(cells);
    expect(pages[0].components[0].props?.merges).toEqual([{ r: 0, c: 0, rs: 1, cs: 2 }]);
    cells[0][0] = '改过报文';
    expect(pages[0].components[0].cells?.[0]?.[0]).toBe('甲');
    const bad = applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { cells: '坏' } }));
    expect(bad.type).toBe('noop');
    expect(pages[0].components[0].cells).toEqual([
      ['甲', '乙'],
      ['丙', '丁']
    ]);
    applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { cells: [['a', 1], ['b']] } }));
    expect(pages[0].components[0].cells).toEqual([
      ['a', '1'],
      ['b', '']
    ]);
    const created = applyCollabOp(
      pages,
      op('node.upsert', { node: { id: 'n2', type: 'table', cells: [['甲', { a: 1 }], ['乙']] } })
    );
    expect(created.type).toBe('mutated');
    expect(pages[0].components[1].cells).toEqual([
      ['甲', '[object Object]'],
      ['乙', '']
    ]);
  });

  it('新建页交给调用方挂树', () => {
    const pages = [page()];
    const outcome = applyCollabOp(
      pages,
      op('page.upsert', { page: { id: 'p2', name: '二', components: [], comments: [], guides: [] } }, '')
    );
    expect(outcome.type).toBe('add-page');
  });

  it('page.patch breakpoints 后孤儿画板 rematch', () => {
    const pages = [page()];
    pages[0].components[0] = {
      ...pages[0].components[0],
      type: 'frame',
      width: 390,
      height: 800,
      responsive: { groupId: 'g1', breakpointId: 'bp_gone' }
    };
    applyCollabOp(
      pages,
      op('page.patch', {
        fields: {
          breakpoints: [
            { id: 'bp_mobile', name: 'Mobile', minWidth: 0, width: 390 },
            { id: 'bp_desktop', name: 'Desktop', minWidth: 1280, width: 1440 }
          ]
        }
      })
    );
    expect(pages[0].components[0].responsive?.breakpointId).toBe('bp_mobile');
  });
});
