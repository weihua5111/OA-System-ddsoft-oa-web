/**
 * 约束求解单测（文档 07 §2.5 / M8）：5×5 抽样 + 回流世界坐标。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { applyConstraints } from '../constraints/solver';
import { defaultAutoLayout, defaultConstraints } from '../../types/layout';
import {
  applyParentResizeConstraints,
  dirtySubtreeIds,
  geometrySignature,
  reflowFromIds,
  reflowPage,
  stylePatchNeedsLayoutReflow,
  translateDescendants
} from './reflow';

describe('stylePatchNeedsLayoutReflow', () => {
  it('仅排版字段触发', () => {
    expect(stylePatchNeedsLayoutReflow({ fontSize: 16 })).toBe(true);
    expect(stylePatchNeedsLayoutReflow({ lineHeight: 1.4 })).toBe(true);
    expect(stylePatchNeedsLayoutReflow({ fill: { type: 'solid', color: '#fff' } })).toBe(false);
    expect(stylePatchNeedsLayoutReflow({ opacity: 0.5 })).toBe(false);
  });
});

describe('applyConstraints', () => {
  const child = { left: 10, top: 20, width: 40, height: 30 };
  const oldSize = { width: 100, height: 80 };
  const newSize = { width: 200, height: 160 };

  it('left/top 不变', () => {
    const next = applyConstraints(child, { horizontal: 'left', vertical: 'top' }, oldSize, newSize);
    expect(next).toEqual(child);
  });

  it('right/bottom 平移差值', () => {
    const next = applyConstraints(child, { horizontal: 'right', vertical: 'bottom' }, oldSize, newSize);
    expect(next.left).toBe(110);
    expect(next.top).toBe(100);
    expect(next.width).toBe(40);
    expect(next.height).toBe(30);
  });

  it('leftRight / topBottom 拉伸内边距', () => {
    const next = applyConstraints(child, { horizontal: 'leftRight', vertical: 'topBottom' }, oldSize, newSize);
    expect(next.left).toBe(10);
    expect(next.top).toBe(20);
    expect(next.width).toBe(140);
    expect(next.height).toBe(110);
  });

  it('center 平移半差', () => {
    const next = applyConstraints(child, { horizontal: 'center', vertical: 'center' }, oldSize, newSize);
    expect(next.left).toBe(60);
    expect(next.top).toBe(60);
  });

  it('scale 等比缩放', () => {
    const next = applyConstraints(child, { horizontal: 'scale', vertical: 'scale' }, oldSize, newSize);
    expect(next.left).toBe(20);
    expect(next.top).toBe(40);
    expect(next.width).toBe(80);
    expect(next.height).toBe(60);
  });
});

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

describe('applyParentResizeConstraints 世界坐标', () => {
  it('父右下缩放时 right/bottom 子项跟移', () => {
    const child = makeNode({
      id: 'c',
      parentId: 'p',
      left: 150,
      top: 120,
      width: 40,
      height: 30,
      constraints: { horizontal: 'right', vertical: 'bottom' }
    });
    const oldBox = { left: 100, top: 100, width: 100, height: 80 };
    const newBox = { left: 100, top: 100, width: 200, height: 160 };
    const changed = applyParentResizeConstraints(undefined, [child], oldBox, newBox);
    expect(changed).toBe(true);
    expect(child.left).toBe(250);
    expect(child.top).toBe(200);
  });

  it('父有 autoLayout 时跳过约束', () => {
    const child = makeNode({
      id: 'c',
      parentId: 'p',
      left: 110,
      top: 110,
      constraints: defaultConstraints()
    });
    const before = { ...child };
    applyParentResizeConstraints(
      defaultAutoLayout('horizontal'),
      [child],
      { left: 100, top: 100, width: 100, height: 80 },
      { left: 100, top: 100, width: 200, height: 160 }
    );
    expect(child.left).toBe(before.left);
    expect(child.width).toBe(before.width);
  });
});

describe('reflowPage', () => {
  it('签名不变时返回 false', () => {
    const nodes = [makeNode({ id: 'a', left: 1, top: 2, width: 3, height: 4 })];
    expect(reflowPage(nodes)).toBe(false);
  });

  it('开启布局后写回并改变签名', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 10;
    const nodes = [
      makeNode({ id: 'p', left: 0, top: 0, width: 300, height: 40, autoLayout: layout }),
      makeNode({ id: 'a', parentId: 'p', width: 40, height: 20, zIndex: 1 }),
      makeNode({ id: 'b', parentId: 'p', width: 40, height: 20, zIndex: 2 })
    ];
    const before = geometrySignature(nodes);
    expect(reflowPage(nodes)).toBe(true);
    expect(geometrySignature(nodes)).not.toBe(before);
    expect(nodes.find(n => n.id === 'b')?.left).toBe(50);
  });
});

describe('reflowFromIds 脏子树', () => {
  it('只回流种子所在容器，另一棵树不动', () => {
    const layoutA = defaultAutoLayout('horizontal');
    layoutA.gap = 0;
    const layoutB = defaultAutoLayout('horizontal');
    layoutB.gap = 0;
    const nodes = [
      makeNode({ id: 'pa', left: 0, top: 0, width: 200, height: 40, autoLayout: layoutA }),
      makeNode({ id: 'a', parentId: 'pa', left: 99, width: 40, height: 20, zIndex: 1 }),
      makeNode({ id: 'pb', left: 500, top: 0, width: 200, height: 40, autoLayout: layoutB }),
      makeNode({ id: 'b', parentId: 'pb', left: 999, width: 40, height: 20, zIndex: 1 })
    ];
    expect(reflowFromIds(nodes, ['a'])).toBe(true);
    expect(nodes.find(n => n.id === 'a')?.left).toBe(0);
    expect(nodes.find(n => n.id === 'b')?.left).toBe(999);
  });

  it('种子冒泡到祖先，父 hug 一起收缩', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 0;
    const nodes = [
      makeNode({
        id: 'p',
        left: 0,
        top: 0,
        width: 400,
        height: 40,
        autoLayout: layout,
        sizeH: 'hug'
      }),
      makeNode({ id: 'c', parentId: 'p', width: 30, height: 20, zIndex: 1 })
    ];
    const subtree = dirtySubtreeIds(nodes, ['c']);
    expect(subtree.has('p')).toBe(true);
    expect(subtree.has('c')).toBe(true);
    expect(reflowFromIds(nodes, ['c'])).toBe(true);
    expect(nodes.find(n => n.id === 'p')?.width).toBe(30);
  });

  it('同 Frame 下自由节点不牵连兄弟 autoLayout 子树', () => {
    const layout = defaultAutoLayout('horizontal');
    layout.gap = 0;
    const nodes = [
      makeNode({ id: 'frame', left: 0, top: 0, width: 400, height: 200 }),
      makeNode({ id: 'g', parentId: 'frame', left: 0, top: 0, width: 200, height: 40, autoLayout: layout }),
      makeNode({ id: 'a', parentId: 'g', left: 99, width: 40, height: 20, zIndex: 1 }),
      makeNode({ id: 'free', parentId: 'frame', left: 10, top: 100, width: 20, height: 20 })
    ];
    const subtree = dirtySubtreeIds(nodes, ['free']);
    expect(subtree.has('free')).toBe(true);
    expect(subtree.has('frame')).toBe(false);
    expect(subtree.has('g')).toBe(false);
    expect(subtree.has('a')).toBe(false);
    expect(reflowFromIds(nodes, ['free'])).toBe(false);
    expect(nodes.find(n => n.id === 'a')?.left).toBe(99);
  });

  it('嵌套 autoLayout 仍向上冒泡到外层布局容器', () => {
    const outer = defaultAutoLayout('horizontal');
    outer.gap = 0;
    const inner = defaultAutoLayout('horizontal');
    inner.gap = 0;
    const nodes = [
      makeNode({ id: 'o', left: 0, top: 0, width: 300, height: 40, autoLayout: outer, sizeH: 'hug' }),
      makeNode({
        id: 'm',
        parentId: 'o',
        left: 0,
        top: 0,
        width: 200,
        height: 40,
        autoLayout: inner,
        sizeH: 'hug'
      }),
      makeNode({ id: 'c', parentId: 'm', width: 30, height: 20, zIndex: 1 })
    ];
    const subtree = dirtySubtreeIds(nodes, ['c']);
    expect(subtree.has('c')).toBe(true);
    expect(subtree.has('m')).toBe(true);
    expect(subtree.has('o')).toBe(true);
    expect(reflowFromIds(nodes, ['c'])).toBe(true);
    expect(nodes.find(n => n.id === 'm')?.width).toBe(30);
    expect(nodes.find(n => n.id === 'o')?.width).toBe(30);
  });
});

/**
 * 容器被布局搬走时，布局管不到的子孙必须跟着走（Figma：图层动了内容必然动）。
 * 换位 / 并入别的布局都会让容器整体位移，漏掉这一跳就表现为「拖一个画框过去，框里的东西留在原地」。
 * 20261216-chenweihua
 */
