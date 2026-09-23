/**
 * 调试断点门闩单测。20260923-chenweihua
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  beginDebugChain,
  debugContinue,
  debugStep,
  endDebugChain,
  getDebugGateMode,
  getPausedAction,
  isDebugBreakEnabled,
  releaseDebugWaiters,
  resetDebugGate,
  setDebugBreakEnabled,
  waitDebugContinue
} from './debugGate';

describe('event/debugGate', () => {
  beforeEach(() => {
    resetDebugGate();
  });

  it('关闭时 wait 立即返回', async () => {
    await waitDebugContinue('navigate');
    expect(getPausedAction()).toBeNull();
  });

  it('开启后挂起，continue 放行', async () => {
    setDebugBreakEnabled(true);
    expect(isDebugBreakEnabled()).toBe(true);
    let done = false;
    const p = waitDebugContinue('setText').then(() => {
      done = true;
    });
    expect(done).toBe(false);
    expect(getPausedAction()).toBe('setText');
    debugContinue();
    await p;
    expect(done).toBe(true);
  });

  it('step 放行一次；continue 后本链跑完，下链再停', async () => {
    setDebugBreakEnabled(true);
    const p1 = waitDebugContinue('a');
    debugStep();
    await p1;
    const p2 = waitDebugContinue('b');
    expect(getPausedAction()).toBe('b');
    debugContinue();
    await p2;
    beginDebugChain();
    endDebugChain();
    const p3 = waitDebugContinue('c');
    expect(getPausedAction()).toBe('c');
    debugContinue();
    await p3;
  });

  it('嵌套 endDebugChain 不打断 continue 的 run 模式', async () => {
    setDebugBreakEnabled(true);
    beginDebugChain();
    const p1 = waitDebugContinue('outer');
    debugContinue();
    await p1;
    expect(getDebugGateMode()).toBe('run');
    beginDebugChain();
    endDebugChain(); // 内层
    expect(getDebugGateMode()).toBe('run');
    endDebugChain(); // 外层
    expect(getDebugGateMode()).toBe('step');
  });

  it('多链排队：后到的不会踩掉先前 waiter', async () => {
    setDebugBreakEnabled(true);
    let aDone = false;
    let bDone = false;
    const pa = waitDebugContinue('a').then(() => {
      aDone = true;
    });
    const pb = waitDebugContinue('b').then(() => {
      bDone = true;
    });
    expect(getPausedAction()).toBe('a');
    debugStep();
    await pa;
    expect(aDone).toBe(true);
    expect(bDone).toBe(false);
    expect(getPausedAction()).toBe('b');
    debugStep();
    await pb;
    expect(bDone).toBe(true);
  });

  it('releaseDebugWaiters 放行且不断开断点', async () => {
    setDebugBreakEnabled(true);
    let done = false;
    const p = waitDebugContinue('x').then(() => {
      done = true;
    });
    releaseDebugWaiters();
    await p;
    expect(done).toBe(true);
    expect(isDebugBreakEnabled()).toBe(true);
  });
});
