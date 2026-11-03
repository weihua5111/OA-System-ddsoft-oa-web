/**
 * 办公申请字段字典（请假 / 出差 / 借款 / 请示 / 拜访）
 *
 * 20261029-chenweihua：
 * 原型里这五类申请单是**同一个页面的五个页签**，但每一页签的列、详情字段、
 * 表单字段都不一样；审批列表页又按「审批单类型」用另一套列。
 * 三套列如果各写一份，很快就会互相打架（同一个「请假天数」列宽不一样之类），
 * 所以把「字段 → 标题 / 宽度 / 取值口径」抽成这一份字典，页面只挑自己要的。
 *
 * <p><b>字段落在哪儿</b>：后端审批单只有一张 `fe_crm_approval` 表，
 * 每类申请的专有字段放在 `form_data`（jsonb）里 —— 前端统一用下面的 key 读写，
 * 键名在这份字典里定死，后端只透传不解释。
 */
import type { CrmApprovalBizType } from '@/types/api/crms';
import type { CrmApprovalFilterDef } from './approval-filters';

/** 申请类型（与后端审批单 bizType 一一对应；请示在协议里叫 request） */
export type CrmApplyKind = 'leave' | 'travel' | 'loan' | 'instruct' | 'visit';

/** 取值口径 */
export type CrmApplyValueFormat = 'text' | 'money' | 'datetime' | 'days' | 'file';

/** 列表列 */
export type CrmApplyColumn = {
  /** form_data 里的键 */
  key: string;
  title: string;
  width: number;
  format: CrmApplyValueFormat;
};

/** 详情页「基本信息」区的一行 */
export type CrmApplyDetailField = {
  key: string;
  label: string;
  format: CrmApplyValueFormat;
};

/** 表单控件类型 */
export type CrmApplyFormControl =
  'select' | 'text' | 'number' | 'textarea' | 'dateRange' | 'date' | 'file' | 'person' | 'biz';

/** 表单字段 */
export type CrmApplyFormField = {
  key: string;
  label: string;
  control: CrmApplyFormControl;
  options?: { label: string; value: string }[];
  placeholder?: string;
  /** 字数上限（原型右上角有「已输入0/300」计数） */
  maxLength?: number;
  required?: boolean;
};

/** 列头筛选项（与审批族共用的筛选模型一致） */
export type CrmApplyFilterField = CrmApprovalFilterDef;

/** 一类申请的完整定义 */
export type CrmApplyKindMeta = {
  kind: CrmApplyKind;
  /** 对应的后端审批单业务类型（请示在协议里叫 request） */
  bizType: CrmApprovalBizType;
  /** 页签标题 */
  label: string;
  /** 详情页标题 */
  detailTitle: string;
  /** 列表列（不含提交时间 / 审批状态 / 提交人员 / 操作） */
  columns: CrmApplyColumn[];
  /** 详情「基本信息」区 */
  detailFields: CrmApplyDetailField[];
  /** 新建表单字段 */
  formFields: CrmApplyFormField[];
  /** 该类型独有的列头筛选项（直接摆在筛选行里的那些） */
  extraFilters: CrmApplyFilterField[];
  /** 收在「更多操作」下拉里的列筛选项 */
  moreFilters: CrmApplyFilterField[];
  /**
   * 列表是否显示「提交人员」列。
   *
   * 20261029-chenweihua：原型的请假申请行里没有「提交人员」这一列
   * （事假 / 请假原因 / 开始时间 / 结束时间 / 请假天数 / 提交时间 / 审批状态 / 操作），
   * 其余四类都有 —— 照原型来，不给请假页多加一列。
   */
  showApplicant: boolean;
  /**
   * 可排序列（BP-03）。
   *
   * 20261103-chenweihua：原型的每一列表头都能排序，
   * 而申请单专有字段此前只在 jsonb 里、服务端排不了 —— 现在提升成真实列，
   * 排序可以交给服务端做（跨页正确），不必再在页内重排当前页。
   */
  sortFields: { key: string; label: string }[];
};

/**
 * 请假类型。
 *
 * 20261029-chenweihua：原型列头上写的是「请假类型 5」—— 选项数是 5，
 * 但展开前的画面上只露出「事假」一个值。照搬成一个选项会让筛选项没有意义，
 * 这里按国内通用的五种假别补齐，并在页面上以原型文案为准展示。
 *
 * 20261103-chenweihua（BP-03）：选项已按原型**组件说明**里的下拉项对齐 ——
 * 全部 / 事假 / 病假 / 产假 / 年假 / 调休假（去掉「全部」即五个假别）。
 * 之前这里用的是「调休 / 婚假」，与原型的「调休假 / 产假」不是同一套取值；
 * 复刻口径是照抄原文，后端校验也按这一套放行。
 */
