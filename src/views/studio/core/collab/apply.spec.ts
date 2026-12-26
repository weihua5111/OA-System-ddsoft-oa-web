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
        style: { fill: { type: 'solid', color: '#fff', opacity: 1 } },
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

  // 20260929-chenweihua：与服务端 CollabApplier 的字段集对齐后，这里守住「null 即删除」的口径 ——
  // 少认一个键或把 null 当普通值写下去，都会让对端的删除/清空永远落不到本机。
  it('整值替换字段：null 删字段，普通键直接写', () => {
    const pages = [page()];
    pages[0].components[0].events = [{ id: 'e1' }] as unknown as NonNullable<StudioPage['components'][0]['events']>;
    applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { events: null, aspectLock: true, isMask: true } }));
    expect(pages[0].components[0].events).toBeUndefined();
    expect(pages[0].components[0].aspectLock).toBe(true);
    expect(pages[0].components[0].isMask).toBe(true);
    // 本来就没有该字段时删它不算一次改动
    expect(applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { events: null } })).type).toBe('noop');
  });

  // 元素超链接同样是整值替换字段：对端写一次要能落地，取消链接要能删掉。20261005-chenweihua
  it('元素超链接：整值写入与清空', () => {
    const pages = [page()];
    const link = {
      url: 'https://a.com',
      openType: 'modal',
      windowSizeType: 'custom',
      windowWidth: 800,
      windowHeight: 600,
      widthUnit: 'px',
      heightUnit: 'px'
    };
    expect(applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { link } })).type).toBe('mutated');
    expect(pages[0].components[0].link?.url).toBe('https://a.com');
    expect(applyCollabOp(pages, op('node.patch', { id: 'n1', fields: { link: null } })).type).toBe('mutated');
    expect(pages[0].components[0].link).toBeUndefined();
  });

  it('page.patch 页级事件 / 变量 / 预览', () => {
    const pages = [page()];
    applyCollabOp(
      pages,
      op('page.patch', {
        fields: {
          events: [{ id: 'pe1' }],
          variables: null,
          preview: { contentMode: 'fixed', layout: 'centered' }
        }
      })
    );
    expect(pages[0].events).toHaveLength(1);
    expect(pages[0].variables).toBeUndefined();
    expect(pages[0].preview?.layout).toBe('centered');
    applyCollabOp(pages, op('page.patch', { fields: { preview: null, events: [] } }));
    expect(pages[0].preview).toBeUndefined();
    expect(pages[0].events).toBeUndefined();
  });
});
