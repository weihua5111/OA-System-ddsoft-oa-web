/**
 * 设计画布响应式断点（文档 11 D17 / P2-T34-01）。
 * 与外壳视口分档（responsiveLayout）无关。
 * 20260923-chenweihua
 */

/** 页面级断点定义：按 minWidth 升序匹配；width 为生成画板参考宽 */
export interface DesignBreakpoint {
  id: string;
  name: string;
  /** 命中下界（含），CSS px */
  minWidth: number;
  /** 生成多断点画板时的目标宽 */
  width: number;
}

/**
 * 画板节点上的响应式组标记。
 * 同 groupId 的多个 frame 互为多断点版本。
 */
export interface FrameResponsiveMeta {
  groupId: string;
  breakpointId: string;
}

/**
 * 节点按最近祖先容器宽度决定是否参与渲染；未设置的边界表示无约束。
 * 20260923-chenweihua（P3-T39-08）
 */
export interface ContainerQuery {
  minWidth?: number;
  maxWidth?: number;
}