export const CRM_LEAVE_TYPE_OPTIONS = [
  { label: '事假', value: '事假' },
  { label: '病假', value: '病假' },
  { label: '产假', value: '产假' },
  { label: '年假', value: '年假' },
  { label: '调休假', value: '调休假' }
];

/** 紧急状态 */
export const CRM_URGENCY_OPTIONS = [
  { label: '一般', value: '一般' },
  { label: '紧急', value: '紧急' },
  { label: '非常紧急', value: '非常紧急' }
];

/** 借款类型 */
export const CRM_LOAN_TYPE_OPTIONS = [
  { label: '个人借款', value: '个人借款' },
  { label: '差旅借款', value: '差旅借款' },
  { label: '采购借款', value: '采购借款' },
  { label: '备用金', value: '备用金' }
];

/** 付款方式（审批列表的回款单用） */
export const CRM_PAY_METHOD_OPTIONS = [
  { label: '现金', value: '现金' },
  { label: '转账', value: '转账' },
  { label: '支票', value: '支票' },
  { label: '其他', value: '其他' }
];

/** 退款方式（审批列表的退款单用） */
export const CRM_REFUND_METHOD_OPTIONS = [
  { label: '原路退回', value: '原路退回' },
  { label: '现金', value: '现金' },
  { label: '转账', value: '转账' },
  { label: '其他', value: '其他' }
];

/** 关联业务可选类型（申请单「关联业务」下拉） */
export const CRM_RELATED_BIZ_OPTIONS = [
  { label: '客户', value: '客户' },
  { label: '商机', value: '商机' },
  { label: '订单', value: '订单' },
  { label: '回款', value: '回款' },
  { label: '项目', value: '项目' }
];

/** 附件的展示文案（原型里就是一个附件名） */
export const CRM_ATTACHMENT_NAME = '附件.pdf';

/** 附件在 form_data 里的键 */
export const CRM_ATTACHMENT_KEY = 'attachments';

const COMMON_FORM_TAIL: CrmApplyFormField[] = [
  {
    key: 'approvers',
    label: '审批人员：',
    control: 'person',
    placeholder: '选择人员',
    required: true
  },
  {
    key: 'notifyUsers',
    label: '通知人员：',
    control: 'person',
    placeholder: '选择人员'
  },
  {
    key: 'relatedBiz',
    label: '关联业务：',
    control: 'biz',
    options: CRM_RELATED_BIZ_OPTIONS,
    placeholder: '选择业务类型'
  },
  {
    key: CRM_ATTACHMENT_KEY,
    label: '上传附件：',
    control: 'file',
    placeholder: '选择附件'
  }
];

