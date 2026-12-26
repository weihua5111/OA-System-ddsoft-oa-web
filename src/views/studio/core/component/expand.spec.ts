/**
 * 组件展开 / 操作单测（文档 07 §3 / M10）。
 * 20260919-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentDef, ComponentLibrary } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';
import { buildDisplayComponents, clearExpandCache, expandInstance, materializeDetach } from './expand';
import { buildInstanceShell, createComponentDef, resolveComponentRoot } from './ops';
import { overridesHash, virtualNodeId } from './model';

function makeNode(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 100,
    height: 50,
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

function makeLibrary(defs: ComponentDef[]): ComponentLibrary {
  return { defs, sets: [], tokens: [] };
}

describe('resolveComponentRoot', () => {
  it('单选即根', () => {
    const nodes = [makeNode({ id: 'a' })];
    expect(resolveComponentRoot(nodes, ['a'])).toBe('a');
  });

  it('多选须同一子树', () => {
    const nodes = [
      makeNode({ id: 'p', width: 200, height: 100 }),
      makeNode({ id: 'c1', parentId: 'p', zIndex: 1, width: 40, height: 20 }),
      makeNode({ id: 'c2', parentId: 'p', zIndex: 2, width: 40, height: 20 })
    ];
    expect(resolveComponentRoot(nodes, ['p', 'c1', 'c2'])).toBe('p');
    expect(resolveComponentRoot(nodes, ['c1', 'c2'])).toBeNull();
  });
});

describe('expandInstance', () => {
  beforeEach(() => clearExpandCache());

  it('平移主树到实例位置并生成虚拟子', () => {
    const main = [
      makeNode({ id: 'main', left: 10, top: 20, width: 200, height: 80 }),
      makeNode({ id: 'child', parentId: 'main', left: 30, top: 40, width: 40, height: 20, zIndex: 1 })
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
    const instance = makeNode({
      id: 'inst',
      left: 100,
      top: 200,
      width: 200,
      height: 80,
      componentId: 'd1',
      overrides: {}
    });
    const result = expandInstance(instance, makeLibrary([def]), main);
    expect(result.nodes).toHaveLength(2);
    const root = result.nodes.find(n => n.id === 'inst');
    const child = result.nodes.find(n => n.id === virtualNodeId('inst', '0'));
    expect(root?.left).toBe(100);
    expect(root?.top).toBe(200);
    expect(child?.left).toBe(120); // 30 + (100-10)
    expect(child?.top).toBe(220); // 40 + (200-20)
    expect(child?.parentId).toBe('inst');
  });

  it('override 叠样式；路径失效记入 dropped', () => {
    const main = [makeNode({ id: 'main', left: 0, top: 0, width: 50, height: 50, opacity: 1 })];
    const def: ComponentDef = {
      id: 'd1',
      name: 'A',
      mainNodeId: 'main',
      setId: null,
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const instance = makeNode({
      id: 'inst',
      left: 0,
      top: 0,
      width: 50,
      height: 50,
      componentId: 'd1',
      overrides: {
        '': { opacity: 0.5 },
        '9/9': { opacity: 0.1 }
      }
    });
    const result = expandInstance(instance, makeLibrary([def]), main);
    expect(result.nodes[0].opacity).toBe(0.5);
    expect(result.droppedOverridePaths).toContain('9/9');
  });

  it('structureVersion 不变时二次展开命中缓存', () => {
    const main = [makeNode({ id: 'main', left: 0, top: 0, width: 10, height: 10 })];
    const def: ComponentDef = {
      id: 'd1',
      name: 'A',
      mainNodeId: 'main',
      setId: null,
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 3
    };
    const library = makeLibrary([def]);
    const instance = makeNode({
      id: 'inst',
      left: 5,
      top: 5,
      width: 10,
      height: 10,
      componentId: 'd1'
    });
    const a = expandInstance(instance, library, main);
    const b = expandInstance(instance, library, main);
    expect(a.nodes).toBe(b.nodes);
  });

  it('主树 style 变更使缓存失效', () => {
    const main = [
      makeNode({
        id: 'main',
        left: 0,
        top: 0,
        width: 10,
        height: 10,
        style: { fill: { type: 'solid', color: '#fff' } }
      })
    ];
    const def: ComponentDef = {
      id: 'd1',
      name: 'A',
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
      width: 10,
      height: 10,
      componentId: 'd1'
    });
    const first = expandInstance(instance, library, main);
    main[0].style = { fill: { type: 'solid', color: '#f00' } };
    const second = expandInstance(instance, library, main);
    expect(second.nodes).not.toBe(first.nodes);
    expect(second.nodes[0].style?.fill).toEqual({ type: 'solid', color: '#f00' });
  });

  it('嵌套实例展开到内层子节点，并平移到外层实例', () => {
    const icon = [
      makeNode({ id: 'icon', left: 0, top: 0, width: 20, height: 20 }),
      makeNode({ id: 'glyph', parentId: 'icon', left: 2, top: 3, width: 6, height: 6, zIndex: 1 })
    ];
    const card = [
      makeNode({ id: 'card', left: 0, top: 0, width: 100, height: 40 }),
      makeNode({
        id: 'slot',
        parentId: 'card',
        left: 8,
        top: 8,
        width: 20,
        height: 20,
        zIndex: 1,
        componentId: 'di'
      })
    ];
    const library = makeLibrary([
      {
        id: 'di',
        name: 'Icon',
        mainNodeId: 'icon',
        setId: null,
        properties: [],
        createdAt: 1,
        updatedAt: 1,
        structureVersion: 1
      },
      {
        id: 'dc',
        name: 'Card',
        mainNodeId: 'card',
        setId: null,
        properties: [],
        createdAt: 1,
        updatedAt: 1,
        structureVersion: 1
      }
    ]);
    const all = [...icon, ...card];
    const instance = makeNode({
      id: 'inst',
      left: 100,
      top: 50,
      width: 100,
      height: 40,
      componentId: 'dc',
      overrides: { '0/0': { opacity: 0.25 } }
    });
    const result = expandInstance(instance, library, all);
    const slot = result.nodes.find(n => n.id === virtualNodeId('inst', '0'));
    const glyph = result.nodes.find(n => n.id === virtualNodeId(virtualNodeId('inst', '0'), '0'));
    expect(slot?.parentId).toBe('inst');
    expect(slot?.left).toBe(108);
    expect(slot?.top).toBe(58);
    expect(glyph?.parentId).toBe(slot?.id);
    expect(glyph?.left).toBe(110);
    expect(glyph?.top).toBe(61);
    expect(glyph?.opacity).toBe(0.25);
    expect(result.droppedOverridePaths).not.toContain('0/0');
  });

  it('嵌套实例 hidden 时不放出内层子', () => {
    const icon = [
      makeNode({ id: 'icon', left: 0, top: 0, width: 10, height: 10 }),
      makeNode({ id: 'glyph', parentId: 'icon', left: 1, top: 1, width: 4, height: 4, zIndex: 1 })
    ];
    const card = [
      makeNode({ id: 'card', left: 0, top: 0, width: 40, height: 20 }),
      makeNode({
        id: 'slot',
        parentId: 'card',
        left: 0,
        top: 0,
        width: 10,
        height: 10,
        zIndex: 1,
        componentId: 'di',
        hidden: true
      })
    ];
    const library = makeLibrary([
      {
        id: 'di',
        name: 'Icon',
        mainNodeId: 'icon',
        setId: null,
        properties: [],
        createdAt: 1,
        updatedAt: 1,
        structureVersion: 1
      },
      {
        id: 'dc',
        name: 'Card',
        mainNodeId: 'card',
        setId: null,
        properties: [],
        createdAt: 1,
        updatedAt: 1,
        structureVersion: 1
      }
    ]);
    const instance = makeNode({
      id: 'inst',
      left: 0,
      top: 0,
      width: 40,
      height: 20,
      componentId: 'dc'
    });
    const result = expandInstance(instance, library, [...icon, ...card]);
    expect(result.nodes.some(n => n.id === virtualNodeId('inst', '0'))).toBe(true);
    expect(result.nodes.some(n => n.id.includes('::0::'))).toBe(false);
  });

  it('互相嵌套时停住，不爆栈', () => {
    const a = [
      makeNode({ id: 'a', left: 0, top: 0, width: 30, height: 30 }),
      makeNode({
        id: 'ab',
        parentId: 'a',
        left: 1,
        top: 1,
        width: 10,
        height: 10,
        zIndex: 1,
        componentId: 'db'
      })
    ];
    const b = [
      makeNode({ id: 'b', left: 0, top: 0, width: 30, height: 30 }),
      makeNode({
        id: 'ba',
        parentId: 'b',
        left: 1,
        top: 1,
        width: 10,
        height: 10,
        zIndex: 1,
        componentId: 'da'
      })
    ];
    const library = makeLibrary([
      {
        id: 'da',
        name: 'A',
        mainNodeId: 'a',
        setId: null,
        properties: [],
        createdAt: 1,
        updatedAt: 1,
        structureVersion: 1
      },
      {
        id: 'db',
        name: 'B',
        mainNodeId: 'b',
        setId: null,
        properties: [],
        createdAt: 1,
        updatedAt: 1,
        structureVersion: 1
      }
    ]);
    const instance = makeNode({
      id: 'inst',
      left: 0,
      top: 0,
      width: 30,
      height: 30,
      componentId: 'da'
    });
    const result = expandInstance(instance, library, [...a, ...b], def => (def.mainNodeId === 'a' ? a : b));
    expect(result.nodes).toHaveLength(3);
  });
});

describe('createComponentDef / buildInstanceShell / detach', () => {
  it('创建定义与实例壳', () => {
    const nodes = [makeNode({ id: 'main', name: '按钮', width: 80, height: 32 })];
    const library = makeLibrary([]);
    const created = createComponentDef(library, nodes, 'main');
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error(created.reason);
    library.defs.push(created.def);
    const shell = buildInstanceShell(nodes[0], created.def.id, { left: 50, top: 60 });
    expect(shell.componentId).toBe(created.def.id);
    expect(shell.left).toBe(50);
    expect(shell.parentId).toBeNull();
  });

  it('解绑物化为普通节点', () => {
    const main = [
      makeNode({ id: 'main', left: 0, top: 0, width: 100, height: 40 }),
      makeNode({ id: 'c', parentId: 'main', left: 10, top: 10, width: 20, height: 20, zIndex: 1 })
    ];
    const def: ComponentDef = {
      id: 'd1',
      name: 'A',
      mainNodeId: 'main',
      setId: null,
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const instance = makeNode({
      id: 'inst',
      left: 100,
      top: 100,
      width: 100,
      height: 40,
      componentId: 'd1'
    });
    let seq = 0;
    const nodes = materializeDetach(instance, makeLibrary([def]), main, () => `n_${(seq += 1)}`);
    expect(nodes.some(n => n.id === 'inst')).toBe(true);
    expect(nodes.every(n => !n.componentId)).toBe(true);
    expect(nodes.length).toBe(2);
  });
});

describe('buildDisplayComponents', () => {
  beforeEach(() => clearExpandCache());

  it('实例展开进显示列表；普通节点原样', () => {
    const main = [
      makeNode({ id: 'main', left: 0, top: 0, width: 60, height: 30 }),
      makeNode({ id: 'kid', parentId: 'main', left: 5, top: 5, width: 10, height: 10, zIndex: 1 })
    ];
    const def: ComponentDef = {
      id: 'd1',
      name: 'A',
      mainNodeId: 'main',
      setId: null,
      properties: [],
      createdAt: 1,
      updatedAt: 1,
      structureVersion: 1
    };
    const page = [
      ...main,
      makeNode({
        id: 'inst',
        left: 200,
        top: 0,
        width: 60,
        height: 30,
        componentId: 'd1'
      }),
      makeNode({ id: 'free', left: 300, top: 0, width: 20, height: 20 })
    ];
    const display = buildDisplayComponents(page, makeLibrary([def]), () => main);
    expect(display.some(n => n.id === 'free')).toBe(true);
    expect(display.some(n => n.id === 'main')).toBe(true);
    expect(display.some(n => n.id === virtualNodeId('inst', '0'))).toBe(true);
    expect(display.filter(n => n.id === 'inst')).toHaveLength(1);
  });
});

describe('overridesHash', () => {
  it('键序无关', () => {
    expect(overridesHash({ a: { x: 1 }, b: { y: 2 } })).toBe(overridesHash({ b: { y: 2 }, a: { x: 1 } }));
  });
});
