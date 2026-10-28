/**
 * useBatchDrag 的置顶时机：按下不置顶、真拖动才置顶。
 * 回归「右键→排列设好层级，点一下别处层级就被顶掉」——
 * 旧实现把选中即置顶挂在 drag-start（es-drager 在按下左键即触发），
 * 纯点击也会抬 zIndex。修复后置顶推迟到第一次真实位移。
 */

import { createPinia, setActivePinia } from 'pinia';
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../types';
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
