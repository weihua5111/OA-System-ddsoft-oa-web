/**
 * P1-T26-05 容器化单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { canWrapInFrame, planWrapInFrame } from './wrapInFrame';
import type { ComponentSchema } from '../types/schema';

function node(id: string, patch: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    name: id,
    left: 0,
    top: 0,
    width: 100,
    height: 80,
    rotate: 0,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    ...patch
  } as ComponentSchema;
}

describe('planWrapInFrame', () => {
  it('单选：包进紧包围 Frame，子挂到 frame', () => {
    const a = node('a', { left: 10, top: 20, width: 50, height: 40, zIndex: 3 });
    const plan = planWrapInFrame([a], ['a']);
    expect(plan).not.toBeNull();
    expect(plan!.bounds).toEqual({ left: 10, top: 20, width: 50, height: 40 });
    expect(plan!.frame.type).toBe('frame');
    expect(plan!.frame.parentId).toBeNull();
    expect(plan!.frame.zIndex).toBe(3);
    expect(plan!.childIds).toEqual(['a']);
  });

  it('多选兄弟：包围盒为并集，共用父级', () => {
    const p = node('p', { type: 'frame', width: 400, height: 300 });
    const a = node('a', { left: 10, top: 10, width: 40, height: 40, parentId: 'p', zIndex: 1 });
    const b = node('b', { left: 80, top: 60, width: 30, height: 20, parentId: 'p', zIndex: 2 });
    const plan = planWrapInFrame([p, a, b], ['a', 'b']);
    expect(plan!.bounds).toEqual({ left: 10, top: 10, width: 100, height: 70 });
    expect(plan!.frame.parentId).toBe('p');
    expect(plan!.frame.zIndex).toBe(1);
  });

  it('不同父级拒绝', () => {
    const a = node('a', { parentId: 'p1' });
    const b = node('b', { parentId: 'p2' });
    expect(planWrapInFrame([a, b], ['a', 'b'])).toBeNull();
    expect(canWrapInFrame([a, b], ['a', 'b'])).toBe(false);
  });

  it('锁定/隐藏不参与；全无效则失败', () => {
    const a = node('a', { locked: true });
    const b = node('b', { hidden: true });
    expect(planWrapInFrame([a, b], ['a', 'b'])).toBeNull();
  });

  it('祖孙同选拒绝（防环）', () => {
    const p = node('p', { type: 'frame' });
    const c = node('c', { parentId: 'p' });
    expect(planWrapInFrame([p, c], ['p', 'c'])).toBeNull();
  });

  it('空选失败', () => {
    expect(planWrapInFrame([node('a')], [])).toBeNull();
  });
});
