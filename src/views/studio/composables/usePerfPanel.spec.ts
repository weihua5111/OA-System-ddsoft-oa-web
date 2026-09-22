/**
 * usePerfPanel：关闭时不空转 rAF
 *
 * 20260922-chenweihua
 */

import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePerfPanel } from './usePerfPanel';

describe('composables/usePerfPanel', () => {
  let rafCb: FrameRequestCallback | null = null;
  let rafId = 1;

  beforeEach(() => {
    rafCb = null;
    rafId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCb = cb;
      rafId += 1;
      return rafId;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal('performance', {
      now: () => 1000,
      memory: { usedJSHeapSize: 32 * 1024 * 1024 }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enabled=false 时不注册 rAF；打开后采样；关闭取消', async () => {
    const scope = effectScope();
    const enabled = ref(false);
    const root = ref<HTMLElement | null>(null);
    const { snapshot, markRender } = scope.run(() =>
      usePerfPanel({
        enabled,
        canvasRoot: root,
        objectCount: () => 7
      })
    )!;

    await nextTick();
    expect(rafCb).toBeNull();
    expect(snapshot.value.objectCount).toBe(0);

    enabled.value = true;
    await nextTick();
    expect(rafCb).not.toBeNull();

    markRender(4.2);
    const first = rafCb!;
    rafCb = null;
    first(1016.7);
    expect(snapshot.value.objectCount).toBe(7);
    expect(snapshot.value.renderMs).toBe(4.2);
    expect(snapshot.value.memoryMb).toBe(32);

    enabled.value = false;
    await nextTick();
    expect(cancelAnimationFrame).toHaveBeenCalled();
    scope.stop();
  });

  it('关闭后在途 tick 不得再预约下一帧', async () => {
    const scope = effectScope();
    const enabled = ref(true);
    const root = ref<HTMLElement | null>(null);
    scope.run(() =>
      usePerfPanel({
        enabled,
        canvasRoot: root,
        objectCount: () => 0
      })
    );
    await nextTick();
    expect(rafCb).not.toBeNull();

    const mid = rafCb!;
    rafCb = null;
    // 模拟：tick 已入队，关闭发生在回调执行前
    enabled.value = false;
    await nextTick();
    mid(1100);
    expect(rafCb).toBeNull();
    scope.stop();
  });
});