describe('reflowFromIds 容器跟随', () => {
  it('容器被发牌搬走，absolute 子孙与其后代按同位移跟移', () => {
    const outer = defaultAutoLayout('horizontal');
    outer.gap = 0;
    const inner = defaultAutoLayout('horizontal');
    inner.gap = 0;
    const nodes = [
      makeNode({ id: 'p', left: 0, top: 0, width: 300, height: 40, autoLayout: outer }),
      makeNode({
        id: 'c',
        parentId: 'p',
        left: 99,
        top: 0,
        width: 80,
        height: 20,
        zIndex: 1,
        autoLayout: inner
      }),
      makeNode({ id: 'x', parentId: 'c', left: 120, top: 5, width: 10, height: 10, absolute: true, zIndex: 2 }),
      makeNode({ id: 'y', parentId: 'x', left: 122, top: 8, width: 4, height: 4, zIndex: 3 })
    ];
    expect(reflowFromIds(nodes, ['c'])).toBe(true);
    expect(nodes.find(n => n.id === 'c')?.left).toBe(0);
    expect(nodes.find(n => n.id === 'x')?.left).toBe(21);
    expect(nodes.find(n => n.id === 'x')?.top).toBe(5);
    expect(nodes.find(n => n.id === 'y')?.left).toBe(23);
    expect(nodes.find(n => n.id === 'y')?.top).toBe(8);
  });

  it('流内子孙另有补丁时以补丁为准，不叠加容器位移', () => {
    const outer = defaultAutoLayout('horizontal');
    outer.gap = 0;
    const inner = defaultAutoLayout('horizontal');
    inner.gap = 0;
    const nodes = [
      makeNode({ id: 'p', left: 0, top: 0, width: 300, height: 40, autoLayout: outer }),
      makeNode({
        id: 'c',
        parentId: 'p',
        left: 99,
        top: 0,
        width: 40,
        height: 20,
        zIndex: 1,
        autoLayout: inner
      }),
      makeNode({ id: 'x', parentId: 'c', left: 120, top: 0, width: 20, height: 20, zIndex: 2 })
    ];
    expect(reflowFromIds(nodes, ['c'])).toBe(true);
    expect(nodes.find(n => n.id === 'c')?.left).toBe(0);
    // 求解器给 x 的是绝对坐标（贴 c 的左沿 = 0），不该再被容器的位移二次平移
    expect(nodes.find(n => n.id === 'x')?.left).toBe(0);
  });
});

