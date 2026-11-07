/**
 * tree.ts · 对齐树装配单测
 *
 * 20261106-chenweihua：后端 `/okr/goal/tree` 只下发平铺数组，装配完全在前端做，
 * 所以「少一个节点」这类问题不会有接口报错兜底，只能靠这几条断言守住。
 * 环与悬空两组用例是重点：真实数据里它们都出现过
 * （数据权限在内存里过滤 → 父可见性不等于子可见性；脏 cycleId →  parentId 互指）。
 */
import { describe, expect, it } from 'vitest';
import type { OkrObjective } from '@/types/api/okr';
import type { OkrObjectiveTreeNode } from '../tree';
import { TOP_PARENT_ID, buildObjectiveTree, collectSubtreeIds } from '../tree';

/** 只关心 id / parentId / sortOrder / title，其余字段给到类型要求的最小合法值 */
function makeObjective(id: string, overrides: Partial<OkrObjective> = {}): OkrObjective {
  return {
    id,
    cycleId: '1',
    parentId: TOP_PARENT_ID,
    objectiveNo: `O-${id}`,
    title: `目标${id}`,
    description: null,
    level: 1,
    ownerId: '100',
    ownerName: '张三',
    deptId: '200',
    weight: 50,
    progress: 0,
    status: 'active',
    objectiveType: 'committed',
    projectId: null,
    projectNo: null,
    isPublic: '1',
    attachJson: null,
    participantJson: null,
    ccJson: null,
    abandonReason: null,
    sortOrder: 0,
    createTime: '2026-01-01 00:00:00',
    updateTime: '2026-01-01 00:00:00',
    ...overrides
  };
}

/** 把树拍回「id:子id列表」，比逐层断言 children 好读，也便于比对整体形态 */
function shape(nodes: OkrObjectiveTreeNode[]): string {
  return nodes.map(node => `${node.id}(${shape(node.children)})`).join(',');
}

describe('buildObjectiveTree · 平铺转树', () => {
  it('空列表得到空树，不是 undefined', () => {
    expect(buildObjectiveTree([])).toEqual([]);
  });

  it('parentId=0 是根，子节点挂到父下', () => {
    const tree = buildObjectiveTree([
      makeObjective('A'),
      makeObjective('B', { parentId: 'A' }),
      makeObjective('C', { parentId: 'A' })
    ]);
    expect(shape(tree)).toBe('A(B(),C())');
  });

  it('三层深度按 parentId 逐层装配，层级不拍平', () => {
    const tree = buildObjectiveTree([
      makeObjective('A'),
      makeObjective('B', { parentId: 'A' }),
      makeObjective('C', { parentId: 'B' })
    ]);
    expect(shape(tree)).toBe('A(B(C()))');
  });

  it('子节点排在父节点之前也能装配（Map 先建全量再挂边）', () => {
    const tree = buildObjectiveTree([
      makeObjective('C', { parentId: 'B' }),
      makeObjective('B', { parentId: 'A' }),
      makeObjective('A')
    ]);
    expect(shape(tree)).toBe('A(B(C()))');
  });

  it('每个节点实体字段原样保留，只多一个 children', () => {
    const tree = buildObjectiveTree([makeObjective('A', { title: '提升营收', weight: 60 })]);
    expect(tree[0]?.title).toBe('提升营收');
    expect(tree[0]?.weight).toBe(60);
    expect(tree[0]?.children).toEqual([]);
  });

  it('不修改入参列表（装配用副本，避免污染 store 里的原始行）', () => {
    const list = [makeObjective('A'), makeObjective('B', { parentId: 'A' })];
    buildObjectiveTree(list);
    expect(list).toHaveLength(2);
    expect(list[0]).not.toHaveProperty('children');
  });
});

