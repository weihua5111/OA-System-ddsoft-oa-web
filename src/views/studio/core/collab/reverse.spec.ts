/**
 * 撤销差分 → 协作操作。
 * 20260920-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types';
import { reverseCollabOps } from './reverse';

function node(id: string, left = 0): ComponentSchema {
  return {
    id,
    type: 'rect',
    left,
    top: 0,
    width: 40,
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

describe('reverseCollabOps', () => {
  it('删节点发 node.delete，不发整页 components', () => {
    const from = {
      components: [node('a'), node('b')],
      background: null,
      guides: []
    };
    const to = {
      components: [node('a')],
      background: null,
      guides: []
    };
    const ops = reverseCollabOps(from, to);
    expect(ops).toEqual([{ kind: 'node.delete', payload: { ids: ['b'] } }]);
    expect(ops.some(op => op.kind === 'page.patch' && 'components' in ((op.payload.fields as object) ?? {}))).toBe(
      false
    );
  });

  it('增节点发 node.upsert', () => {
    const added = node('c', 10);
    const ops = reverseCollabOps(
      { components: [node('a')], background: null, guides: [] },
      { components: [node('a'), added], background: null, guides: [] }
    );
    expect(ops).toHaveLength(1);
    expect(ops[0]?.kind).toBe('node.upsert');
    expect((ops[0]?.payload.node as ComponentSchema).id).toBe('c');
  });

  it('改节点用删后插，背景/参考线走 page.patch 字段', () => {
    const ops = reverseCollabOps(
      {
        components: [node('a', 0)],
        background: { type: 'solid', color: '#fff' },
        guides: [{ id: 'g1', axis: 'x', position: 10 }]
      },
      {
        components: [node('a', 20)],
        background: { type: 'solid', color: '#000' },
        guides: [{ id: 'g2', axis: 'y', position: 30 }]
      }
    );
    expect(ops.filter(op => op.kind === 'node.delete')).toHaveLength(1);
    expect(ops.filter(op => op.kind === 'node.upsert')).toHaveLength(1);
    const pagePatches = ops.filter(op => op.kind === 'page.patch');
    expect(pagePatches.length).toBeGreaterThanOrEqual(1);
    for (const op of pagePatches) {
      const fields = op.payload.fields as Record<string, unknown>;
      expect(fields).not.toHaveProperty('components');
    }
  });

  it('评论按钉 upsert/delete', () => {
    const ops = reverseCollabOps(
      {
        components: [],
        background: null,
        guides: [],
        comments: [
          {
            id: 'p1',
            x: 1,
            y: 1,
            pageId: 'pg1',
            authorId: 'u',
            authorName: 'u',
            authorColor: '#1677ff',
            parentId: null,
            content: '旧',
            resolved: false,
            createdAt: 1
          },
          {
            id: 'p2',
            x: 2,
            y: 2,
            pageId: 'pg1',
            authorId: 'u',
            authorName: 'u',
            authorColor: '#1677ff',
            parentId: null,
            content: '删',
            resolved: false,
            createdAt: 1
          }
        ]
      },
      {
        components: [],
        background: null,
        guides: [],
        comments: [
          {
            id: 'p1',
            x: 1,
            y: 1,
            pageId: 'pg1',
            authorId: 'u',
            authorName: 'u',
            authorColor: '#1677ff',
            parentId: null,
            content: '新',
            resolved: false,
            createdAt: 1
          },
          {
            id: 'p3',
            x: 3,
            y: 3,
            pageId: 'pg1',
            authorId: 'u',
            authorName: 'u',
            authorColor: '#1677ff',
            parentId: null,
            content: '加',
            resolved: false,
            createdAt: 1
          }
        ]
      }
    );
    expect(ops.some(op => op.kind === 'comment.delete' && op.payload.id === 'p2')).toBe(true);
    expect(ops.filter(op => op.kind === 'comment.upsert')).toHaveLength(2);
  });
});
