/**
 * 触发器目录 / 事件面判定单测（文档 34 E1-T4）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  NODE_TRIGGERS,
  PAGE_TRIGGERS,
  TRIGGER_ICONS,
  TRIGGER_LABELS,
  allowedTriggers,
  capabilityOf,
  isNodeTrigger,
  isPageTrigger,
  triggerIcon,
  triggerLabel
} from './triggers';

describe('event/triggers', () => {
  it('页面 5 + 组件 31 触发器齐全，且标签/图标一一对应', () => {
    expect(PAGE_TRIGGERS).toHaveLength(5);
    expect(NODE_TRIGGERS).toHaveLength(31);
    for (const t of PAGE_TRIGGERS) {
      expect(isPageTrigger(t)).toBe(true);
      expect(TRIGGER_LABELS[t]).toBeTruthy();
      expect(TRIGGER_ICONS[t]).toMatch(/^i-lucide-/);
    }
    for (const t of NODE_TRIGGERS) {
      expect(isNodeTrigger(t)).toBe(true);
      expect(TRIGGER_LABELS[t]).toBeTruthy();
      expect(TRIGGER_ICONS[t]).toMatch(/^i-lucide-/);
    }
    expect(triggerLabel('click')).toBe('单击');
    expect(triggerLabel('submit')).toBe('提交');
    expect(triggerIcon('pageLoad')).toBe('i-lucide-file-down');
  });

  it('白板节点无事件面', () => {
    expect(capabilityOf({ type: 'sticky' })).toBe(false);
    expect(capabilityOf({ type: 'pen' })).toBe(false);
    expect(capabilityOf({ type: 'connector' })).toBe(false);
    expect(capabilityOf({ type: 'comment' })).toBe(false);
    expect(capabilityOf({ type: 'shapeRect' })).toBe(false);
    expect(allowedTriggers('node', { type: 'sticky' })).toEqual([]);
  });

  it('缺省 eventConfig = 默认面；显式空声明关掉', () => {
    expect(capabilityOf({ type: 'button' })).toBe(true);
    expect(capabilityOf({ type: 'button' }, null)).toBe(true);
    expect(capabilityOf({ type: 'button' }, {})).toBe(true);
    expect(capabilityOf({ type: 'button' }, { triggers: [] })).toBe(false);
    expect(capabilityOf({ type: 'button' }, { triggers: ['click'], actions: ['setText'] })).toBe(true);
  });

  it('allowedTriggers：页面固定表；节点尊重 eventConfig.triggers', () => {
    expect(allowedTriggers('page')).toEqual([...PAGE_TRIGGERS]);
    expect(allowedTriggers('node', { type: 'button' })).toHaveLength(31);
    expect(allowedTriggers('node', { type: 'button' }, { triggers: ['click', 'pageLoad', 'longPress'] })).toEqual([
      'click',
      'longPress'
    ]);
  });
});
