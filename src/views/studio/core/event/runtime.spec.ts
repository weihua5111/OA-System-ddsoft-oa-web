/**
 * 原型动作 / 运行时单测（P1-T27-04）。
 * 20260922-chenweihua
 */

import { describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { runActions } from './actions';
import {
  createPrototypeRuntime,
  dispatchNodeClick,
  eventsForTrigger,
  runtimeBack,
  runtimeNavigate
} from './runtime';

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

describe('event/runtime', () => {
  it('navigate / back 历史栈', () => {
    const s = createPrototypeRuntime('p1');
    runtimeNavigate(s, 'p2');
    runtimeNavigate(s, 'p3');
    expect(s.activePageId).toBe('p3');
    expect(runtimeBack(s)).toBe(true);
    expect(s.activePageId).toBe('p2');
    expect(runtimeBack(s)).toBe(true);
    expect(s.activePageId).toBe('p1');
    expect(runtimeBack(s)).toBe(false);
  });

  it('dispatchNodeClick 跑 navigate', async () => {
    const nav = vi.fn();
    const btn = node({
      id: 'b1',
      events: [
        {
          id: 'e1',
          trigger: 'click',
          actions: [{ type: 'navigate', targetId: 'page-2' }]
        }
      ]
    });
    expect(eventsForTrigger(btn, 'click')).toHaveLength(1);
    const ok = await dispatchNodeClick(btn, {
      navigate: nav,
      back: () => undefined,
      openUrl: () => undefined
    });
    expect(ok).toBe(true);
    expect(nav).toHaveBeenCalledWith('page-2');
  });

  it('runActions：wait + openUrl 顺序', async () => {
    const openUrl = vi.fn();
    const wait = vi.fn(async () => undefined);
    await runActions(
      [
        { type: 'wait', delayMs: 10 },
        { type: 'openUrl', url: 'https://example.com' }
      ],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl,
        wait
      }
    );
    expect(wait).toHaveBeenCalledWith(10);
    expect(openUrl).toHaveBeenCalledWith('https://example.com');
  });
});
