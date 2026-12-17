/**
 * useBatchDrag 的置顶时机与刚体平移提交。
 * 回归「右键→排列设好层级，点一下别处层级就被顶掉」——
 * 旧实现把选中即置顶挂在 drag-start（es-drager 在按下左键即触发），
 * 纯点击也会抬 zIndex。修复后置顶推迟到第一次真实位移。
 */

import { createPinia, setActivePinia } from 'pinia';
import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../types';
import type { ComponentGeometry } from '../stores/document';
import { nodeRegistry } from '../engine/dom/nodeRegistry';
import { type DragPayload, useBatchDrag } from './useBatchDrag';

function makeNode(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 100,
    top: 100,
    width: 80,
    height: 60,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...extra
  } as ComponentSchema;
}

const payloadOf = (node: ComponentSchema, dx = 0, dy = 0): DragPayload => ({
  left: node.left + dx,
  top: node.top + dy,
  width: node.width,
  height: node.height,
  angle: node.rotate ?? 0
});

describe('useBatchDrag 置顶时机', () => {
  let node: ComponentSchema;
  let bringToFront: Mock<(id: string) => void>;
  let drag: ReturnType<typeof useBatchDrag>;

  beforeEach(() => {
    setActivePinia(createPinia());
    node = makeNode('a');
    bringToFront = vi.fn<(id: string) => void>();
    drag = useBatchDrag({
      getSelectedIds: () => ['a'],
      getNode: id => (id === 'a' ? node : null),
      commitMany: vi.fn(),
      bringToFront
    });
  });

  it('按下即松手（零位移）不置顶 —— 纯点击不破坏手动设置的层级', () => {
    drag.onDragStart(node);
    drag.onDragEnd(node, payloadOf(node));
    expect(bringToFront).not.toHaveBeenCalled();
  });

  it('只发过零位移的 drag 帧也不置顶', () => {
    drag.onDragStart(node);
    drag.onDrag(node, payloadOf(node));
    drag.onDragEnd(node, payloadOf(node));
    expect(bringToFront).not.toHaveBeenCalled();
  });

  it('出现真实位移才置顶，且一批只置顶一次', () => {
    drag.onDragStart(node);
    drag.onDrag(node, payloadOf(node, 5, 0));
    drag.onDrag(node, payloadOf(node, 10, 3));
    drag.onDrag(node, payloadOf(node, 20, 9));
    expect(bringToFront).toHaveBeenCalledTimes(1);
    expect(bringToFront).toHaveBeenCalledWith('a');
  });

  it('回拖到起点（净位移归零）已置顶的批次不再重复调用', () => {
    drag.onDragStart(node);
    drag.onDrag(node, payloadOf(node, 8, 0));
    drag.onDrag(node, payloadOf(node, 0, 0));
    drag.onDragEnd(node, payloadOf(node, 0, 0));
    expect(bringToFront).toHaveBeenCalledTimes(1);
  });

  it('下一批次重新计置顶状态', () => {
    drag.onDragStart(node);
    drag.onDrag(node, payloadOf(node, 5, 5));
    drag.onDragEnd(node, payloadOf(node, 5, 5));
    expect(bringToFront).toHaveBeenCalledTimes(1);

    node = { ...node, left: node.left + 5, top: node.top + 5 };
    drag.onDragStart(node);
    drag.onDragEnd(node, payloadOf(node));
    // 第二批零位移，不应再次置顶
    expect(bringToFront).toHaveBeenCalledTimes(1);

    drag.onDragStart(node);
    drag.onDrag(node, payloadOf(node, 2, 0));
    expect(bringToFront).toHaveBeenCalledTimes(2);
  });
});

/**
 * 20261216-chenweihua：多选/带子孙的移动必须是刚体平移。
 * 回归「拖动过程一切正常，松手瞬间有几个组件跳了一下」——
 * 位移整批不落库（被布局替代提交接管）或只提交选中节点（子孙被丢下）都会造成跳位。
 */
