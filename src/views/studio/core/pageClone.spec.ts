/**
 * 整页克隆纯函数单测：id 重映射、父子/分组/连线/布尔来源/响应式组、事件目标改写边界。
 * 20261216-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioEvent } from '../types';
import { clonePageEvents, clonePageNodes, remapEventTargets } from './pageClone';

/** 布尔结果节点：boolFrom 只挂在 VectorNode 上，ComponentSchema 没有该字段（与 core/clipboard 同一口径） */
type VectorSeed = ComponentSchema & { boolFrom?: { op: string; nodeIds: string[] } };

function makeNode(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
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

describe('core/pageClone', () => {
  it('clonePageNodes 换 id、保顺序、父子关系跟到新副本', () => {
    const parent = makeNode({ id: 'frm_1', width: 100, height: 100 });
    const child = makeNode({ id: 'txt_1', parentId: 'frm_1' });
    const { nodes, idMap } = clonePageNodes([parent, child]);

    expect(nodes.map(item => item.id)).toEqual([idMap.get('frm_1'), idMap.get('txt_1')]);
    expect(idMap.get('frm_1')).not.toBe('frm_1');
    expect(nodes[1].parentId).toBe(idMap.get('frm_1'));
  });

  it('clonePageNodes 不改源对象；同组副本仍同组、跨组不复用', () => {
    const a = makeNode({ id: 'n_a', groupId: 'gp_1' });
    const b = makeNode({ id: 'n_b', groupId: 'gp_1' });
    const c = makeNode({ id: 'n_c', groupId: 'gp_2' });
    const { nodes } = clonePageNodes([a, b, c]);

    expect(a.groupId).toBe('gp_1');
    expect(c.groupId).toBe('gp_2');
    expect(nodes[0].groupId).toBe(nodes[1].groupId);
    expect(nodes[0].groupId).not.toBe('gp_1');
    expect(nodes[2].groupId).not.toBe(nodes[0].groupId);
  });

  it('连线端点只改批内 id；批外端点退化为自由端点（删 id 留坐标）', () => {
    const anchor = makeNode({ id: 'n_anchor' });
    const edge = makeNode({
      id: 'vec_1',
      type: 'vector',
      from: { id: 'n_anchor', x: 1, y: 2 },
      to: { id: 'n_gone', x: 3, y: 4 }
    });
    const { nodes, idMap } = clonePageNodes([anchor, edge]);
    const cloned = nodes[1];

    expect(cloned.from?.id).toBe(idMap.get('n_anchor'));
    expect(cloned.from?.x).toBe(1);
    expect(cloned.to?.id).toBeUndefined();
    expect(cloned.to?.x).toBe(3);
  });

  it('boolFrom 来源节点改写到副本；响应式画板组重新成组且不与源页共组', () => {
    const src = makeNode({ id: 'n_src' });
    const vector: VectorSeed = {
      ...makeNode({ id: 'vec_2', type: 'vector' }),
      boolFrom: { op: 'and', nodeIds: ['n_src'] }
    };
    const frameA = makeNode({ id: 'frm_a', responsive: { groupId: 'rsg_old', breakpointId: 'bp_md' } });
    const frameB = makeNode({ id: 'frm_b', responsive: { groupId: 'rsg_old', breakpointId: 'bp_sm' } });
    const { nodes, idMap } = clonePageNodes([src, vector, frameA, frameB]);
    const vectorClone = nodes.find(item => item.id === idMap.get('vec_2')) as VectorSeed | undefined;
    const frameAClone = nodes.find(item => item.id === idMap.get('frm_a'));
    const frameBClone = nodes.find(item => item.id === idMap.get('frm_b'));

    expect(vectorClone?.boolFrom?.nodeIds).toEqual([idMap.get('n_src')]);
    expect(frameAClone?.responsive?.groupId).not.toBe('rsg_old');
    // breakpointId 是项目级断点引用，副本继续挂原断点；只重新成组
    expect(frameAClone?.responsive?.breakpointId).toBe('bp_md');
    expect(frameBClone?.responsive?.groupId).toBe(frameAClone?.responsive?.groupId);
  });

  it('节点级事件目标改写到副本，非本批目标（页面 id）原样保留', () => {
    const btn = makeNode({
      id: 'n_btn',
      events: [
        {
          id: 'ev_1',
          trigger: 'click',
          actions: [
            { type: 'setText', targetId: 'n_txt', params: { text: 'hi' } },
            { type: 'navigate', targetId: 'page_other' }
          ]
        }
      ]
    });
    const txt = makeNode({ id: 'n_txt' });
    const { nodes, idMap } = clonePageNodes([btn, txt]);
    const actions = nodes[0].events?.[0].actions;

    expect(actions?.[0].targetId).toBe(idMap.get('n_txt'));
    expect(actions?.[1].targetId).toBe('page_other');
  });

  it('条件分支里的动作目标同样改写', () => {
    const events: StudioEvent[] = [
      {
        id: 'ev_cond',
        trigger: 'click',
        actions: [
          {
            type: 'conditional',
            conditions: [
              {
                clauses: [{ expression: 'count > 0' }],
                actions: [{ type: 'showHide', targetId: 'n_a', mode: 'show' }]
              },
              { clauses: [{ expression: '' }], actions: [{ type: 'showHide', targetId: 'n_out', mode: 'hide' }] }
            ]
          }
        ]
      }
    ];
    const idMap = new Map([['n_a', 'n_a_new']]);
    remapEventTargets(events, idMap);
    const branches = events[0].actions[0].conditions ?? [];

    expect(branches[0].actions[0].targetId).toBe('n_a_new');
    expect(branches[1].actions[0].targetId).toBe('n_out');
  });

  it('clonePageEvents 深拷贝并换事件 id，不动源事件', () => {
    const source: StudioEvent[] = [
      { id: 'ev_1', trigger: 'click', actions: [{ type: 'showHide', targetId: 'n_a', mode: 'show' }] }
    ];
    const idMap = new Map([['n_a', 'n_a_new']]);
    const cloned = clonePageEvents(source, idMap);

    expect(cloned).toHaveLength(1);
    expect(cloned[0].id).not.toBe('ev_1');
    expect(cloned[0].actions[0].targetId).toBe('n_a_new');
    expect(source[0].id).toBe('ev_1');
    expect(source[0].actions[0].targetId).toBe('n_a');
  });

  it('clonePageEvents 空输入返回空数组', () => {
    expect(clonePageEvents(undefined, new Map())).toEqual([]);
    expect(clonePageEvents([], new Map())).toEqual([]);
  });
});
