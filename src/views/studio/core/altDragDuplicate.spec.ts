/**
 * Alt 拖动复制计划：终位几何 + 新 id，源节点不动。
 * 20260922-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types/schema';
import { planAltDragDuplicates } from './altDragDuplicate';

function box(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    id: partial.id,
    type: partial.type ?? 'rect',
    name: partial.name ?? partial.id,
    left: partial.left ?? 0,
    top: partial.top ?? 0,
    width: partial.width ?? 100,
    height: partial.height ?? 40,
    rotate: partial.rotate ?? 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: partial.zIndex ?? 1,
    parentId: partial.parentId ?? null,
    groupId: partial.groupId ?? null,
    style: partial.style ?? {},
    props: partial.props ?? {}
  } as ComponentSchema;
}

describe('planAltDragDuplicates', () => {
  it('零位移不复制', () => {
    const a = box({ id: 'a', left: 10, top: 20 });
    expect(
      planAltDragDuplicates(
        [a],
        [{ id: 'a', startLeft: 10, startTop: 20 }],
        'a',
        {
          left: 10,
          top: 20,
          width: 100,
          height: 40,
          angle: 0
        },
        0,
        0
      )
    ).toBeNull();
  });

  it('主对象落在终位且换新 id', () => {
    const a = box({ id: 'rc_1', left: 10, top: 20, width: 80, height: 30 });
    const next = planAltDragDuplicates(
      [a],
      [{ id: 'rc_1', startLeft: 10, startTop: 20 }],
      'rc_1',
      { left: 60, top: 90, width: 80, height: 30, angle: 15 },
      50,
      70
    );
    expect(next).toHaveLength(1);
    expect(next![0].id).not.toBe('rc_1');
    expect(next![0].left).toBe(60);
    expect(next![0].top).toBe(90);
    expect(next![0].rotate).toBe(15);
  });

  it('多选跟随成员按起手+位移落位', () => {
    const a = box({ id: 'a', left: 0, top: 0 });
    const b = box({ id: 'b', left: 40, top: 10 });
    const next = planAltDragDuplicates(
      [a, b],
      [
        { id: 'a', startLeft: 0, startTop: 0 },
        { id: 'b', startLeft: 40, startTop: 10 }
      ],
      'a',
      { left: 20, top: 30, width: 100, height: 40, angle: 0 },
      20,
      30
    );
    expect(next).toHaveLength(2);
    expect(next![0].left).toBe(20);
    expect(next![0].top).toBe(30);
    expect(next![1].left).toBe(60);
    expect(next![1].top).toBe(40);
    expect(next![0].id).not.toBe('a');
    expect(next![1].id).not.toBe('b');
    expect(next![0].id).not.toBe(next![1].id);
  });
});