describe('translateDescendants', () => {
  it('整棵子树同位移，根自身与非后代不动', () => {
    const nodes = [
      makeNode({ id: 'r', left: 0, top: 0, width: 40, height: 40 }),
      makeNode({ id: 'a', parentId: 'r', left: 10, top: 10, width: 10, height: 10 }),
      makeNode({ id: 'b', parentId: 'a', left: 12, top: 12, width: 5, height: 5 }),
      makeNode({ id: 's', left: 100, top: 100, width: 10, height: 10 })
    ];
    translateDescendants(nodes, 'r', 30, -20);
    expect(nodes[0].left).toBe(0);
    expect(nodes[1].left).toBe(40);
    expect(nodes[1].top).toBe(-10);
    expect(nodes[2].left).toBe(42);
    expect(nodes[2].top).toBe(-8);
    expect(nodes[3].left).toBe(100);
  });

  it('零位移 / 无子树 / 节点不存在都不改数据', () => {
    const nodes = [makeNode({ id: 'r' }), makeNode({ id: 'a', parentId: 'r', left: 10 })];
    translateDescendants(nodes, 'r', 0, 0);
    translateDescendants(nodes, 'a', 5, 5);
    translateDescendants(nodes, 'missing', 5, 5);
    expect(nodes[0].left).toBe(0);
    expect(nodes[1].left).toBe(10);
  });
});
