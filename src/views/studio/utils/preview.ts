/**
 * 站内预览纯函数：路径、画框幻灯片、性能归属常量。
 *
 * 性能归属（文档 12 §3.2）：
 *   - 首屏可交互 → L9（≤ 1.5 s）；预览只读会话并行拉数、零写路径
 *   - 翻页 / F5 → L0（≤ 16 ms）：只改 viewport，不写 document store（红线 R2）
 *   - 画布渲染 → L4：复用 Dom 内核视口裁剪；预览禁编辑监听开销
 * 高并发：多标签只读、无 autosave/无协作写；同 revision 可走内存快照缓存（previewCache）
 *
 * 20260922-chenweihua（P1-T27-01）
 * 依赖：types/schema
 * 被依赖：preview/index、usePresentMode、route
 */

import type { ComponentSchema } from '../types/schema';

import { STUDIO_PREVIEW_PATH, studioPreviewPath } from '../route';

/** 预览路由 path 前缀（与 route.ts / customRoutes 一致） */
export { STUDIO_PREVIEW_PATH, studioPreviewPath };

/** 预览性能预算声明（设计门槛；压测钉死见 T27-03） */
export const PREVIEW_BUDGET = {
  /** L9 首屏可交互 */
  firstInteractiveMs: 1500,
  /** L0 幻灯片切页（仅 viewport） */
  slideChangeMs: 16,
  /** L4 预览稳态帧率目标 */
  steadyFps: 55
} as const;

/**
 * 当前页画框作幻灯片：稳定顺序 = zIndex 升序，同值按 id。
 * 不含 hidden；锁定仍可演示（只读）。
 */
export function listFrameSlides(nodes: readonly ComponentSchema[]): ComponentSchema[] {
  const frames = nodes.filter(
    n => (n.type === 'frame' || n.type === 'frameBoard') && !n.hidden
  );
  return frames.slice().sort((a, b) => {
    const dz = (a.zIndex ?? 0) - (b.zIndex ?? 0);
    if (dz !== 0) return dz;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** 幻灯片下标夹紧；空列表返回 -1 */
export function clampSlideIndex(index: number, length: number): number {
  if (length <= 0) return -1;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(length - 1, Math.trunc(index)));
}

/** 幻灯片世界矩形（供 fitToRect） */
export function slideWorldRect(node: ComponentSchema): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  return {
    left: node.left,
    top: node.top,
    width: Math.max(1, node.width),
    height: Math.max(1, node.height)
  };
}
