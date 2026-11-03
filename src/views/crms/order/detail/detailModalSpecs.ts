/**
 * 订单详情各弹窗的字段定义（照 Axure《订单详情_已通过_》的隐藏动态面板）
 *
 * 20261029-chenweihua：
 * - 原型把「转移订单 / 添加协作 / 审批通过 / 审批否决 / 驳回审批 / 撤销审批 / 转他人审批 /
 *   写跟进 / 上传附件 / 添加发票记录 / 添加费用记录 / 添加退款记录 / 发起工单 / 新建任务」
 *   这些弹窗都画在订单详情这一页里（Axure 的隐藏面板），所以它们属于本页的原型内容；
 * - 字段名带全角冒号（「接收对象：」）与原型一致；
 * - 下拉取值：有后端枚举映射的用后端真实选项（保证提交上去后端认），
 *   没有后端映射的用原型原文（复刻口径里明写的一条）；
 * - 「已输入0/300」是原型右上角的字数计数，弹窗组件按 maxLength 统一渲染。
 */
import {
  CRM_EXPENSE_TYPE_LABEL,
  CRM_INVOICE_TYPE_LABEL,
  CRM_PAYMENT_METHOD_LABEL,
  CRM_PRIORITY_LABEL,
  CRM_WORK_ORDER_TYPE_LABEL
} from '@/types/api/crms';
import { CRM_REFUND_METHOD_OPTIONS } from '@/views/crms/components/approval-fields';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { OrderModalSpec } from './detailTypes';

/** 原型的字数上限 */
const MAX_LENGTH = 300;

/** 转移订单：原型面板里可勾选的关联记录类型 */
const TRANSFER_RELATED_OPTIONS = [
  { label: '商机', value: '商机' },
  { label: '回款', value: '回款' },
  { label: '费用', value: '费用' },
  { label: '发票', value: '发票' }
];

/** 添加协作的三种方式（原型原文） */
const TEAM_MODE_OPTIONS = [
  { label: '新增', value: '新增' },
  { label: '替换', value: '替换' },
  { label: '移除', value: '移除' }
];

/** 写跟进的提醒方式（原型原文） */
const FOLLOW_REMIND_OPTIONS = [
  { label: '系统消息', value: '系统消息' },
  { label: '邮件通知', value: '邮件通知' },
  { label: '短信通知', value: '短信通知' }
];

/** 写跟进的跟进类型（原型只给了「线索跟进」） */
const FOLLOW_TYPE_OPTIONS = [{ label: '线索跟进', value: '线索跟进' }];

/** 紧要程度（原型原文） */
const URGENCY_OPTIONS = [
  { label: '重要', value: '重要' },
  { label: '普通', value: '普通' },
  { label: '重要且紧急', value: '重要且紧急' }
];

/** 任务提醒时机（原型原文） */
const TASK_REMIND_OPTIONS = [
  { label: '准时', value: '准时' },
  { label: '提前', value: '提前' },
  { label: '延后', value: '延后' }
];

/** 关联业务类型（复用办公申请域的公共选项） */
const RELATED_BIZ_OPTIONS = [
  { label: '客户', value: '客户' },
  { label: '商机', value: '商机' },
  { label: '订单', value: '订单' },
  { label: '回款', value: '回款' },
  { label: '项目', value: '项目' }
];

/** 紧急状态（原型原文） */
const URGENT_STATUS_OPTIONS = [
  { label: '一般', value: '一般' },
  { label: '紧急', value: '紧急' },
  { label: '非常紧急', value: '非常紧急' }
];

