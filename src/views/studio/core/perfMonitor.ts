/**
 * 性能面板采样：环形帧耗时 + 堆内存 / DOM 计数只读快照。
 *
 * 20260922-chenweihua
 * 依赖：无
 * 被依赖：composables/usePerfPanel.ts、perfMonitor.spec.ts
 * 约束：
 *   1. 纯函数 / 无 rAF：开销只在调用方「面板打开」时产生。
 *   2. 环形缓冲定长，push 为 O(1)，禁止 shift/数组扩容。
 *   3. DOM 遍历只扫给定根，单次走树，不出 document 全树。
 */

/** 帧耗时环形容量：约 1s@60Hz，够算稳定 FPS */
export const PERF_FRAME_RING = 60;

/** 重采样间隔（内存 / DOM）：避免走树每帧跑 */
export const PERF_HEAVY_INTERVAL_MS = 500;

/** 轻量 UI 刷新间隔：FPS 数字不必每帧驱动 Vue */
export const PERF_LIGHT_INTERVAL_MS = 100;

export interface PerfSnapshot {
  /** 近窗平均帧率 */
  fps: number;
  /** 最近一帧耗时 ms */
  frameMs: number;
  /** 最近一次文档变更 → nextTick 耗时 ms（近似渲染） */
  renderMs: number;
  /** JS 堆占用 MB；Chrome 外常为 null */
  memoryMb: number | null;
  /** 画布世界子树元素数（含非节点） */
  domNodes: number;
  /** 文档层对象数（数据真源，非 DOM） */
  objectCount: number;
  /** 带 data-node-id 的 DOM 节点数 */
  studioDomNodes: number;
  updatedAt: number;
}

export function emptyPerfSnapshot(now = 0): PerfSnapshot {
  return {
    fps: 0,
    frameMs: 0,
    renderMs: 0,
    memoryMb: null,
    domNodes: 0,
    objectCount: 0,
    studioDomNodes: 0,
    updatedAt: now
  };
}

/** 定长环形缓冲：存帧间隔 ms */
export interface FrameRing {
  push(dtMs: number): void;
  /** 近窗平均 FPS；样本不足返回 0 */
  fps(): number;
  lastMs(): number;
  clear(): void;
  size(): number;
}

export function createFrameRing(capacity = PERF_FRAME_RING): FrameRing {
  const buf = new Float64Array(capacity);
  let write = 0;
  let count = 0;

  return {
    push(dtMs: number) {
      // 异常大间隔（切后台）不入环，避免把 FPS 拉成个位数假象
      if (!(dtMs > 0) || dtMs > 250) return;
      buf[write] = dtMs;
      write = (write + 1) % capacity;
      if (count < capacity) count += 1;
    },
    fps() {
      if (count < 2) return 0;
      let sum = 0;
      for (let i = 0; i < count; i += 1) sum += buf[i]!;
      const avg = sum / count;
      return avg > 0 ? 1000 / avg : 0;
    },
    lastMs() {
      if (count === 0) return 0;
      const idx = (write - 1 + capacity) % capacity;
      return buf[idx]!;
    },
    clear() {
      write = 0;
      count = 0;
    },
    size() {
      return count;
    }
  };
}

/** Chrome `performance.memory`；其它浏览器返回 null */
export function readJsHeapMb(): number | null {
  const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  if (!mem || typeof mem.usedJSHeapSize !== 'number') return null;
  return mem.usedJSHeapSize / (1024 * 1024);
}

/**
 * 单次走树统计画布世界 DOM（禁止两次 querySelectorAll）。
 * studioDomNodes：带 data-node-id；domNodes：全部元素后代。
 */
export function countCanvasDom(root: ParentNode | null): { domNodes: number; studioDomNodes: number } {
  if (!root || !(root instanceof Element || root instanceof DocumentFragment)) {
    return { domNodes: 0, studioDomNodes: 0 };
  }
  let domNodes = 0;
  let studioDomNodes = 0;
  const walk = (node: Element) => {
    domNodes += 1;
    if (node.hasAttribute('data-node-id')) studioDomNodes += 1;
    const children = node.children;
    for (let i = 0; i < children.length; i += 1) walk(children[i]!);
  };
  const list = root.children;
  for (let i = 0; i < list.length; i += 1) walk(list[i]!);
  return { domNodes, studioDomNodes };
}

/** 展示用四舍五入：fps/ms 一位小数，避免面板抖动噪音 */
export function roundPerf(n: number, digits = 1): number {
  if (!Number.isFinite(n)) return 0;
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}