describe('buildObjectiveTree · 悬空与异常数据', () => {
  it('父不在结果集里的悬空节点提升为根，一个都不丢', () => {
    const tree = buildObjectiveTree([makeObjective('B', { parentId: 'A' }), makeObjective('C', { parentId: 'B' })]);
    expect(shape(tree)).toBe('B(C())');
  });

  it('parentId 为空串时按顶层处理（后端历史数据存在空串）', () => {
    const tree = buildObjectiveTree([makeObjective('A', { parentId: '' })]);
    expect(shape(tree)).toBe('A()');
  });

  it('自己指自己的节点提升为根，不会把自己挂到自己下面', () => {
    const tree = buildObjectiveTree([makeObjective('A', { parentId: 'A' })]);
    expect(shape(tree)).toBe('A()');
  });

  it('重复 id 只保留第一条，不会渲染出两个同名节点', () => {
    const tree = buildObjectiveTree([makeObjective('A', { title: '第一条' }), makeObjective('A', { title: '第二条' })]);
    expect(tree).toHaveLength(1);
    expect(tree[0]?.title).toBe('第一条');
  });

  it('互指成环（A↔B）断开环边后全部可见，且递归不会栈溢出', () => {
    const tree = buildObjectiveTree([makeObjective('A', { parentId: 'B' }), makeObjective('B', { parentId: 'A' })]);
    const flat = flattenIds(tree);
    expect(flat).toHaveLength(2);
    expect(new Set(flat).size).toBe(2);
  });

  it('三节点环（A→B→C→A）同样只留一条断边，不重复出现', () => {
    const tree = buildObjectiveTree([
      makeObjective('A', { parentId: 'B' }),
      makeObjective('B', { parentId: 'C' }),
      makeObjective('C', { parentId: 'A' })
    ]);
    const flat = flattenIds(tree);
    expect(flat.sort()).toEqual(['A', 'B', 'C']);
  });

  it('环不吞掉挂在环外的正常子树', () => {
    const tree = buildObjectiveTree([
      makeObjective('A', { parentId: 'B' }),
      makeObjective('B', { parentId: 'A' }),
      makeObjective('R'),
      makeObjective('X', { parentId: 'R' })
    ]);
    const flat = flattenIds(tree);
    expect(flat.sort()).toEqual(['A', 'B', 'R', 'X']);
  });
});

describe('buildObjectiveTree · 同级排序', () => {
  it('先按 sortOrder 升序', () => {
    const tree = buildObjectiveTree([
      makeObjective('A'),
      makeObjective('B', { parentId: 'A', sortOrder: 2 }),
      makeObjective('C', { parentId: 'A', sortOrder: 1 })
    ]);
    expect(tree[0]?.children.map(node => node.id)).toEqual(['C', 'B']);
  });

  it('sortOrder 相同再按标题，保证刷新前后顺序稳定', () => {
    const tree = buildObjectiveTree([
      makeObjective('A'),
      makeObjective('B', { parentId: 'A', title: '乙' }),
      makeObjective('C', { parentId: 'A', title: '甲' })
    ]);
    expect(tree[0]?.children.map(node => node.title)).toEqual(['甲', '乙']);
  });

  it('排序递归到每一层，不只是根层', () => {
    const tree = buildObjectiveTree([
      makeObjective('R', { sortOrder: 2 }),
      makeObjective('Q', { sortOrder: 1 }),
      makeObjective('Q1', { parentId: 'Q', sortOrder: 9 }),
      makeObjective('Q2', { parentId: 'Q', sortOrder: 3 })
    ]);
    expect(tree.map(node => node.id)).toEqual(['Q', 'R']);
    expect(tree[0]?.children.map(node => node.id)).toEqual(['Q2', 'Q1']);
  });
});

describe('collectSubtreeIds', () => {
  it('包含自身与全部后代，不含兄弟', () => {
    const tree = buildObjectiveTree([
      makeObjective('A'),
      makeObjective('B', { parentId: 'A' }),
      makeObjective('C', { parentId: 'B' }),
      makeObjective('D', { parentId: 'A' }),
      makeObjective('E')
    ]);
    const nodeA = tree.find(node => node.id === 'A');
    if (!nodeA) throw new Error('装配结果里必须有 A，否则这条用例没有意义');
    expect([...collectSubtreeIds(nodeA).values()].sort()).toEqual(['A', 'B', 'C', 'D']);
  });

  it('叶子节点只含自身（改对齐时只排除自己一条）', () => {
    const tree = buildObjectiveTree([makeObjective('A'), makeObjective('B', { parentId: 'A' })]);
    const leaf = tree[0]?.children[0];
    if (!leaf) throw new Error('装配结果里必须有 B，否则这条用例没有意义');
    expect([...collectSubtreeIds(leaf)]).toEqual(['B']);
  });
});

/** 深度优先收集 id，用于「节点没丢、也没重复」这类整体断言 */
function flattenIds(nodes: OkrObjectiveTreeNode[]): string[] {
  const out: string[] = [];
  const walk = (list: OkrObjectiveTreeNode[]): void => {
    list.forEach(node => {
      out.push(node.id);
      walk(node.children);
    });
  };
  walk(nodes);
  return out;
}
