/**
 * 变体解析 / Token 解析 / 路径单测（M10 二期）。
 * 20260919-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { pathFromRoot } from '../component/model';
import { buildComponentSet, parseVariantName, resolveVariantDef } from '../component/variant';
import { builtinTokenCollection } from '../token/builtin';
import { clearTokenCache, resolveToken } from '../token/resolve';
import type { ComponentDef, ComponentLibrary } from '../../types/component';

function makeNode(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 40,
    height: 20,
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

describe('parseVariantName', () => {
  it('拆基名与轴', () => {
    expect(parseVariantName('Button/Size=M, State=Hover')).toEqual({
      base: 'Button',
      axes: { Size: 'M', State: 'Hover' }
    });
  });

  it('无轴返回空', () => {
    expect(parseVariantName('Card')).toEqual({ base: 'Card', axes: {} });
  });
});

describe('resolveVariantDef', () => {
  it('按轴命中集合成员', () => {
    const a: ComponentDef = {
      id: 'd1',
      name: 'Btn/Size=S',
      mainNodeId: 'm1',
      setId: 's1',
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const b: ComponentDef = {
      id: 'd2',
      name: 'Btn/Size=L',
      mainNodeId: 'm2',
      setId: 's1',
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const library: ComponentLibrary = {
      defs: [a, b],
      sets: [buildComponentSet('s1', 'Btn', [a, b])],
      tokens: []
    };
    expect(resolveVariantDef(library, a, { Size: 'L' }).id).toBe('d2');
    expect(resolveVariantDef(library, a, { Size: 'S' }).id).toBe('d1');
  });
});

describe('pathFromRoot', () => {
  it('根到孙路径', () => {
    const nodes = [
      makeNode({ id: 'r' }),
      makeNode({ id: 'a', parentId: 'r', zIndex: 1 }),
      makeNode({ id: 'b', parentId: 'r', zIndex: 2 }),
      makeNode({ id: 'c', parentId: 'a', zIndex: 1 })
    ];
    expect(pathFromRoot(nodes, 'r', 'r')).toBe('');
    expect(pathFromRoot(nodes, 'r', 'a')).toBe('0');
    expect(pathFromRoot(nodes, 'r', 'b')).toBe('1');
    expect(pathFromRoot(nodes, 'r', 'c')).toBe('0/0');
  });

  it('隐藏兄弟仍占路径位', () => {
    const nodes = [
      makeNode({ id: 'r' }),
      makeNode({ id: 'hid', parentId: 'r', zIndex: 1, hidden: true }),
      makeNode({ id: 'vis', parentId: 'r', zIndex: 2 })
    ];
    expect(pathFromRoot(nodes, 'r', 'vis')).toBe('1');
  });
});

describe('resolveToken', () => {
  beforeEach(() => clearTokenCache());

  it('字面量与别名', () => {
    const col = builtinTokenCollection();
    col.tokens.push({
      id: 'tok_alias',
      name: 'color/alias',
      type: 'color',
      values: {
        light: { kind: 'alias', tokenId: 'tok_accent' },
        dark: { kind: 'alias', tokenId: 'tok_accent' }
      }
    });
    expect(resolveToken([col], 'tok_accent', 'light')).toBe('#0d99ff');
    expect(resolveToken([col], 'tok_alias', 'light')).toBe('#0d99ff');
  });

  it('循环引用返回 null', () => {
    const col = builtinTokenCollection();
    col.tokens.push(
      {
        id: 'tok_a',
        name: 'a',
        type: 'color',
        values: { light: { kind: 'alias', tokenId: 'tok_b' }, dark: { kind: 'literal', value: '#000' } }
      },
      {
        id: 'tok_b',
        name: 'b',
        type: 'color',
        values: { light: { kind: 'alias', tokenId: 'tok_a' }, dark: { kind: 'literal', value: '#000' } }
      }
    );
    expect(resolveToken([col], 'tok_a', 'light')).toBeNull();
  });
});
