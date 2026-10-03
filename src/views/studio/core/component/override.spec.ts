/**
 * 实例 override 写路径单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentDef, ComponentLibrary } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';
import { clearExpandCache, expandInstance } from './expand';
import {
  clearOverrideFields,
  clearOverridePath,
  instanceHasOverrides,
  mergeInstanceOverride,
  pathHasOverrides,
  resolveOverrideWriteTarget
} from './override';
import { pathFromVirtualId, virtualNodeId } from './model';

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

function makeLibrary(defs: ComponentDef[]): ComponentLibrary {
  return { defs, sets: [], tokens: [] };
}

describe('pathFromVirtualId / resolveOverrideWriteTarget', () => {
  it('拆虚子路径', () => {
    expect(pathFromVirtualId('inst')).toEqual({ instanceId: 'inst', path: '' });
    expect(pathFromVirtualId('inst::0/1')).toEqual({ instanceId: 'inst', path: '0/1' });
    expect(virtualNodeId('inst', '0')).toBe('inst::0');
  });

  it('解析写入目标：虚子 / 实例根 / 普通', () => {
    const shell = makeNode({ id: 'inst', componentId: 'd1', overrides: {} });
    const plain = makeNode({ id: 'box' });
    const page = [shell, plain];
    expect(resolveOverrideWriteTarget('inst::0', page)).toEqual({
      kind: 'override',
      instance: shell,
      path: '0'
    });
    expect(resolveOverrideWriteTarget('inst', page)).toEqual({
      kind: 'override',
      instance: shell,
      path: ''
    });
    expect(resolveOverrideWriteTarget('box', page)).toEqual({ kind: 'plain', node: plain });
    expect(resolveOverrideWriteTarget('missing', page)).toBeNull();
  });
});

describe('mergeInstanceOverride', () => {
  it('非实例返回 false', () => {
    const n = makeNode({ id: 'a' });
    expect(mergeInstanceOverride(n, '', { opacity: 0.5 })).toBe(false);
    expect(n.overrides).toBeUndefined();
  });

  it('根路径写入 style/opacity，二次合并 style', () => {
    const inst = makeNode({ id: 'inst', componentId: 'd1', overrides: {} });
    expect(mergeInstanceOverride(inst, '', { opacity: 0.4, style: { fill: { type: 'solid', color: '#f00' } } })).toBe(
      true
    );
    expect(inst.overrides?.['']).toMatchObject({ opacity: 0.4 });
    expect((inst.overrides?.['']?.style as { fill: { color: string } }).fill.color).toBe('#f00');

    mergeInstanceOverride(inst, '', { style: { opacity: 0.8 } });
    const st = inst.overrides?.['']?.style as Record<string, unknown>;
    expect(st.fill).toEqual({ type: 'solid', color: '#f00' });
    expect(st.opacity).toBe(0.8);
  });

  it('clearOverridePath / clearOverrideFields / instanceHasOverrides', () => {
    const inst = makeNode({
      id: 'inst',
      componentId: 'd1',
      overrides: {
        '': { opacity: 0.2, style: { fill: { type: 'solid', color: '#0f0' }, stroke: { color: '#000' } } },
        '0': { opacity: 0.5 }
      }
    });
    expect(instanceHasOverrides(inst)).toBe(true);
    expect(pathHasOverrides(inst, '0')).toBe(true);
    expect(clearOverrideFields(inst, '', ['style'], ['fill'])).toBe(true);
    expect((inst.overrides?.['']?.style as Record<string, unknown>).stroke).toEqual({ color: '#000' });
    expect((inst.overrides?.['']?.style as Record<string, unknown>).fill).toBeUndefined();
    expect(clearOverridePath(inst, '0')).toBe(true);
    expect(pathHasOverrides(inst, '0')).toBe(false);
  });
});

describe('override → expand 闭环', () => {
  it('实例改色进入 overrides 后展开命中；复位后回主', () => {
    clearExpandCache();
    const main = [
      makeNode({
        id: 'main',
        left: 0,
        top: 0,
        width: 80,
        height: 40,
        style: { fill: { type: 'solid', color: '#fff' } },
        opacity: 1
      })
    ];
    const def: ComponentDef = {
      id: 'd1',
      name: 'Card',
      mainNodeId: 'main',
      setId: null,
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const library = makeLibrary([def]);
    const instance = makeNode({
      id: 'inst',
      left: 10,
      top: 20,
      width: 80,
      height: 40,
      componentId: 'd1',
      overrides: {}
    });

    const before = expandInstance(instance, library, main);
    expect((before.nodes[0]!.style as { fill: { color: string } }).fill.color).toBe('#fff');

    mergeInstanceOverride(instance, '', {
      style: { fill: { type: 'solid', color: '#0f0' } },
      opacity: 0.6
    });
    clearExpandCache();
    const after = expandInstance(instance, library, main);
    expect((after.nodes[0]!.style as { fill: { color: string } }).fill.color).toBe('#0f0');
    expect(after.nodes[0]!.opacity).toBe(0.6);

    instance.overrides = {};
    clearExpandCache();
    const reset = expandInstance(instance, library, main);
    expect((reset.nodes[0]!.style as { fill: { color: string } }).fill.color).toBe('#fff');
    expect(reset.nodes[0]!.opacity).toBe(1);
  });

  it('虚子路径 override 叠到对应层', () => {
    clearExpandCache();
    const main = [
      makeNode({ id: 'main', left: 0, top: 0, width: 100, height: 100 }),
      makeNode({
        id: 'child',
        parentId: 'main',
        left: 10,
        top: 10,
        width: 40,
        height: 40,
        style: { fill: { type: 'solid', color: '#aaa' } },
        zIndex: 0
      })
    ];
    const def: ComponentDef = {
      id: 'd1',
      name: 'Card',
      mainNodeId: 'main',
      setId: null,
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const library = makeLibrary([def]);
    const instance = makeNode({
      id: 'inst',
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      componentId: 'd1',
      overrides: {}
    });
    mergeInstanceOverride(instance, '0', { style: { fill: { type: 'solid', color: '#f0f' } } });
    const result = expandInstance(instance, library, main);
    const child = result.nodes.find(n => n.id === virtualNodeId('inst', '0'));
    expect(child).toBeTruthy();
    expect((child!.style as { fill: { color: string } }).fill.color).toBe('#f0f');
  });
});
