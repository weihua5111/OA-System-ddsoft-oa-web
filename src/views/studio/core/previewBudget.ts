/**
 * 预览性能预算与基准场景（P1-T27-03 / 文档 11 §7.12 13.7）。
 *
 * 对齐文档 12 §3.2：
 *   L9 首屏 ≤ 1.5 s · L0 切页 ≤ 16 ms · L4 稳态 ≥ 55 fps
 * 高并发：同机多标签只读 + 快照缓存命中；不写 document（红线 R2）。
 *
 * 本文件只声明预算与场景；浏览器压测脚本另开。单测用「纯函数微基准」守住算法侧。
 *
 * 20260922-chenweihua
 * 依赖：无
 * 被依赖：utils/preview、preview/index、previewBudget.spec
 */

/** 预览分层预算（设计门槛；数值与文档 12 对齐） */
export const PREVIEW_BUDGET = {
  /** L9：首屏可交互（壳可见 + 首批节点上屏） */
  firstInteractiveMs: 1500,
  /** L0：幻灯片切页（仅 viewport.fitToRect，禁止写 store） */
  slideChangeMs: 16,
  /** L4：预览稳态帧率目标 */
  steadyFps: 55,
  /** 同机并发只读标签建议上限（再多依赖 CDN/边缘，见 13.8） */
  concurrentTabsSoft: 8,
  /** 快照缓存容量（与 previewCache.MAX 对齐） */
  snapshotCacheEntries: 8,
  /** 缓存命中时首屏目标（本地复用，应远低于冷启动） */
  cacheHitFirstInteractiveMs: 200
} as const;

export type PreviewScenarioId = 'S-small' | 'S-medium' | 'S-large';

export interface PreviewScenario {
  id: PreviewScenarioId;
  /** 场景说明 */
  label: string;
  /** 合成节点数（基准生成器用） */
  nodeCount: number;
  /** 画框幻灯片数 */
  frameCount: number;
  /** listFrameSlides 纯函数上限（ms） */
  listSlidesBudgetMs: number;
}

/**
 * 基准场景表：CI 单测按此规模合成数据，浏览器压测同 id。
 * 节点量级对齐文档 12 L4（300 / 1000）的预览侧切片。
 */
export const PREVIEW_SCENARIOS: readonly PreviewScenario[] = [
  {
    id: 'S-small',
    label: '小稿：≤50 节点 / 3 画框',
    nodeCount: 50,
    frameCount: 3,
    listSlidesBudgetMs: 2
  },
  {
    id: 'S-medium',
    label: '中稿：300 节点 / 12 画框（L4 拖拽同级）',
    nodeCount: 300,
    frameCount: 12,
    listSlidesBudgetMs: 4
  },
  {
    id: 'S-large',
    label: '大稿：1000 节点 / 40 画框（预览裁剪压力）',
    nodeCount: 1000,
    frameCount: 40,
    listSlidesBudgetMs: 8
  }
] as const;

export function previewScenarioById(id: PreviewScenarioId): PreviewScenario {
  const hit = PREVIEW_SCENARIOS.find(s => s.id === id);
  if (!hit) throw new Error(`unknown preview scenario: ${id}`);
  return hit;
}

/** 给 DOM data-* / 压测脚本读的扁平声明 */
export function previewBudgetDigest(): string {
  return `L9≤${PREVIEW_BUDGET.firstInteractiveMs}ms;L0≤${PREVIEW_BUDGET.slideChangeMs}ms;L4≥${PREVIEW_BUDGET.steadyFps}fps;tabs≤${PREVIEW_BUDGET.concurrentTabsSoft}`;
}
