/**
 * 审批列表的列定义（按审批单业务类型）
 *
 * 20261029-chenweihua：
 * 原型里九张审批列表页（请假 / 出差 / 借款 / 请示 / 拜访 / 回款 / 退款 / 报销 / 订单）
 * 是**同一套版式、九套列** —— 工具栏、筛选行、底栏都一样，只有表格的列不一样。
 * 所以这里只把「列」抽成定义，页面共用一份。
 *
 * <p><b>取值的九种来源</b>：审批单表里能直接取的（单号 / 关联业务 / 金额 / 提交人 /
 * 部门 / 提交时间 / 审批时间 / 状态）与放在 form_data 里的（各类型的专有字段），
 * 用 source 区分，渲染时分开取。
 *
 * 20261103-chenweihua（BP-03）：
 * 九张审批页的表头已按原型**逐页对齐**。对齐的依据是原型页面上**画出来的那几列**
 * （「表格自定义列头组件」在页面上的渲染结果），不是组件说明里的「自定义列项」——
 * 后者是列设置可选的全集，比页面上多几列（例如请假审批的「关联业务 / 审批人员」）。
 * 两者混用会让页面上多出原型没有的列。
 * 因此这里不用一段公共尾巴拼装，而是每类把自己的列按原型顺序列全。
 */

/** 取值来源 */
export type CrmApprovalListSource =
  'form' | 'serial' | 'bizName' | 'bizAmount' | 'applicant' | 'dept' | 'applyTime' | 'approveTime' | 'status';

/** 一列的定义 */
export type CrmApprovalListColumn = {
  /** form 模式下是 form_data 的键；其余模式是内部标识 */
  key: string;
  title: string;
  width: number;
  source: CrmApprovalListSource;
  /** 金额 / 日期 / 天数的展示口径 */
  format?: 'text' | 'money' | 'datetime' | 'days';
};

/** 一类审批单的列表定义 */
export type CrmApprovalListMeta = {
  /** 后端 bizType */
  bizType: 'order' | 'payment' | 'refund' | 'reimbursement' | 'leave' | 'travel' | 'loan' | 'request' | 'visit';
  /** 页面标题 */
  label: string;
  /** 详情页标题 */
  detailTitle: string;
  /** 表格列 */
  columns: CrmApprovalListColumn[];
  /** 这一类的申请类型（用于详情页渲染「基本信息」区） */
  applyKind: 'leave' | 'travel' | 'loan' | 'instruct' | 'visit' | null;
};

/** 审批类型列（办公审批页写「审批类型」，原型九页都是这个叫法） */
const STATUS: CrmApprovalListColumn = { key: 'status', title: '审批类型', width: 110, source: 'status' };
/** 提交时间列 */
const APPLY_TIME: CrmApprovalListColumn = {
  key: 'applyTime',
  title: '提交时间',
  width: 160,
  source: 'applyTime',
  format: 'datetime'
};
/** 审批时间列（只有办公审批页与报销审批页有） */
const APPROVE_TIME: CrmApprovalListColumn = {
  key: 'approveTime',
  title: '审批时间',
  width: 160,
  source: 'approveTime',
  format: 'datetime'
};
/** 提交人员列（订单审批用的是「创建人员」，所以那一类不共用这列） */
const APPLICANT: CrmApprovalListColumn = { key: 'applicantName', title: '提交人员', width: 110, source: 'applicant' };
/** 创建人员列（订单审批专用） */
const CREATOR: CrmApprovalListColumn = { key: 'applicantName', title: '创建人员', width: 110, source: 'applicant' };

