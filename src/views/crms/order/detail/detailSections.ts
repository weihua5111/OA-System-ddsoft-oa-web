/**
 * 订单详情的信息段（基本信息 / 回款信息 / 审批信息 / 系统信息）
 *
 * 20261029-chenweihua：
 * - 七个状态变体的段落差别只有「有没有」，字段本身完全一样 ——
 *   所以字段定义集中在这里，页面按变体决定渲染哪几段，
 *   避免七个分支各写一遍字段、后端加了字段要改七处；
 * - 原型的字段名带全角冒号（「订单标题：」），这里原样保留，
 *   连「1级审批 ：」里那个多出来的空格也照抄 —— 原型两处文案不一致时按原文保留；
 * - 后端没回的字段**保留字段位并显示「—」**，并在段末尾如实说明，
 *   只有「付款方式」按原型示例取值（原型给的是「现金支付」，后端没有对应枚举）。
 */
import type { CrmApproval, CrmFollowup, CrmOrder, CrmPaymentPlan } from '@/types/api/crms';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { OrderInfoItem, OrderInfoSection } from './detailTypes';

/** 缺字段时的统一占位 */
const EMPTY = '—';

/** 审批状态文案（原型原文：「待审批(待2级审批)」） */
const APPROVAL_STATUS_TEXT: Record<string, string> = {
  approving: '待审批(待2级审批)',
  approved: '已通过',
  rejected: '被否决',
  returned: '被驳回',
  revoked: '已撤销'
};

/** 基本信息 */
export function buildBasicInfoItems(order: CrmOrder | null): OrderInfoItem[] {
  return [
    { label: '订单标题：', value: formatCrmText(order?.orderName) },
    { label: '关联客户：', value: formatCrmText(order?.customerName), link: 'customer' },
    { label: '关联商机：', value: formatCrmText(order?.opportunityName), link: 'opportunity' },
    { label: '产品记录：', value: `${order?.products?.length ?? 0}条` },
    { label: '订单总金额：', value: `¥ ${formatCrmAmount(order?.amount)}` },
    { label: '签单日期：', value: formatCrmDate(order?.orderDate) },
    { label: '订单类型：', value: EMPTY },
    { label: '开始日期：', value: EMPTY },
    { label: '到期日期：', value: EMPTY },
    { label: '客户签约人：', value: EMPTY },
    { label: '我方签约人：', value: EMPTY },
    // 20261029-chenweihua：付款方式后端没有对应枚举也没有字段，
    // 按复刻口径「没有后端映射的用原型原文」取原型的「现金支付」，
    // 并在这一段的说明里写清楚它是原型示例值。
    { label: '付款方式：', value: '现金支付' },
    { label: '归属人员：', value: formatCrmText(order?.ownerName) },
    { label: '备注信息：', value: formatCrmText(order?.remark) }
  ];
}

/** 回款信息（原型只有已通过分支有） */
export function buildPaymentInfoItems(order: CrmOrder | null, plans: CrmPaymentPlan[]): OrderInfoItem[] {
  const amount = order?.amount ?? 0;
  const paid = order?.paidAmount ?? 0;
  const invoiced = order?.invoicedAmount ?? 0;
  const dates = plans
    .map(item => item.planDate)
    .filter(Boolean)
    .sort();
  const deadline = dates.length ? formatCrmDate(dates.at(-1) ?? null) : EMPTY;
  const done = plans.filter(item => item.status === 'received').length;
  const overdue = plans.filter(item => item.status === 'overdue').length;
  return [
    { label: '回款计划：', value: `${plans.length}期` },
    { label: '回款截止日期：', value: deadline },
    { label: '已完成计划：', value: `${done}期` },
    { label: '已逾期计划：', value: `${overdue}期` },
    { label: '已回款金额：', value: `¥ ${formatCrmAmount(paid)}` },
    { label: '未回款金额：', value: `¥ ${formatCrmAmount(amount - paid)}` },
    { label: '已开票金额：', value: `¥ ${formatCrmAmount(invoiced)}` },
    { label: '未开票金额：', value: `¥ ${formatCrmAmount(amount - invoiced)}` }
  ];
}

/** 审批信息（原型待审批 / 审批中 / 被否决三个分支有） */
export function buildApprovalInfoItems(approval: CrmApproval | null): OrderInfoItem[] {
  const status = approval?.status ? (APPROVAL_STATUS_TEXT[approval.status] ?? approval.status) : EMPTY;
  return [
    { label: '提交人员：', value: formatCrmText(approval?.applicantName) },
    { label: '提交时间：', value: formatCrmDateTime(approval?.applyTime) },
    { label: '1级审批 ：', value: EMPTY },
    { label: '2级审批：', value: EMPTY },
    { label: '审批状态：', value: status },
    { label: '通知他人：', value: EMPTY }
  ];
}

/** 系统信息 */
export function buildSystemInfoItems(order: CrmOrder | null, followups: CrmFollowup[]): OrderInfoItem[] {
  const times = followups
    .map(item => item.followTime)
    .filter(Boolean)
    .sort();
  const next = followups
    .map(item => item.nextFollowupTime)
    .filter((value): value is string => Boolean(value))
    .sort();
  return [
    { label: '系统编号：', value: formatCrmText(order?.orderNo) },
    { label: '协作人员：', value: (order?.team ?? []).map(item => item.name).join('、') || EMPTY },
    { label: '所属部门：', value: EMPTY },
    { label: '创建人员：', value: EMPTY },
    { label: '前归属人：', value: EMPTY },
    { label: '前所属部门：', value: EMPTY },
    { label: '创建时间：', value: formatCrmDateTime(order?.createTime) },
    { label: '更新时间：', value: formatCrmDateTime(order?.updateTime) },
    { label: '最后跟进：', value: times.length ? formatCrmDateTime(times.at(-1) ?? null) : EMPTY },
    { label: '下次跟进：', value: next.length ? formatCrmDateTime(next.at(-1) ?? null) : EMPTY }
  ];
}

/** 基本信息段 */
export function buildBasicInfoSection(order: CrmOrder | null): OrderInfoSection {
  return {
    title: '基本信息',
    items: buildBasicInfoItems(order),
    tip: '订单类型 / 开始日期 / 到期日期 / 客户签约人 / 我方签约人后端未随订单返回，字段位保留待接入；付款方式无后端枚举，按原型示例取值「现金支付」展示。'
  };
}

/** 回款信息段 */
export function buildPaymentInfoSection(order: CrmOrder | null, plans: CrmPaymentPlan[]): OrderInfoSection {
  return {
    title: '回款信息',
    items: buildPaymentInfoItems(order, plans)
  };
}

/** 审批信息段 */
export function buildApprovalInfoSection(approval: CrmApproval | null): OrderInfoSection {
  return {
    title: '审批信息',
    items: buildApprovalInfoItems(approval),
    tip: '1 级 / 2 级审批人与「通知他人」需要多级审批轨迹，后端目前只有一条审批记录（进度总表 BP-04）。'
  };
}

/** 系统信息段 */
export function buildSystemInfoSection(order: CrmOrder | null, followups: CrmFollowup[]): OrderInfoSection {
  return {
    title: '系统信息',
    items: buildSystemInfoItems(order, followups),
    tip: '所属部门 / 创建人员 / 前归属人 / 前所属部门后端未随订单返回，字段位保留待接入。'
  };
}
