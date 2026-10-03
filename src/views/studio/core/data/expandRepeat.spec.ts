/**
 * 预览循环展开单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { expandRepeatsForPreview, isRepeatCloneId, repeatCloneId, templateIdFromRepeatClone } from './expandRepeat';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'text',
    name: partial.name ?? partial.id,
    left: 0,
    top: partial.top ?? 0,
    width: 100,
    height: partial.height ?? 40,
    rotate: 0,
    opacity: 1,
    radius: 0,
    zIndex: partial.zIndex ?? 0,
    locked: false,
    hidden: false,
    parentId: partial.parentId ?? null,
    groupId: null,
    style: {},
    props: { ...(partial.props ?? {}) },
    ...partial
  } as ComponentSchema;
}

describe('core/data/expandRepeat', () => {
  it('id 工具', () => {
    expect(repeatCloneId('a', 2)).toBe('a#r2');
    expect(isRepeatCloneId('a#r2')).toBe(true);
    expect(isRepeatCloneId('inst::0')).toBe(false);
    expect(templateIdFromRepeatClone('a#r2')).toBe('a');
  });

  it('展开数组并烘焙 text；空数组去掉模板', () => {
    const roots = { demo: { list: [{ title: 'A' }, { title: 'B' }] } };
    const row = node({
      id: 'row',
      height: 40,
      zIndex: 1,
      repeat: { source: 'demo.list', itemName: 'item', indexName: 'index', limit: 100 },
      bindings: [{ target: 'content', key: 'text', expression: '{{ item.title }}' }],
      props: { text: 'tpl' }
    });
    const out = expandRepeatsForPreview([row], roots);
    expect(out).toHaveLength(2);
    expect(out[0]!.id).toBe('row#r0');
    expect(out[0]!.props.text).toBe('A');
    expect(out[0]!.top).toBe(0);
    expect(out[1]!.props.text).toBe('B');
    expect(out[1]!.top).toBe(48);
    expect(out[0]!.repeat).toBeUndefined();
    expect(out[0]!.bindings).toBeUndefined();

    const empty = expandRepeatsForPreview(
      [node({ id: 'x', repeat: { source: 'demo.missing', itemName: 'item', indexName: 'index' } })],
      roots
    );
    expect(empty).toHaveLength(0);
  });

  it('子树 parentId 重映射', () => {
    const roots = { demo: { list: [1, 2] } };
    const frame = node({
      id: 'f',
      type: 'frame',
      height: 80,
      repeat: { source: 'demo.list', itemName: 'item', indexName: 'index' }
    });
    const child = node({
      id: 'c',
      parentId: 'f',
      top: 10,
      bindings: [{ target: 'content', key: 'text', expression: '{{ item }}' }]
    });
    const out = expandRepeatsForPreview([frame, child], roots);
    expect(out.filter(n => n.id.startsWith('f#r'))).toHaveLength(2);
    const c0 = out.find(n => n.id === 'c#r0')!;
    expect(c0.parentId).toBe('f#r0');
    expect(c0.props.text).toBe('1');
    expect(c0.top).toBe(10);
    const c1 = out.find(n => n.id === 'c#r1')!;
    expect(c1.parentId).toBe('f#r1');
    expect(c1.top).toBe(10 + 88);
  });
});