/** 五类申请单的完整定义 */
export const CRM_APPLY_KIND_META: CrmApplyKindMeta[] = [
  {
    kind: 'leave',
    bizType: 'leave',
    label: '请假申请',
    detailTitle: '请假申请详情',
    columns: [
      { key: 'leaveType', title: '请假类型', width: 110, format: 'text' },
      { key: 'leaveReason', title: '请假原因', width: 180, format: 'text' },
      { key: 'startTime', title: '开始时间', width: 160, format: 'datetime' },
      { key: 'endTime', title: '结束时间', width: 160, format: 'datetime' },
      { key: 'leaveDays', title: '请假天数', width: 100, format: 'days' }
    ],
    detailFields: [
      { key: 'leaveType', label: '请假类型：', format: 'text' },
      { key: 'leaveDays', label: '请假天数：', format: 'days' },
      { key: 'startTime', label: '开始时间 ：', format: 'datetime' },
      { key: 'endTime', label: '结束时间：', format: 'datetime' },
      { key: 'leaveReason', label: '请假原因 ：', format: 'text' },
      { key: 'relatedBizName', label: '关联业务：', format: 'text' },
      { key: CRM_ATTACHMENT_KEY, label: '附件下载：', format: 'file' }
    ],
    formFields: [
      {
        key: 'leaveType',
        label: '请假类型：',
        control: 'select',
        options: CRM_LEAVE_TYPE_OPTIONS,
        placeholder: '选择类型',
        required: true
      },
      { key: 'leaveDays', label: '请假天数：', control: 'number', placeholder: '输入数值' },
      { key: 'leaveTime', label: '请假时间：', control: 'dateRange' },
      {
        key: 'leaveReason',
        label: '请假原因：',
        control: 'textarea',
        placeholder: '请输入请假原因',
        maxLength: 300
      },
      ...COMMON_FORM_TAIL
    ],
    extraFilters: [{ key: 'leaveType', label: '请假类型', control: 'select', options: CRM_LEAVE_TYPE_OPTIONS }],
    moreFilters: [
      { key: 'leaveDays', label: '请假天数', control: 'text', placeholder: '输入天数' },
      { key: 'leaveReason', label: '请假原因', control: 'text', placeholder: '输入关键字' }
    ],
    showApplicant: false,
    sortFields: [
      { key: 'leaveType', label: '请假类型' },
      { key: 'leaveReason', label: '请假原因' },
      { key: 'startTime', label: '开始时间' },
      { key: 'endTime', label: '结束时间' },
      { key: 'leaveDays', label: '请假天数' },
      { key: 'applyTime', label: '提交时间' },
      { key: 'status', label: '审批状态' }
    ]
  },
  {
    kind: 'travel',
    bizType: 'travel',
    label: '出差申请',
    detailTitle: '出差审批详情',
    columns: [
      { key: 'travelDays', title: '出差天数', width: 100, format: 'days' },
      { key: 'travelReason', title: '出差原因', width: 180, format: 'text' },
      { key: 'startTime', title: '开始时间', width: 160, format: 'datetime' },
      { key: 'endTime', title: '结束时间', width: 160, format: 'datetime' }
    ],
    detailFields: [
      { key: 'travelDays', label: '出差天数：', format: 'days' },
      { key: 'travelTime', label: '出差时间 ：', format: 'datetime' },
      { key: 'travelAddress', label: '出差地址：', format: 'text' },
      { key: 'travelBudget', label: '出差预算：', format: 'money' },
      { key: 'travelReason', label: '出差原因：', format: 'text' },
      { key: 'relatedBizName', label: '关联业务：', format: 'text' },
      { key: CRM_ATTACHMENT_KEY, label: '附件下载：', format: 'file' }
    ],
    formFields: [
      { key: 'travelDays', label: '出差天数：', control: 'number', placeholder: '输入数值' },
      { key: 'travelTime', label: '出差时间：', control: 'dateRange' },
      { key: 'travelAddress', label: '出差地址：', control: 'text', placeholder: '填写地址' },
      { key: 'travelBudget', label: '费用预算：', control: 'number', placeholder: '输入数值' },
      {
        key: 'travelReason',
        label: '出差原因：',
        control: 'textarea',
        placeholder: '请输入出差原因',
        maxLength: 300
      },
      ...COMMON_FORM_TAIL
    ],
    extraFilters: [],
    moreFilters: [
      { key: 'travelDays', label: '出差天数', control: 'text', placeholder: '输入天数' },
      { key: 'travelReason', label: '出差原因', control: 'text', placeholder: '输入关键字' }
    ],
    showApplicant: true,
    sortFields: [
      { key: 'travelDays', label: '出差天数' },
      { key: 'travelReason', label: '出差原因' },
      { key: 'startTime', label: '开始时间' },
      { key: 'endTime', label: '结束时间' },
      { key: 'applyTime', label: '提交时间' },
      { key: 'status', label: '审批状态' }
    ]
  },
  {
    kind: 'loan',
    bizType: 'loan',
    label: '借款申请',
    detailTitle: '借款申请详情',
    columns: [
      { key: 'loanType', title: '借款类型', width: 120, format: 'text' },
      { key: 'loanReason', title: '借款原因', width: 180, format: 'text' },
      { key: 'relatedBizName', title: '关联业务', width: 180, format: 'text' }
    ],
    detailFields: [
      { key: 'loanAmount', label: '借款金额：', format: 'money' },
      { key: 'loanType', label: '借款类型：', format: 'text' },
      { key: 'loanReason', label: '借款原因：', format: 'text' },
      { key: 'urgency', label: '紧急状态：', format: 'text' },
      { key: 'relatedBizName', label: '关联业务：', format: 'text' },
      { key: CRM_ATTACHMENT_KEY, label: '附件下载：', format: 'file' }
    ],
    formFields: [
      { key: 'loanAmount', label: '借款金额：', control: 'number', placeholder: '输入数值', required: true },
      {
        key: 'loanType',
        label: '借款类型：',
        control: 'select',
        options: CRM_LOAN_TYPE_OPTIONS,
        placeholder: '选择类型',
        required: true
      },
      {
        key: 'loanReason',
        label: '借款原因：',
        control: 'textarea',
        placeholder: '请输入借款原因',
        maxLength: 300
      },
      {
        key: 'urgency',
        label: '紧急状态：',
        control: 'select',
        options: CRM_URGENCY_OPTIONS,
        placeholder: '选择状态'
      },
      ...COMMON_FORM_TAIL
    ],
    extraFilters: [],
    moreFilters: [{ key: 'loanType', label: '借款类型', control: 'select', options: CRM_LOAN_TYPE_OPTIONS }],
    showApplicant: true,
    sortFields: [
      { key: 'loanType', label: '借款类型' },
      { key: 'loanReason', label: '借款原因' },
      { key: 'applyTime', label: '提交时间' },
      { key: 'status', label: '审批状态' }
    ]
  },
  {
    kind: 'instruct',
    bizType: 'request',
    label: '工作请示',
    detailTitle: '工作请示详情',
    columns: [
      { key: 'urgency', title: '紧急状态', width: 110, format: 'text' },
      { key: 'instructContent', title: '请示内容', width: 220, format: 'text' },
      { key: 'relatedBizName', title: '关联业务', width: 180, format: 'text' }
    ],
    detailFields: [
      { key: 'urgency', label: '紧急状态：', format: 'text' },
      { key: 'instructContent', label: '请示内容：', format: 'text' },
      { key: 'relatedBizName', label: '关联业务：', format: 'text' },
      { key: CRM_ATTACHMENT_KEY, label: '附件下载：', format: 'file' }
    ],
    formFields: [
      {
        key: 'urgency',
        label: '紧急状态：',
        control: 'select',
        options: CRM_URGENCY_OPTIONS,
        placeholder: '选择状态',
        required: true
      },
      {
        key: 'instructContent',
        label: '请示内容：',
        control: 'textarea',
        placeholder: '请输入请示内容',
        maxLength: 300
      },
      ...COMMON_FORM_TAIL
    ],
    extraFilters: [{ key: 'urgency', label: '紧急状态', control: 'select', options: CRM_URGENCY_OPTIONS }],
    moreFilters: [{ key: 'instructContent', label: '请示内容', control: 'text', placeholder: '输入关键字' }],
    showApplicant: true,
    sortFields: [
      { key: 'urgency', label: '紧急状态' },
      { key: 'instructContent', label: '请示内容' },
      { key: 'applyTime', label: '提交时间' },
      { key: 'status', label: '审批状态' }
    ]
  },
  {
    kind: 'visit',
    bizType: 'visit',
    label: '客户拜访',
    detailTitle: '客户拜访详情',
    columns: [
      { key: 'visitCustomer', title: '拜访客户', width: 200, format: 'text' },
      { key: 'visitReason', title: '拜访事由', width: 200, format: 'text' },
      { key: 'visitTime', title: '拜访时间', width: 160, format: 'datetime' }
    ],
    detailFields: [
      { key: 'visitCustomer', label: '拜访客户：', format: 'text' },
      { key: 'visitReason', label: '拜访事由：', format: 'text' },
      { key: 'visitTime', label: '拜访时间：', format: 'datetime' },
      { key: 'relatedBizName', label: '关联业务：', format: 'text' },
      { key: CRM_ATTACHMENT_KEY, label: '附件下载：', format: 'file' }
    ],
    formFields: [
      { key: 'visitCustomer', label: '拜访客户：', control: 'biz', placeholder: '选择客户', required: true },
      {
        key: 'visitReason',
        label: '拜访事由：',
        control: 'textarea',
        placeholder: '请输入拜访事由',
        maxLength: 300
      },
      { key: 'visitTime', label: '拜访时间：', control: 'date', placeholder: '选择时间' },
      ...COMMON_FORM_TAIL
    ],
    extraFilters: [],
    moreFilters: [{ key: 'visitCustomer', label: '拜访客户', control: 'text', placeholder: '输入关键字' }],
    showApplicant: true,
    sortFields: [
      { key: 'visitCustomer', label: '拜访客户' },
      { key: 'visitReason', label: '拜访事由' },
      { key: 'visitTime', label: '拜访时间' },
      { key: 'applyTime', label: '提交时间' },
      { key: 'status', label: '审批状态' }
    ]
  }
];

/** 按类型取定义 */
export function getApplyKindMeta(kind: CrmApplyKind): CrmApplyKindMeta {
  const found = CRM_APPLY_KIND_META.find(item => item.kind === kind);
  if (found) return found;
  // 20261029-chenweihua：兜底返回请假而不是 undefined ——
  // kind 来自 URL query，用户手改参数传了不认识的值时，页面要能继续渲染出来。
  return CRM_APPLY_KIND_META[0];
}
