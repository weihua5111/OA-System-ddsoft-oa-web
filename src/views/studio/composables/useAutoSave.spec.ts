/**
 * useAutoSave：并发与 flush 语义
 *
 * 20260930-chenweihua
 * flush 的契约是「立即保存并等待完成」，但 run() 撞上 inFlight 会直接返回，
 * 于是 flush 曾经会在改动仍在飞的时候就 resolve —— 点预览、刷新前落库都会拿着旧状态继续。
 * 这里把「等到真正落库」钉住，防回归。
 */

import { effectScope } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import { useAutoSave } from './useAutoSave';

describe('composables/useAutoSave', () => {
  let scope: ReturnType<typeof effectScope> | null = null;

  afterEach(() => {
    scope?.stop();
    scope = null;
  });

  /** 建一个可控的自动保存：save 挂起直到手动放行，便于观察「在飞」窗口 */
  function createAutoSave(delay = 5) {
    let release: (() => void) | null = null;
    let calls = 0;
    scope = effectScope();
    const autosave = scope.run(() =>
      useAutoSave({
        delay,
        save: () => {
          calls += 1;
          return new Promise<number>(resolve => {
            release = () => resolve(calls);
          });
        }
      })
    )!;
    return {
      autosave,
      callsOf: () => calls,
      release: () => release?.()
    };
  }

  it('在飞时 flush 等到落库结束才 resolve，且不并发第二次保存', async () => {
    const { autosave, callsOf, release } = createAutoSave();
    autosave.schedule();
    // 等防抖自己触发，制造「一次保存在飞」的状态
    await new Promise<void>(resolve => {
      setTimeout(resolve, 20);
    });
    expect(callsOf()).toBe(1);

    let flushed = false;
    const pending = autosave.flush().then(() => {
      flushed = true;
    });
    // 保存还挂着，flush 不能提前 resolve
    await new Promise<void>(resolve => {
      setTimeout(resolve, 10);
    });
    expect(flushed).toBe(false);
    expect(callsOf()).toBe(1);

    release();
    await pending;
    expect(flushed).toBe(true);
    expect(callsOf()).toBe(1);
  });

  it('flush 取消防抖并立刻保存一次', async () => {
    const { autosave, callsOf, release } = createAutoSave(5000);
    autosave.schedule();
    const pending = autosave.flush();
    await new Promise<void>(resolve => {
      setTimeout(resolve, 10);
    });
    expect(callsOf()).toBe(1);
    release();
    await pending;
  });

  it('无脏标记时 flush 不发起保存', async () => {
    const { autosave, callsOf } = createAutoSave();
    await autosave.flush();
    expect(callsOf()).toBe(0);
  });

  /**
   * 20261029-chenweihua：force 的钉桩用例。
   *
   * 会话层自己维护一套 dirtyPageIds，与这里的 dirty 是两本账；自动保存的防抖轮在协作态
   * 会被判定「本轮成功」而把 dirty 清掉，会话层那条账却没销。两套账背离时，无参 flush
   * 直接空转 resolve（上一条用例钉的就是这个行为），用户点保存什么都没发生。
   * force=true 必须真的跑一轮，并且跑完不留下新脏账（否则每次点保存都多发一次请求）。
   */
  it('force=true：无脏标记也发起一轮，且成功后不再追加', async () => {
    const { autosave, callsOf, release } = createAutoSave(5000);
    const pending = autosave.flush(true);
    await new Promise<void>(resolve => {
      setTimeout(resolve, 10);
    });
    expect(callsOf()).toBe(1);

    release();
    await pending;
    // 强制轮干净落库：脏标记应已消费完，后续普通 flush 不该再发
    await autosave.flush();
    expect(callsOf()).toBe(1);
  });

  it('在飞期间产生的新改动，flush 会接着落库', async () => {
    // 防抖故意拉长：只有 flush 自己补的那一轮能立刻发出去，重排期那条路在测试窗口内不会到
    const { autosave, callsOf, release } = createAutoSave(5000);
    autosave.schedule();
    const first = autosave.flush();
    await new Promise<void>(resolve => {
      setTimeout(resolve, 10);
    });
    expect(callsOf()).toBe(1);

    autosave.schedule();
    const second = autosave.flush();
    release();
    await new Promise<void>(resolve => {
      setTimeout(resolve, 10);
    });
    expect(callsOf()).toBe(2);

    release();
    await second;
    await first;
    expect(callsOf()).toBe(2);
  });
});
