/**
 * 原型动作 / 运行时 / 总线单测（P1-T27-04 + 文档 34 E3）。
 * 20260922-chenweihua；20260923 升 E3
 */

import { describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { runActions } from './actions';
import { createEventBus } from './bus';
import {
  createEventRuntime,
  createPrototypeRuntime,
  dispatchNodeClick,
  dispatchNodeTrigger,
  dispatchPageLifecycle,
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
    expect(s.currentPageId).toBe('p3');
    expect(runtimeBack(s)).toBe(true);
    expect(s.currentPageId).toBe('p2');
    expect(runtimeBack(s)).toBe(true);
    expect(s.currentPageId).toBe('p1');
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
    expect(nav).toHaveBeenCalledWith('page-2', undefined);
  });

  it('enabled=false 的事件不进入分发', async () => {
    const nav = vi.fn();
    const btn = node({
      id: 'b2',
      events: [
        {
          id: 'e-off',
          trigger: 'click',
          enabled: false,
          actions: [{ type: 'navigate', targetId: 'page-x' }]
        }
      ]
    });
    expect(eventsForTrigger(btn, 'click')).toHaveLength(0);
    const ok = await dispatchNodeClick(btn, {
      navigate: nav,
      back: () => undefined,
      openUrl: () => undefined
    });
    expect(ok).toBe(false);
    expect(nav).not.toHaveBeenCalled();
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
    expect(openUrl).toHaveBeenCalledWith('https://example.com', undefined);
  });

  it('setVariable + conditional + showHide', async () => {
    const rt = createEventRuntime('p1', [{ id: 'v1', name: 'score', type: 'number', scope: 'page', defaultValue: 80 }]);
    await runActions(
      [
        {
          type: 'conditional',
          conditions: [
            {
              clauses: [{ expression: 'score > 60' }],
              actions: [
                { type: 'setVariable', variable: { id: 'score', value: 99 } },
                { type: 'showHide', targetId: 'n1', mode: 'hide' }
              ]
            },
            {
              clauses: [],
              actions: [{ type: 'showHide', targetId: 'n1', mode: 'show' }]
            }
          ]
        }
      ],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined
      },
      { runtime: rt }
    );
    expect(rt.variables.get('score')).toBe(99);
    expect(rt.nodeOverrides.get('n1')?.hidden).toBe(true);
  });

  it('setVariableMode 调 hooks.setTokenMode', async () => {
    const setTokenMode = vi.fn();
    await runActions(
      [{ type: 'setVariableMode', params: { modeId: 'dark' } }],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined,
        setTokenMode
      }
    );
    expect(setTokenMode).toHaveBeenCalledWith('dark');
  });

  it('浮层最多 5 层', async () => {
    const rt = createEventRuntime('p1');
    const warns: string[] = [];
    const actions = Array.from({ length: 6 }, (_, i) => ({
      type: 'openOverlay' as const,
      targetId: `ov${i}`
    }));
    await runActions(
      actions,
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined,
        warn: m => warns.push(m)
      },
      { runtime: rt }
    );
    expect(rt.overlays).toHaveLength(5);
    expect(warns.some(w => w.includes('5 层'))).toBe(true);
  });

  it('raiseEvent 经总线同步派发', async () => {
    const bus = createEventBus();
    const seen: unknown[] = [];
    bus.on('ping', p => seen.push(p));
    const rt = createEventRuntime('p1');
    await runActions(
      [{ type: 'raiseEvent', eventName: 'ping', eventParams: { n: 1 } }],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined
      },
      { runtime: rt, bus }
    );
    expect(seen).toEqual([{ n: 1 }]);
  });

  it('dispatchNodeTrigger 透传 bus 使 raiseEvent 生效', async () => {
    const bus = createEventBus();
    const seen: unknown[] = [];
    bus.on('cart-add', p => seen.push(p));
    const rt = createEventRuntime('p1');
    const btn = node({
      id: 'raiser',
      events: [
        {
          id: 'e-raise',
          trigger: 'click',
          actions: [{ type: 'raiseEvent', eventName: 'cart-add', eventParams: { sku: 1 } }]
        }
      ]
    });
    await dispatchNodeTrigger(
      btn,
      'click',
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined
      },
      rt,
      { bus }
    );
    expect(seen).toEqual([{ sku: 1 }]);
  });

  it('dispatchNodeTrigger hoverEnter', async () => {
    const nav = vi.fn();
    const btn = node({
      id: 'h1',
      events: [
        {
          id: 'e-h',
          trigger: 'hoverEnter',
          actions: [{ type: 'navigate', targetId: 'page-h' }]
        }
      ]
    });
    const ok = await dispatchNodeTrigger(btn, 'hoverEnter', {
      navigate: nav,
      back: () => undefined,
      openUrl: () => undefined
    });
    expect(ok).toBe(true);
    expect(nav).toHaveBeenCalledWith('page-h', undefined);
  });

  it('eventsForTrigger：keyDown 按 event.code 精确匹配', () => {
    const btn = node({
      id: 'k1',
      events: [
        {
          id: 'e-space',
          trigger: 'keyDown',
          triggerParam: 'Space',
          actions: [{ type: 'navigate', targetId: 'p-space' }]
        },
        {
          id: 'e-enter',
          trigger: 'keyDown',
          triggerParam: 'Enter',
          actions: [{ type: 'navigate', targetId: 'p-enter' }]
        }
      ]
    });
    expect(eventsForTrigger(btn, 'keyDown')).toHaveLength(2);
    expect(eventsForTrigger(btn, 'keyDown', 'Space')).toHaveLength(1);
    expect(eventsForTrigger(btn, 'keyDown', 'Space')[0]!.id).toBe('e-space');
    expect(eventsForTrigger(btn, 'keyDown', 'Escape')).toHaveLength(0);
  });

  it('dispatchNodeTrigger longPress / keyDown(triggerParam)', async () => {
    const nav = vi.fn();
    const btn = node({
      id: 'lp1',
      events: [
        {
          id: 'e-lp',
          trigger: 'longPress',
          triggerParam: 600,
          actions: [{ type: 'navigate', targetId: 'p-lp' }]
        },
        {
          id: 'e-kd',
          trigger: 'keyDown',
          triggerParam: 'KeyA',
          actions: [{ type: 'navigate', targetId: 'p-a' }]
        }
      ]
    });
    expect(
      await dispatchNodeTrigger(btn, 'longPress', {
        navigate: nav,
        back: () => undefined,
        openUrl: () => undefined
      })
    ).toBe(true);
    expect(nav).toHaveBeenCalledWith('p-lp', undefined);
    nav.mockClear();
    expect(
      await dispatchNodeTrigger(
        btn,
        'keyDown',
        { navigate: nav, back: () => undefined, openUrl: () => undefined },
        undefined,
        { triggerParam: 'KeyA' }
      )
    ).toBe(true);
    expect(nav).toHaveBeenCalledWith('p-a', undefined);
    nav.mockClear();
    expect(
      await dispatchNodeTrigger(
        btn,
        'keyDown',
        { navigate: nav, back: () => undefined, openUrl: () => undefined },
        undefined,
        { triggerParam: 'KeyB' }
      )
    ).toBe(false);
    expect(nav).not.toHaveBeenCalled();
  });

  it('lowcode toast 仅开门后执行', async () => {
    const toast = vi.fn();
    await runActions(
      [{ type: 'toast', params: { message: 'hi' } }],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined,
        toast
      },
      { lowcode: false }
    );
    expect(toast).not.toHaveBeenCalled();
    await runActions(
      [{ type: 'toast', params: { message: 'hi' } }],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined,
        toast
      },
      { lowcode: true }
    );
    expect(toast).toHaveBeenCalledWith('hi');
  });

  it('页面生命周期 load→ready→show', async () => {
    const order: string[] = [];
    const rt = createEventRuntime('p1');
    await dispatchPageLifecycle(
      [
        {
          id: 'a',
          trigger: 'pageLoad',
          actions: [{ type: 'setVariable', variable: { id: 'phase', value: 'load' } }]
        },
        {
          id: 'b',
          trigger: 'pageReady',
          actions: [{ type: 'setVariable', variable: { id: 'phase', value: 'ready' } }]
        },
        {
          id: 'c',
          trigger: 'pageShow',
          actions: [{ type: 'setVariable', variable: { id: 'phase', value: 'show' } }]
        }
      ],
      {
        navigate: () => undefined,
        back: () => undefined,
        openUrl: () => undefined
      },
      rt
    );
    expect(rt.variables.get('phase')).toBe('show');
    expect(rt.seq).toBe(3);
    void order;
  });
});

describe('event/bus', () => {
  it('先注册先执行；off 后不再收到', () => {
    const bus = createEventBus();
    const log: string[] = [];
    const a = () => log.push('a');
    const b = () => log.push('b');
    bus.on('e', a);
    bus.on('e', b);
    bus.raise('e');
    expect(log).toEqual(['a', 'b']);
    bus.off('e', a);
    bus.raise('e');
    expect(log).toEqual(['a', 'b', 'b']);
  });
});