/** 全部弹窗定义 */
export const ORDER_MODAL_SPECS: Record<string, OrderModalSpec> = {
  /** 转移订单 */
  transfer: {
    title: '转移订单',
    submitText: '确定',
    fields: [
      { key: 'ownerId', label: '接收对象：', control: 'person', placeholder: '选择人员', required: true },
      {
        key: 'reason',
        label: '转移相关：',
        control: 'textarea',
        placeholder: '请输入备注信息',
        maxLength: MAX_LENGTH,
        rows: 3,
        required: true
      },
      { key: 'relatedTypes', label: '选择类型：', control: 'checkbox', options: TRANSFER_RELATED_OPTIONS },
      { key: 'notifyUserId', label: '选择人员：', control: 'person', placeholder: '选择人员' },
      {
        key: 'remark',
        label: '备注信息：',
        control: 'textarea',
        placeholder: '请输入备注信息',
        maxLength: MAX_LENGTH,
        rows: 3
      }
    ],
    description: '如需变更客户相关记录归属人员请勾选相关选项'
  },
  /** 添加协作 */
  team: {
    title: '添加协作',
    submitText: '保存',
    fields: [
      { key: 'mode', label: '选择类型：', control: 'select', options: TEAM_MODE_OPTIONS, required: true },
      { key: 'userIds', label: '选择人员：', control: 'person', placeholder: '选择人员' }
    ],
    description:
      '新增指在已有协作人的基础上增加新的协作人；替换指将已有的协作人替换为新的协作人；移除指从已有协作人中移除所选用户'
  },
  /** 审批通过 */
  approve: {
    title: '审批通过',
    submitText: '确定',
    fields: [
      { key: 'notifyUserIds', label: '通知人员：', control: 'person', placeholder: '选择人员' },
      {
        key: 'remark',
        label: '备注信息：',
        control: 'textarea',
        placeholder: '请输入备注信息',
        maxLength: MAX_LENGTH,
        rows: 3
      }
    ],
    description: '注：审批完成后，将自动通知到所选人员。'
  },
  /** 审批否决 */
  veto: {
    title: '审批否决',
    submitText: '确定',
    fields: [
      {
        key: 'reason',
        label: '否决原因：',
        control: 'textarea',
        placeholder: '请填写否决订单原因',
        maxLength: MAX_LENGTH,
        rows: 3,
        required: true
      }
    ],
    description: '否决订单，需要填写否决原因'
  },
  /** 驳回审批（已通过的记录） */
  rejectApproval: {
    title: '驳回审批',
    submitText: '确定',
    fields: [
      {
        key: 'reason',
        label: '驳回原因：',
        control: 'textarea',
        placeholder: '请填写驳回审批原因',
        maxLength: MAX_LENGTH,
        rows: 3,
        required: true
      }
    ],
    description: '驳回已通过的记录，需要填写驳回原因'
  },
  /** 撤销审批 */
  revoke: {
    title: '撤销审批',
    submitText: '确定',
    fields: [
      {
        key: 'reason',
        label: '撤销原因：',
        control: 'textarea',
        placeholder: '请填写撤销审批原因',
        maxLength: MAX_LENGTH,
        rows: 3,
        required: true
      }
    ],
    description: '撤销审批，需要填写撤销原因'
  },
  /** 转他人审批 */
  transferApproval: {
    title: '转他人审批',
    submitText: '确定',
    fields: [
      {
        key: 'reason',
        label: '转交原因：',
        control: 'textarea',
        placeholder: '请输入备注信息',
        maxLength: MAX_LENGTH,
        rows: 3
      },
      { key: 'approverId', label: '选择人员：', control: 'person', placeholder: '选择人员', required: true }
    ]
  },
  /** 写跟进 */
  writeFollowup: {
    title: '写跟进',
    submitText: '确定',
    description: '勤跟进，多签单',
    fields: [
      { key: 'ownerId', label: '跟进人员：', control: 'person', placeholder: '选择人员' },
      { key: 'notifyUserIds', label: '提醒谁看：', control: 'person', placeholder: '选择人员' },
      { key: 'remindType', label: '跟进提醒：', control: 'select', options: FOLLOW_REMIND_OPTIONS },
      { key: 'remindOnTime', label: '准时提醒', control: 'checkbox' },
      {
        key: 'content',
        label: '跟进内容：',
        control: 'textarea',
        placeholder: '请输入跟进内容',
        maxLength: MAX_LENGTH,
        rows: 3,
        required: true
      },
      { key: 'followType', label: '跟进类型：', control: 'select', options: FOLLOW_TYPE_OPTIONS },
      { key: 'followWay', label: '跟进方式：', control: 'text', placeholder: '请输入跟进方式' },
      {
        key: 'description',
        label: '跟进描述：',
        control: 'textarea',
        placeholder: '跟进描述',
        maxLength: MAX_LENGTH,
        rows: 3
      },
      { key: 'attachment', label: '相关附件：', control: 'file', placeholder: '选择附件' }
    ]
  },
  /** 上传附件 */
  uploadAttachment: {
    title: '上传附件',
    submitText: '确定',
    fields: [
      { key: 'attachment', label: '选择附件：', control: 'file', placeholder: '选择附件', required: true },
      {
        key: 'remark',
        label: '备注信息：',
        control: 'textarea',
        placeholder: '请输入备注信息',
        maxLength: MAX_LENGTH,
        rows: 3
      }
    ],
    description: '支持格式：.rar .zip .doc .docx .pdf ，单个文件不能超过20MB'
  },
  /** 添加发票记录 */
  invoice: {
    title: '添加发票记录',
    submitText: '确定',
    fields: [
      { key: 'invoiceDate', label: '开票日期：', control: 'date', required: true },
      { key: 'amount', label: '开票金额：', control: 'money', placeholder: '输入金额', suffix: '元', required: true },
      { key: 'orderId', label: '关联订单：', control: 'text', placeholder: '选择订单' },
      { key: 'invoiceType', label: '票据类型：', control: 'select', options: buildCrmOptions(CRM_INVOICE_TYPE_LABEL) },
      { key: 'invoiceContent', label: '票据内容：', control: 'text', placeholder: '请输入票据内容' },
      { key: 'invoiceNo', label: '发票号码：', control: 'text', placeholder: '请输入发票号码' },
      { key: 'ownerId', label: '经手人员：', control: 'person', placeholder: '选择人员' },
      { key: 'inputUser', label: '录入人员：', control: 'readonly' }
    ]
  },
  /** 添加费用记录 */
  expense: {
    title: '添加费用记录',
    submitText: '确定',
    fields: [
      { key: 'expenseName', label: '费用名称：', control: 'text', placeholder: '请输入费用名称', required: true },
      {
        key: 'expenseType',
        label: '费用类型：',
        control: 'select',
        options: buildCrmOptions(CRM_EXPENSE_TYPE_LABEL),
        required: true
      },
      { key: 'amount', label: '费用金额：', control: 'money', placeholder: '输入金额', suffix: '元', required: true },
      {
        key: 'description',
        label: '费用描述：',
        control: 'textarea',
        placeholder: '请输入费用描述',
        maxLength: MAX_LENGTH,
        rows: 3
      },
      {
        key: 'bizPicker',
        label: '选择商机/订单',
        control: 'select',
        options: [],
        tip: '后端没有「商机/订单」联动下拉接口，接口接入前这里只能手填下面的「商机/订单：」'
      },
      { key: 'bizName', label: '商机/订单：', control: 'text', placeholder: '选择' },
      { key: 'ownerId', label: '负责人员：', control: 'person', placeholder: '选择负责人' },
      { key: 'expenseDate', label: '发生时间：', control: 'date' },
      { key: 'contactId', label: '联系人：', control: 'person', placeholder: '选择联系人' },
      {
        key: 'followupPicker',
        label: '选择跟进记录',
        control: 'select',
        options: [],
        tip: '后端没有「按订单拉跟进记录」的下拉接口，接口接入前这里只能手填下面的「跟进记录：」'
      },
      { key: 'followupContent', label: '跟进记录：', control: 'text', placeholder: '请输入跟进记录' },
      { key: 'attachment', label: '上传附件：', control: 'file', placeholder: '选择附件' }
    ]
  },
  /** 添加回款记录（原型《订单详情_已通过_》回款记录页签） */
  payment: {
    title: '添加回款记录',
    submitText: '确定',
    fields: [
      { key: 'paymentDate', label: '回款日期：', control: 'date', required: true },
      { key: 'amount', label: '回款金额：', control: 'money', placeholder: '输入金额', suffix: '元', required: true },
      {
        key: 'method',
        label: '付款方式：',
        control: 'select',
        options: buildCrmOptions(CRM_PAYMENT_METHOD_LABEL),
        required: true
      },
      { key: 'ownerId', label: '收款人员：', control: 'person', placeholder: '选择人员' },
      {
        key: 'remark',
        label: '备注信息：',
        control: 'textarea',
        placeholder: '请输入备注信息',
        maxLength: MAX_LENGTH,
        rows: 3
      }
    ]
  },
  /** 添加退款记录 */
  refund: {
    title: '添加退款记录',
    submitText: '确定',
    fields: [
      {
        key: 'reason',
        label: '退款描述：',
        control: 'textarea',
        placeholder: '请输入退款描述',
        maxLength: MAX_LENGTH,
        rows: 3,
        required: true
      },
      { key: 'refundDate', label: '退款日期：', control: 'date' },
      {
        key: 'method',
        label: '退款方式：',
        control: 'select',
        options: CRM_REFUND_METHOD_OPTIONS,
        required: true
      }
    ]
  },
  /** 新建任务 */
  task: {
    title: '新建任务',
    submitText: '确定',
    fields: [
      { key: 'title', label: '任务标题：', control: 'text', placeholder: '请输入任务标题', required: true },
      { key: 'startTime', label: '开始时间：', control: 'date' },
      { key: 'endTime', label: '结束时间：', control: 'date' },
      { key: 'remindType', label: '任务提醒：', control: 'select', options: TASK_REMIND_OPTIONS },
      { key: 'participantIds', label: '参与人员：', control: 'person', placeholder: '选择人员' },
      { key: 'taskFlag', label: '任务标记：', control: 'text', placeholder: '请输入任务标记' },
      { key: 'priority', label: '紧要程度：', control: 'select', options: URGENCY_OPTIONS },
      {
        key: 'content',
        label: '任务描述：',
        control: 'textarea',
        placeholder: '请输入描述信息',
        maxLength: MAX_LENGTH,
        rows: 3
      },
      {
        key: 'relatedBiz',
        label: '关联业务：',
        control: 'select',
        options: RELATED_BIZ_OPTIONS,
        placeholder: '选择业务类型'
      },
      { key: 'copyUserIds', label: '抄送人员：', control: 'person', placeholder: '选择人员' },
      { key: 'images', label: '上传图片：', control: 'file', placeholder: '上传图片' }
    ],
    description: '支持格式：.jpg .png .gif，最多可上传9张图片'
  },
  /** 发起工单（表单部分；移动考勤块在 OrderWorkOrderModal 里单独画） */
  workOrder: {
    title: '发起工单',
    submitText: '确定',
    fields: [
      { key: 'priority', label: '紧急状态：', control: 'select', options: URGENT_STATUS_OPTIONS },
      { key: 'title', label: '工单标题：', control: 'text', placeholder: '填写标题', required: true },
      {
        key: 'content',
        label: '工单内容：',
        control: 'textarea',
        placeholder: '请输入工单内容',
        maxLength: MAX_LENGTH,
        rows: 3
      },
      { key: 'handlerId', label: '处理人员：', control: 'person', placeholder: '选择处理人' },
      { key: 'notifyUserIds', label: '通知人员：', control: 'person', placeholder: '选择人员' },
      { key: 'orderType', label: '工单类型：', control: 'select', options: buildCrmOptions(CRM_WORK_ORDER_TYPE_LABEL) }
    ],
    description: '注：处理完成后，将自动通知到所选人员。'
  },
  /** 任务详情的补充字段（原型「任务详情」面板） */
  taskDetail: {
    title: '任务详情',
    submitText: '确定',
    fields: [
      { key: 'taskType', label: '任务类型：', control: 'readonly' },
      { key: 'status', label: '任务状态：', control: 'readonly' },
      { key: 'finishTime', label: '处理时间：', control: 'readonly' },
      { key: 'timeout', label: '超时时长：', control: 'readonly' },
      { key: 'checkinRange', label: '签到范围：', control: 'readonly' }
    ]
  },
  /** 费用详情（原型「费用详情」面板） */
  expenseDetail: {
    title: '费用详情',
    submitText: '确定',
    fields: [
      { key: 'expenseNo', label: '费用编号：', control: 'readonly' },
      { key: 'expenseName', label: '费用名称：', control: 'readonly' },
      { key: 'amount', label: '费用金额：', control: 'readonly' },
      { key: 'expenseType', label: '费用类型：', control: 'readonly' },
      { key: 'expenseDate', label: '发生时间：', control: 'readonly' },
      { key: 'ownerName', label: '负责人员：', control: 'readonly' },
      { key: 'status', label: '报销状态：', control: 'readonly' }
    ]
  }
};

/** 紧要程度的原型取值（供任务详情展示） */
export const ORDER_URGENCY_OPTIONS = URGENCY_OPTIONS;

/** 工单优先级的后端枚举（供工单详情展示） */
export const ORDER_PRIORITY_OPTIONS = buildCrmOptions(CRM_PRIORITY_LABEL);
