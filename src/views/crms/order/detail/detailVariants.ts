/**
 * 订单详情 7 个状态变体的版式配置
 *
 * 20261029-chenweihua：
 * - 原型把同一张订单详情页导出了 7 张：未提交 / 待审批 / 审批中 / 已通过 / 已撤销 /
 *   被否决 / 被驳回。每张的**差异只在三处**：页头动作、阶段条、段落有无 ——
 *   基本信息 / 系统信息 / 订单动态 三个段七张都有，审批信息只有待审批、审批中、被否决有，
 *   回款信息只有已通过有，阶段条只有未提交、待审批、审批中有；
 * - 后端只有一个 `approving` 状态，原型的「待审批」与「审批中」是同一状态的两个导出：
 *   待审批 = 当前用户就是这张审批单的当前审批人（页头给「审批通过 / 审批否决 / 转他人审批」），
 *   审批中 = 审批已经流转到别人手上（页头只给「撤销审批」）。
 *   这里用「当前用户是不是当前审批人」把它拆开，拆不开时（没有审批单）按待审批处理。
 */
import type { OrderDetailVariant } from './detailTypes';

/** 页头动作键 */
export type OrderActionKey =
  | 'add'
  | 'writeFollowup'
  | 'newTask'
  | 'transfer'
  | 'team'
  | 'rejectApproval'
  | 'approve'
  | 'veto'
  | 'transferApproval'
  | 'revoke'
  | 'edit'
  | 'submit'
  | 'remove';

/** 阶段条上某一段的状态 */
export type OrderStepState = 'done' | 'active' | 'todo';

/** 一个状态变体的版式配置 */
export interface OrderVariantMeta {
  /** 变体 */
  variant: OrderDetailVariant;
  /** 对应的原型页名 */
  protoPage: string;
  /** 原型面包屑上的页面标题（如「订单详情(已通过)」） */
  pageTitle: string;
  /** 页头状态标签文案 */
  statusLabel: string;
  /** 页头状态标签的语义色 code（交给 CrmStatusTag） */
  statusCode: string;
  /** 页头动作（顺序与原型一致） */
  actions: OrderActionKey[];
  /** 是否给阶段条 */
  showStageSteps: boolean;
  /** 阶段条每一段的状态 */
  stepStates: OrderStepState[];
  /** 是否给「回款信息」段（原型只有已通过有） */
  showPaymentInfo: boolean;
  /** 是否给「审批信息」段（原型待审批 / 审批中 / 被否决有） */
  showApprovalInfo: boolean;
  /** 订单动态上是否给「只看跟进 / 写跟进」（原型只有已通过有） */
  showDynamicToolbar: boolean;
  /** 能不能编辑订单（审批中的订单不能改） */
  canEdit: boolean;
  /** 能不能删除订单（审批中 / 已通过的不能删） */
  canDelete: boolean;
  /** 能不能提交审批 */
  canSubmit: boolean;
}

/** 阶段条的四段（原型文案） */
export const ORDER_STAGE_STEPS = ['提交审批', '1级审批', '2级审批', '审批完成'];

/** 四段全灰（还没提交） */
const STEPS_TODO: OrderStepState[] = ['todo', 'todo', 'todo', 'todo'];

/** 提交审批 / 1级审批已过，停在 2级审批 */
const STEPS_IN_PROGRESS: OrderStepState[] = ['done', 'done', 'active', 'todo'];

/** 四段全过 */
const STEPS_DONE: OrderStepState[] = ['done', 'done', 'done', 'done'];