export const CRM_APPROVAL_LIST_META: CrmApprovalListMeta[] = [
  {
    bizType: 'leave',
    label: '请假审批',
    detailTitle: '请假申请详情',
    applyKind: 'leave',
    columns: [
      { key: 'leaveType', title: '请假类型', width: 110, source: 'form' },
      { key: 'leaveReason', title: '请假原因', width: 180, source: 'form' },
      { key: 'leaveDays', title: '请假天数', width: 100, source: 'form', format: 'days' },
      APPLICANT,
      STATUS,
      APPLY_TIME,
      APPROVE_TIME
    ]
  },
  {
    bizType: 'travel',
    label: '出差审批',
    detailTitle: '出差审批详情',
    applyKind: 'travel',
    columns: [
      { key: 'travelDays', title: '出差天数', width: 100, source: 'form', format: 'days' },
      { key: 'travelReason', title: '出差原因', width: 180, source: 'form' },
      { key: 'startTime', title: '开始时间', width: 160, source: 'form', format: 'datetime' },
      APPLICANT,
      STATUS,
      APPLY_TIME,
      APPROVE_TIME
    ]
  },
  {
    bizType: 'loan',
    label: '借款审批',
    detailTitle: '借款申请详情',
    applyKind: 'loan',
    columns: [
      { key: 'loanType', title: '借款类型', width: 120, source: 'form' },
      { key: 'loanReason', title: '借款原因', width: 180, source: 'form' },
      { key: 'relatedBizName', title: '关联业务', width: 180, source: 'form' },
      APPLICANT,
      STATUS,
      APPLY_TIME,
      APPROVE_TIME
    ]
  },
  {
    bizType: 'request',
    label: '请示审批',
    detailTitle: '工作请示详情',
    applyKind: 'instruct',
    columns: [
      { key: 'urgency', title: '紧急状态', width: 110, source: 'form' },
      { key: 'instructContent', title: '请示内容', width: 220, source: 'form' },
      { key: 'relatedBizName', title: '关联业务', width: 180, source: 'form' },
      APPLICANT,
      STATUS,
      APPLY_TIME,
      APPROVE_TIME
    ]
  },
  {
    bizType: 'visit',
    label: '拜访审批',
    detailTitle: '客户拜访详情',
    applyKind: 'visit',
    columns: [
      { key: 'visitCustomer', title: '拜访客户', width: 200, source: 'form' },
      { key: 'visitReason', title: '拜访事由', width: 200, source: 'form' },
      { key: 'visitTime', title: '拜访时间', width: 160, source: 'form', format: 'datetime' },
      APPLICANT,
      STATUS,
      APPLY_TIME,
      APPROVE_TIME
    ]
  },
  {
    // 20261103-chenweihua（BP-03）：原型《回款审批》没有「提交人员 / 审批时间」两列，
    // 「审批类型」在「付款方式」之后、「回款金额」之前 —— 按原型顺序排。
    bizType: 'payment',
    label: '回款审批',
    detailTitle: '回款单详情',
    applyKind: null,
    columns: [
      { key: 'serialNo', title: '回款编号', width: 180, source: 'serial' },
      { key: 'orderName', title: '关联订单', width: 200, source: 'form' },
      { key: 'paymentDate', title: '回款日期', width: 140, source: 'form', format: 'datetime' },
      { key: 'paymentTerm', title: '回款期次', width: 120, source: 'form' },
      { key: 'payMethod', title: '付款方式', width: 120, source: 'form' },
      STATUS,
      { key: 'bizAmount', title: '回款金额', width: 130, source: 'bizAmount', format: 'money' },
      APPLY_TIME
    ]
  },
  {
    bizType: 'refund',
    label: '退款审批',
    detailTitle: '退款单详情',
    applyKind: null,
    columns: [
      { key: 'serialNo', title: '退款编号', width: 180, source: 'serial' },
      { key: 'bizName', title: '关联客户', width: 200, source: 'bizName' },
      { key: 'orderName', title: '关联订单', width: 200, source: 'form' },
      { key: 'bizAmount', title: '退款金额', width: 130, source: 'bizAmount', format: 'money' },
      { key: 'refundMethod', title: '退款方式', width: 120, source: 'form' },
      { key: 'refundDate', title: '退款日期', width: 140, source: 'form', format: 'datetime' },
      STATUS,
      APPLY_TIME
    ]
  },
  {
    bizType: 'reimbursement',
    label: '报销审批',
    detailTitle: '报销单详情',
    applyKind: null,
    columns: [
      { key: 'serialNo', title: '报销单号', width: 190, source: 'serial' },
      { key: 'bizAmount', title: '报销金额', width: 130, source: 'bizAmount', format: 'money' },
      { key: 'applicantName', title: '报销人员', width: 110, source: 'applicant' },
      { key: 'deptName', title: '报销部门', width: 130, source: 'dept' },
      STATUS,
      APPLY_TIME,
      APPROVE_TIME
    ]
  },
  {
    bizType: 'order',
    label: '订单审批',
    detailTitle: '订单详情',
    applyKind: null,
    columns: [
      { key: 'serialNo', title: '订单编号', width: 180, source: 'serial' },
      { key: 'bizName', title: '订单标题', width: 200, source: 'bizName' },
      { key: 'customerName', title: '关联客户', width: 180, source: 'form' },
      { key: 'bizAmount', title: '订单总金额', width: 130, source: 'bizAmount', format: 'money' },
      STATUS,
      CREATOR,
      APPLY_TIME
    ]
  }
];

/** 按 bizType 取定义 */
export function getApprovalListMeta(bizType: string): CrmApprovalListMeta {
  const found = CRM_APPROVAL_LIST_META.find(item => item.bizType === bizType);
  if (found) return found;
  // 20261029-chenweihua：兜底返回订单审批而不是 undefined ——
  // bizType 来自 URL query，用户手改参数时页面要能继续渲染出来。
  return CRM_APPROVAL_LIST_META[0];
}
