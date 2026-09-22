/**
 * 性能面板采样生命周期：仅在开启时跑 rAF，关闭零开销。
 *
 * 20260922-chenweihua
 * 依赖：core/perfMonitor.ts
 * 被依赖：editor/index.vue、components/PerfPanel.vue
 * 约束：
 *   1. enabled=false 时必须 cancelAnimationFrame，禁止空转；tick 末尾再判 running，防关闭竞态复活。
 *   2. 重采样（内存/DOM）节流 PERF_HEAVY_INTERVAL_MS；轻量 FPS 节流 PERF_LIGHT_INTERVAL_MS。
 *   3. 渲染耗时由调用方 markRender 写入，本文件不 watch 文档。
 */

import { getCurrentScope, onScopeDispose, shallowRef, watch, type Ref, type ShallowRef } from 'vue';
import {
  PERF_HEAVY_INTERVAL_MS,
  PERF_LIGHT_INTERVAL_MS,
  countCanvasDom,
  createFrameRing,
  emptyPerfSnapshot,
  readJsHeapMb,
  roundPerf,
  type PerfSnapshot
} from '../core/perfMonitor';

export interface UsePerfPanelOptions {
  enabled: Ref<boolean>;
  /** 画布世界根（.studio-world）；未挂载时可为 null */
  canvasRoot: Ref<HTMLElement | null | undefined>;
  /** 文档对象数（O(1)，禁止触发排序/拷贝 computed） */
  objectCount: () => number;
}

export interface UsePerfPanelResult {
  snapshot: ShallowRef<PerfSnapshot>;
  /** 记录一次「文档变更 → DOM 刷新」耗时 */
  markRender: (ms: number) => void;
  /** 测试 / 手动停采样 */
  stop: () => void;
}

export function usePerfPanel(options: UsePerfPanelOptions): UsePerfPanelResult {
  const snapshot = shallowRef<PerfSnapshot>(emptyPerfSnapshot());
  const ring = createFrameRing();

  let rafId = 0;
  let lastFrameTs = 0;
  let lastLightTs = 0;
  let lastHeavyTs = 0;
  let lastRenderMs = 0;
  let running = false;

  function markRender(ms: number) {
    if (!(ms >= 0) || !Number.isFinite(ms)) return;
    // 切后台 / 长任务偶发尖刺封顶，避免面板显示天文数字
    lastRenderMs = Math.min(ms, 5000);
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameTs = 0;
    lastLightTs = 0;
    lastHeavyTs = 0;
    ring.clear();
  }

  function publish(now: number, heavy: boolean) {
    const fps = roundPerf(ring.fps());
    const frameMs = roundPerf(ring.lastMs());
    const renderMs = roundPerf(lastRenderMs);
    let memoryMb = snapshot.value.memoryMb;
    let domNodes = snapshot.value.domNodes;
    let studioDomNodes = snapshot.value.studioDomNodes;
    if (heavy) {
      const mem = readJsHeapMb();
      memoryMb = mem == null ? null : roundPerf(mem);
      const counted = countCanvasDom(options.canvasRoot.value ?? null);
      domNodes = counted.domNodes;
      studioDomNodes = counted.studioDomNodes;
    }
    snapshot.value = {
      fps,
      frameMs,
      renderMs,
      memoryMb,
      domNodes,
      objectCount: options.objectCount(),
      studioDomNodes,
      updatedAt: now
    };
  }

  function tick(now: number) {
    // 关闭后若仍有在途回调，直接丢弃，且不得再预约下一帧
    if (!running) {
      rafId = 0;
      return;
    }
    if (lastFrameTs > 0) ring.push(now - lastFrameTs);
    lastFrameTs = now;

    const needHeavy = lastHeavyTs === 0 || now - lastHeavyTs >= PERF_HEAVY_INTERVAL_MS;
    const needLight = lastLightTs === 0 || now - lastLightTs >= PERF_LIGHT_INTERVAL_MS;
    if (needHeavy) {
      lastHeavyTs = now;
      lastLightTs = now;
      publish(now, true);
    } else if (needLight) {
      lastLightTs = now;
      publish(now, false);
    }

    if (!running) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (running) return;
    running = true;
    ring.clear();
    lastFrameTs = 0;
    lastLightTs = 0;
    lastHeavyTs = 0;
    lastRenderMs = 0;
    snapshot.value = emptyPerfSnapshot(performance.now());
    rafId = requestAnimationFrame(tick);
  }

  const stopWatch = watch(
    options.enabled,
    on => {
      if (on) startLoop();
      else stopLoop();
    },
    { immediate: true }
  );

  function stop() {
    stopWatch();
    stopLoop();
  }

  if (getCurrentScope()) onScopeDispose(stop);

  return { snapshot, markRender, stop };
}