/** 7 个状态变体的配置表 */
export const ORDER_VARIANT_META: Record<OrderDetailVariant, OrderVariantMeta> = {
  unsubmitted: {
    variant: 'unsubmitted',
    protoPage: '订单详情_未提交_',
    pageTitle: '订单详情(未提交)',
    statusLabel: '未提交',
    statusCode: 'unsubmitted',
    actions: ['edit', 'submit', 'remove'],
    showStageSteps: true,
    stepStates: STEPS_TODO,
    showPaymentInfo: false,
    showApprovalInfo: false,
    showDynamicToolbar: false,
    canEdit: true,
    canDelete: true,
    canSubmit: true
  },
  pending: {
    variant: 'pending',
    protoPage: '订单详情_待审批_',
    pageTitle: '订单详情(待审批)',
    statusLabel: '待审批(待2级审批)',
    statusCode: 'approving',
    actions: ['approve', 'veto', 'transferApproval', 'edit'],
    showStageSteps: true,
    stepStates: STEPS_IN_PROGRESS,
    showPaymentInfo: false,
    showApprovalInfo: true,
    showDynamicToolbar: false,
    canEdit: false,
    canDelete: false,
    canSubmit: false
  },
  inProgress: {
    variant: 'inProgress',
    protoPage: '订单详情_审批中_',
    pageTitle: '订单详情(审批中)',
    statusLabel: '待审批(待2级审批)',
    statusCode: 'approving',
    actions: ['revoke'],
    showStageSteps: true,
    stepStates: STEPS_IN_PROGRESS,
    showPaymentInfo: false,
    showApprovalInfo: true,
    showDynamicToolbar: false,
    canEdit: false,
    canDelete: false,
    canSubmit: false
  },
  approved: {
    variant: 'approved',
    protoPage: '订单详情_已通过_',
    pageTitle: '订单详情(已通过)',
    statusLabel: '已通过',
    statusCode: 'approved',
    actions: ['add', 'writeFollowup', 'newTask', 'transfer', 'team', 'rejectApproval', 'edit', 'remove'],
    showStageSteps: false,
    stepStates: STEPS_DONE,
    showPaymentInfo: true,
    showApprovalInfo: false,
    showDynamicToolbar: true,
    canEdit: true,
    canDelete: false,
    canSubmit: false
  },
  revoked: {
    variant: 'revoked',
    protoPage: '订单详情_已撤销_',
    pageTitle: '订单详情(已撤销)',
    statusLabel: '已撤销',
    statusCode: 'revoked',
    actions: ['edit', 'submit', 'remove'],
    showStageSteps: false,
    stepStates: STEPS_TODO,
    showPaymentInfo: false,
    showApprovalInfo: false,
    showDynamicToolbar: false,
    canEdit: true,
    canDelete: true,
    canSubmit: true
  },
  rejected: {
    variant: 'rejected',
    protoPage: '订单详情_被否决_',
    pageTitle: '订单详情(被否决)',
    statusLabel: '被否决',
    statusCode: 'rejected',
    actions: ['edit', 'submit', 'remove'],
    showStageSteps: false,
    stepStates: STEPS_TODO,
    showPaymentInfo: false,
    showApprovalInfo: true,
    showDynamicToolbar: false,
    canEdit: true,
    canDelete: true,
    canSubmit: true
  },
  returned: {
    variant: 'returned',
    protoPage: '订单详情_被驳回_',
    pageTitle: '订单详情(被驳回)',
    statusLabel: '被驳回',
    statusCode: 'returned',
    actions: ['edit', 'submit', 'remove'],
    showStageSteps: false,
    stepStates: STEPS_TODO,
    showPaymentInfo: false,
    showApprovalInfo: false,
    showDynamicToolbar: false,
    canEdit: true,
    canDelete: true,
    canSubmit: true
  }
};

/** 拆「待审批 / 审批中」需要的两个事实 */
export interface OrderVariantContext {
  /** 有没有在流转的审批单 */
  hasApproval?: boolean;
  /** 当前用户是不是这张审批单的当前审批人 */
  isCurrentApprover?: boolean;
}

/**
 * 由后端状态 + 「当前用户是不是当前审批人」定出状态变体。
 *
 * @param orderStatus 后端的 orderStatus
 * @param context 审批单与当前审批人的情况
 */
export function resolveOrderVariant(
  orderStatus?: string | null,
  context: OrderVariantContext = {}
): OrderDetailVariant {
  switch (orderStatus) {
    case 'approving':
      // 20261029-chenweihua：没有审批单时按「待审批」处理 ——
      // 没人可审的时候只给「撤销审批」，提交人连撤回都做不了。
      if (!context.hasApproval) return 'pending';
      return context.isCurrentApprover ? 'pending' : 'inProgress';
    case 'approved':
      return 'approved';
    case 'revoked':
      return 'revoked';
    case 'rejected':
      return 'rejected';
    case 'returned':
      return 'returned';
    case 'unsubmitted':
      return 'unsubmitted';
    default:
      return 'unsubmitted';
  }
}
