/**
 * 工单详情的状态变体
 *
 * 20261030-chenweihua：原型把「工单详情」导出了四张（待处理 / 被退回 / 已完结 / 发起人），
 * 四张的差异只在**页头标题与页头状态标签**，正文（基本信息 / 附件 / 查看记录 / 评论 / 动态）一样。
 * 后端 status 只有三个取值，加上「发起人视角」与「兜底」一共五个变体 ——
 * 页面标题按状态动态渲染，所以「变体 → 标题」集中在这张表里，
 * 页面只按变体取值，避免四个分支各写一遍标题、后端加一个状态就漏改一处。
 */

/** 状态变体 */
export type WorkOrderVariant = 'pending' | 'returned' | 'finished' | 'creator' | 'unknown';

/** 一个变体的版式配置 */
export interface WorkOrderVariantMeta {
  /** 变体 */
  variant: WorkOrderVariant;
  /** 对应的原型页名 */
  protoPage: string;
  /** 面包屑上的页面标题（原型原文，如「工单详情(待处理)」） */
  pageTitle: string;
  /** 页头状态标签文案 */
  statusLabel: string;
}

/**
 * 5 个变体的配置表。
 *
 * 20261030-chenweihua：《工单详情_被退回_》这一张的状态标签写的是「待处理」——
 * 原型认为「被退回」的工单又回到等待处理的状态（当前状态那一格写「待处理(共间隔12小时30分钟)」），
 * 这里按原文保留，不改成「被退回」。
 */
export const WORK_ORDER_VARIANT_META: Record<WorkOrderVariant, WorkOrderVariantMeta> = {
  pending: {
    variant: 'pending',
    protoPage: '工单详情_待处理_',
    pageTitle: '工单详情(待处理)',
    statusLabel: '待处理'
  },
  returned: {
    variant: 'returned',
    protoPage: '工单详情_被退回_',
    pageTitle: '工单详情(被退回)',
    statusLabel: '待处理'
  },
  finished: {
    variant: 'finished',
    protoPage: '工单详情_已完结_',
    pageTitle: '工单详情(已完结)',
    statusLabel: '已完结'
  },
  creator: {
    variant: 'creator',
    protoPage: '工单详情_发起人_',
    pageTitle: '工单详情(发起人)',
    statusLabel: '待处理'
  },
  unknown: {
    variant: 'unknown',
    protoPage: '工单详情_待处理_',
    pageTitle: '工单详情(处理中)',
    statusLabel: '处理中'
  }
};

/** 变体判定需要的事实 */
export interface WorkOrderVariantContext {
  /** 后端 status */
  status?: string | null;
  /** 当前用户是不是这张工单的发起人 */
  isCreator?: boolean;
}

/**
 * 由后端状态 + 「我是不是发起人」定出状态变体。
 *
 * 20261030-chenweihua：发起人视角优先于「待处理」——
 * 本人发起且工单还在处理中时，原型给的是《工单详情_发起人_》那张（页头给的是撤销工单）。
 */
export function resolveWorkOrderVariant(context: WorkOrderVariantContext): WorkOrderVariant {
  const status = context.status;
  if (status === 'finished') return 'finished';
  if (status === 'returned') return 'returned';
  if (status === 'pending') return context.isCreator ? 'creator' : 'pending';
  return 'unknown';
}
