/**
 * 组件循环引用单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  canReachDef,
  findOwningDef,
  formatCycleMessage,
  nestCycleMessage,
  wouldCreateCycle
} from './cycle';
import type { ComponentDef, ComponentLibrary } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';

function makeNode(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'frame',
    name: partial.name ?? partial.id,
    left: 0,
    top: 0,
    width: 100,
    height: 100,
    rotate: 0,
    opacity: 1,
    radius: 0,
    zIndex: 0,
    locked: false,
    hidden: false,
    parentId: null,
    groupId: null,
    style: {},
    props: {},
    ...partial
  } as ComponentSchema;
}

function makeDef(id: string, mainNodeId: string, name = id): ComponentDef {
  return {
    id,
    name,
    mainNodeId,
    setId: null,
    properties: [],
    createdAt: 1,
    updatedAt: 1,
    structureVersion: 1
  };
}

describe('component/cycle', () => {
  it('自嵌套成环', () => {
    const mainA = makeNode({ id: 'mainA' });
    const library: ComponentLibrary = { defs: [makeDef('da', 'mainA', 'A')], sets: [], tokens: [] };
    const resolve = () => [mainA];
    expect(wouldCreateCycle(library, 'da', 'da', resolve)).toBe(true);
  });

  it('A→B→A 互相引用成环；菱形不成环', () => {
    // A 主树含实例 B；B 主树含实例 A
    const mainA = makeNode({ id: 'mainA' });
    const instBInA = makeNode({ id: 'instB', parentId: 'mainA', componentId: 'db', zIndex: 1 });
    const mainB = makeNode({ id: 'mainB' });
    const instAInB = makeNode({ id: 'instA', parentId: 'mainB', componentId: 'da', zIndex: 1 });
    const library: ComponentLibrary = {
      defs: [makeDef('da', 'mainA', 'A'), makeDef('db', 'mainB', 'B')],
      sets: [],
      tokens: []
    };
    const pages: Record<string, ComponentSchema[]> = {
      da: [mainA, instBInA],
      db: [mainB, instAInB]
    };
    const resolve = (def: ComponentDef) => pages[def.id] ?? [];
    expect(wouldCreateCycle(library, 'da', 'db', resolve)).toBe(true);
    expect(formatCycleMessage(library, 'da', 'db', resolve)).toContain('A');

    // C 引用 A 与 B，A/B 互不引用 → 把 A 放进 C 不成环
    const mainC = makeNode({ id: 'mainC' });
    const library2: ComponentLibrary = {
      defs: [
        makeDef('da', 'mainA', 'A'),
        makeDef('db', 'mainB', 'B'),
        makeDef('dc', 'mainC', 'C')
      ],
      sets: [],
      tokens: []
    };
    const mainA2 = makeNode({ id: 'mainA' });
    const mainB2 = makeNode({ id: 'mainB' });
    const resolve2 = (def: ComponentDef) => {
      if (def.id === 'da') return [mainA2];
      if (def.id === 'db') return [mainB2];
      return [mainC];
    };
    expect(wouldCreateCycle(library2, 'dc', 'da', resolve2)).toBe(false);
    expect(canReachDef(library2, 'da', 'dc', resolve2)).toBe(false);
  });

  it('findOwningDef / nestCycleMessage', () => {
    const mainA = makeNode({ id: 'mainA' });
    const child = makeNode({ id: 'child', parentId: 'mainA' });
    const inst = makeNode({ id: 'inst', componentId: 'db' });
    const library: ComponentLibrary = {
      defs: [makeDef('da', 'mainA', 'A'), makeDef('db', 'mainB', 'B')],
      sets: [],
      tokens: []
    };
    const comps = [mainA, child, inst];
    expect(findOwningDef(library, comps, 'child')?.id).toBe('da');
    const mainB = makeNode({ id: 'mainB' });
    const resolve = (def: ComponentDef) => (def.id === 'da' ? [mainA, child] : [mainB]);
    // B 不引用 A → 把 B 放进 A 不成环
    expect(nestCycleMessage(library, comps, inst, 'child', resolve)).toBeNull();
    // B 主树含 A → 成环
    const instA = makeNode({ id: 'instA', parentId: 'mainB', componentId: 'da' });
    const resolve2 = (def: ComponentDef) => (def.id === 'da' ? [mainA] : [mainB, instA]);
    expect(nestCycleMessage(library, comps, inst, 'mainA', resolve2)).toMatch(/循环引用/);
  });
});