describe('useBatchDrag 整组刚体平移', () => {
  let box: ComponentSchema;
  let kid: ComponentSchema;
  let commitMany: Mock<(entries: { id: string; geometry: ComponentGeometry }[]) => void>;

  function build(tryAlternateCommit?: () => boolean) {
    box = makeNode('box');
    kid = makeNode('kid', { parentId: 'box', left: 110, top: 110, width: 40, height: 20 });
    commitMany = vi.fn<(entries: { id: string; geometry: ComponentGeometry }[]) => void>();
    return useBatchDrag({
      getSelectedIds: () => ['box'],
      getNode: id => (id === 'box' ? box : id === 'kid' ? kid : null),
      commitMany,
      bringToFront: () => {},
      getCarriedIds: ids => (ids.includes('box') ? ['kid'] : []),
      tryAlternateCommit
    });
  }

  it('子孙按「起始 + 累计位移」一并提交，落点即最终位置', () => {
    const drag = build();
    drag.onDragStart(box);
    drag.onDrag(box, payloadOf(box, 30, -10));
    drag.onDragEnd(box, payloadOf(box, 30, -10));

    const entries = commitMany.mock.calls[0]?.[0] ?? [];
    expect(entries.find(entry => entry.id === 'box')?.geometry).toEqual({
      left: 130,
      top: 90,
      width: 80,
      height: 60,
      rotate: 0
    });
    expect(entries.find(entry => entry.id === 'kid')?.geometry).toEqual({
      left: 140,
      top: 100,
      width: 40,
      height: 20,
      rotate: 0
    });
  });

  it('替代提交返回 false（刚体批次）→ 几何照常落库', () => {
    const drag = build(() => false);
    drag.onDragStart(box);
    drag.onDrag(box, payloadOf(box, 30, -10));
    drag.onDragEnd(box, payloadOf(box, 30, -10));
    expect(commitMany).toHaveBeenCalledTimes(1);
  });

  it('替代提交接管（单选换位/吸收）→ 本批几何不再提交，避免双重位移', () => {
    const drag = build(() => true);
    drag.onDragStart(box);
    drag.onDrag(box, payloadOf(box, 30, -10));
    drag.onDragEnd(box, payloadOf(box, 30, -10));
    expect(commitMany).not.toHaveBeenCalled();
  });
});

/**
 * 20261216-chenweihua：拖帧必须改 transform，不能改 left/top。
 * 回归「多选拖动时跟随成员比主对象多跑一个起始坐标」——
 * es-drager 1.3.4 用 `translateX(left) translateY(top) rotate()` 定位，left/top 是注释掉的；
 * 写 left/top 会与 transform 里的旧位移叠加，且提交后没人清，残留在元素上。
 */
describe('useBatchDrag 拖帧写 DOM 的方式', () => {
  function setup() {
    setActivePinia(createPinia());
    const box = makeNode('box');
    const kid = makeNode('kid', { parentId: 'box', left: 110, top: 110, width: 40, height: 20 });
    const el = document.createElement('div');
    // es-drager 实际写出的样式形态
    el.style.transform = 'translateX(110px) translateY(110px) rotate(0deg)';
    nodeRegistry.register('kid', el);
    const drag = useBatchDrag({
      getSelectedIds: () => ['box'],
      getNode: id => (id === 'box' ? box : id === 'kid' ? kid : null),
      commitMany: vi.fn(),
      bringToFront: () => {},
      getCarriedIds: () => ['kid']
    });
    return { box, kid, el, drag };
  }

  afterEach(() => {
    nodeRegistry.unregister('kid');
  });

  it('跟随成员改的是 transform 的位移段，rotate 原样保留', () => {
    const { box, el, drag } = setup();
    drag.onDragStart(box);
    drag.onDrag(box, payloadOf(box, 30, -10));
    expect(el.style.transform).toBe('translateX(140px) translateY(100px) rotate(0deg)');
  });

  it('不写内联 left/top（否则与 transform 叠成两次位移）', () => {
    const { box, el, drag } = setup();
    drag.onDragStart(box);
    drag.onDrag(box, payloadOf(box, 30, -10));
    expect(el.style.left).toBe('');
    expect(el.style.top).toBe('');
  });

  it('起手清掉旧版本残留的内联 left/top', () => {
    const { box, el, drag } = setup();
    el.style.left = '239px';
    el.style.top = '161px';
    drag.onDragStart(box);
    expect(el.style.left).toBe('');
    expect(el.style.top).toBe('');
  });
});
