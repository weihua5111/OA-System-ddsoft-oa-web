/**
 * 预览态右键策略单测。
 *
 * 20261013-chenweihua
 * 对应真实故障：预览页任意位置右键都弹不出浏览器菜单（复制/另存为全没了）。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { shouldSwallowContextMenu } from './contextMenuPolicy';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'button',
    left: 0,
    top: 0,
    width: 80,
    height: 32,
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

describe('interactive/contextMenuPolicy', () => {
  it('节点配了 contextMenu 动作才吞掉浏览器菜单', () => {
    const withAction = node({
      id: 'n1',
      events: [
        { id: 'e1', trigger: 'contextMenu', actions: [{ type: 'raiseEvent', eventName: 'ctx', eventParams: {} }] }
      ]
    });
    expect(shouldSwallowContextMenu(withAction)).toBe(true);
  });

  it('节点没配事件 → 放行浏览器菜单', () => {
    expect(shouldSwallowContextMenu(node({ id: 'n2' }))).toBe(false);
  });

  it('只有别的触发器（click）→ 仍放行，不能因为「有事件」就吞', () => {
    const clickOnly = node({
      id: 'n3',
      events: [{ id: 'e1', trigger: 'click', actions: [{ type: 'raiseEvent', eventName: 'ctx', eventParams: {} }] }]
    });
    expect(shouldSwallowContextMenu(clickOnly)).toBe(false);
  });

  it('contextMenu 事件被禁用 → 放行（不会派发动作，就不该拦菜单）', () => {
    const disabled = node({
      id: 'n4',
      events: [
        {
          id: 'e1',
          trigger: 'contextMenu',
          enabled: false,
          actions: [{ type: 'raiseEvent', eventName: 'ctx', eventParams: {} }]
        }
      ]
    });
    expect(shouldSwallowContextMenu(disabled)).toBe(false);
  });

  it('点在空白处 → 放行', () => {
    expect(shouldSwallowContextMenu(null)).toBe(false);
    expect(shouldSwallowContextMenu(undefined)).toBe(false);
  });

  it('空事件数组 → 放行', () => {
    expect(shouldSwallowContextMenu(node({ id: 'n5', events: [] }))).toBe(false);
  });
});
