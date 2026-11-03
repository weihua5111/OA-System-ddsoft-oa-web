/**
 * 订单详情的页头动作
 *
 * 20261029-chenweihua：
 * - 七个状态变体的页头按钮**完全由原型决定**，这里只把「原型要什么」翻译成按钮，
 *   可见性（权限）与禁用态（后端能力）也一起算好，页面拿到就能直接摆；
 * - 后端没有的能力保留按钮并说明原因（进度总表 BP 编号），不给一个点了没反应的按钮。
 *
 * 20261104-chenweihua（BP-04）：
 * - **禁用态改由服务端下发的 actions 决定**。此前 canEdit / canDelete / canSubmit
 *   是前端按状态变体写死的常量，而服务端另有一套判定 ——
 *   两边走偏就出现「按钮能点、点了报状态不允许」。
 *   现在按钮**长什么样**仍由原型决定，**能不能点**由服务端说了算。
 * - 「驳回审批」「转他人审批」此前是写死的置灰按钮（注释写着「后端尚未提供」），
 *   BP-04 补上了这两条路径，改为按 actions 决定启用还是置灰。
 */
import { ORDER_PERMS } from '@/views/crms/order/perms';
import type { CrmDocAction } from '@/types/api/crms';
import type { OrderActionView } from './detailTypes';
import type { OrderVariantMeta } from './detailVariants';

/** 「添加」下拉的选项（Axure 注释原文：工单 / 回款 / 发票 / 费用 / 退款） */
const ADD_OPTIONS = [
  { label: '工单', key: 'workOrder' },
  { label: '回款', key: 'payment' },
  { label: '发票', key: 'invoice' },
  { label: '费用', key: 'expense' },
  { label: '退款', key: 'refund' }
];

/** 「新建任务」下拉的选项（Axure 注释原文：跟进任务 / 普通任务） */
const TASK_OPTIONS = [
  { label: '跟进任务', key: 'followup' },
  { label: '普通任务', key: 'normal' }
];

/** 算按钮要的条件 */
export interface OrderActionParams {
  /** 当前状态变体的版式配置 */
  meta: OrderVariantMeta;
  /** 20261104-chenweihua（BP-04）：服务端下发的可执行动作码 */
  actions: CrmDocAction[];
  /** 权限判断 */
  hasAuth: (code: string) => boolean;
}

/** 按状态变体算出页头动作 */
export function buildOrderActions(params: OrderActionParams): OrderActionView[] {
  const list: OrderActionView[] = [];
  params.meta.actions.forEach(key => {
    const action = buildOne(key, params);
    if (action) list.push(action);
  });
  return list;
}

/** 服务端是否放行这个动作 */
function allowed(params: OrderActionParams, action: CrmDocAction): boolean {
  return params.actions.includes(action);
}

/** 单个动作 */
function buildOne(key: string, params: OrderActionParams): OrderActionView | null {
  const approvalAction = buildApprovalAction(key, params);
  if (approvalAction) return approvalAction;
  switch (key) {
    case 'add':
      return { key, label: '添加 ▾', dropdown: ADD_OPTIONS };
    case 'writeFollowup':
      if (!params.hasAuth(ORDER_PERMS.followupAdd.code)) return null;
      return { key, label: '写新跟进' };
    case 'newTask':
      return { key, label: '新建任务 ▾', dropdown: TASK_OPTIONS };
    case 'transfer':
      return { key, label: '转移订单', disabled: !allowed(params, 'transfer') };
    case 'team':
      if (!params.hasAuth(ORDER_PERMS.edit.code)) return null;
      return { key, label: '添加协作' };
    case 'edit':
      if (!params.hasAuth(ORDER_PERMS.edit.code)) return null;
      return { key, label: '编辑订单', disabled: !allowed(params, 'edit') };
    case 'submit':
      if (!params.hasAuth(ORDER_PERMS.submit.code)) return null;
      return { key, label: '提交审批', disabled: !allowed(params, 'submit') };
    case 'remove':
      if (!params.hasAuth(ORDER_PERMS.remove.code)) return null;
      return { key, label: '删除订单', disabled: !allowed(params, 'remove') };
    default:
      return null;
  }
}

/** 审批类动作（单独一个函数：审批这一类要判的分支多，合在一起复杂度会超限） */
function buildApprovalAction(key: string, params: OrderActionParams): OrderActionView | null {
  switch (key) {
    case 'approve':
      if (!params.hasAuth(ORDER_PERMS.approve.code)) return null;
      return { key, label: '审批通过', type: 'primary', disabled: !allowed(params, 'approve') };
    case 'veto':
      if (!params.hasAuth(ORDER_PERMS.approve.code)) return null;
      return { key, label: '审批否决', disabled: !allowed(params, 'veto') };
    case 'rejectApproval':
      // 20261104-chenweihua（BP-04）：后端补上了「已通过 → 驳回审批」这条路径，
      // 按钮不再写死置灰；能不能驳回由服务端下发的动作决定。
      return {
        key,
        label: '驳回审批',
        disabled: !allowed(params, 'return'),
        tooltip: allowed(params, 'return') ? undefined : '当前状态不允许驳回审批（只有审批中或已通过的订单能驳回）'
      };
    case 'transferApproval':
      // 20261104-chenweihua（BP-04）：后端补上了「转他人审批」端点
      // （1 级审批人把单子转给 2 级审批人）。
      return {
        key,
        label: '转他人审批',
        disabled: !allowed(params, 'transfer_approval'),
        tooltip: allowed(params, 'transfer_approval')
          ? undefined
          : '当前状态不允许转他人审批（只有当前审批人能转，且单据要在审批中）'
      };
    case 'revoke':
      if (!params.hasAuth(ORDER_PERMS.approvalRevoke.code)) return null;
      return { key, label: '撤销审批', disabled: !allowed(params, 'revoke') };
    default:
      return null;
  }
}
