/**
 * 合同管理模块类型定义
 * Contract 模块
 *
 * 对接新后端: /system/contract (FlowEngine RuoYi-Vue-Plus-5.X)
 * @author chenweihua - 20260413 对接新后端
 */

/** ========== 合同管理相关类型 ========== */

/**
 * 合同状态枚举
 */
export type ContractStatus = '0' | '1' | '2' | '3' | '4' | '5';

/**
 * 合同状态映射
 */
export const CONTRACT_STATUS_MAP: Record<ContractStatus, { label: string; color: string; bgColor: string }> = {
  '0': { label: '草稿', color: '#909399', bgColor: '#f4f4f5' },
  '1': { label: '履行中', color: '#0088fe', bgColor: '#e6f7ff' },
  '2': { label: '已违约', color: '#f56c6c', bgColor: '#fef0f0' },
  '3': { label: '已到期', color: '#e6a23c', bgColor: '#fdf6ec' },
  '4': { label: '已完成', color: '#67c23a', bgColor: '#f0f9eb' },
  '5': { label: '已归档', color: '#8e8e93', bgColor: '#f2f2f7' }
};

/**
 * 合同类型枚举
 */
export type ContractType = '1' | '2' | '3';

/**
 * 合同类型映射
 */
export const CONTRACT_TYPE_MAP: Record<ContractType, { label: string; color: string }> = {
  '1': { label: '正式合同', color: '#0088fe' },
  '2': { label: '临时合同', color: '#e6a23c' },
  '3': { label: '编外合同', color: '#909399' }
};

/**
 * 付款类型枚举
 */
export type PaymentType = '1' | '2';

/**
 * 付款类型映射
 */
export const PAYMENT_TYPE_MAP: Record<PaymentType, { label: string; color: string }> = {
  '1': { label: '收款', color: '#67c23a' },
  '2': { label: '付款', color: '#0088fe' }
};

/**
 * 合同成员类型
 */
export type ContractMemberType = '0' | '1' | '2';

/**
 * 合同成员类型映射
 */
export const CONTRACT_MEMBER_TYPE_MAP: Record<ContractMemberType, { label: string }> = {
  '0': { label: '参与人' },
  '1': { label: '抄送人' },
  '2': { label: '负责人' }
};

/**
 * 合同成员信息
 */
export interface ContractMember {
  /** 用户ID */
  userId: number | string;
  /** 用户名 */
  userName?: string;
  /** 用户头像 */
  userImage?: string;
  /** 成员类型 */
  type: ContractMemberType;
  /** 用户信息 */
  user?: { userId?: number | string; userName?: string; userImage?: string; nickName?: string; avatar?: string };
}

/**
 * 合同附件
 */
export interface ContractFile {
  /** 文件ID */
  id?: string;
  /** 文件名 */
  fileName?: string;
  /** 文件路径 */
  filePath?: string;
  /** 文件URL */
  url?: string;
  /** 上传状态 */
  status?: 'done' | 'uploading' | 'error';
}

/**
 * 付款计划项
 */
export interface PaymentPlanItem {
  /** 计划ID */
  id?: string;
  /** 总批次 */
  batchNo?: number;
  /** 第几批次 */
  sequenceNo?: number;
  /** 付款比例 */
  ratio?: number;
  /** 付款金额 */
  amount?: number;
  /** 付款条件 */
  condition?: string;
  /** 付款方式 */
  paymentMethod?: string;
  /** 验收标准 */
  acceptanceStandard?: string;
  /** 结算方式 */
  settlementMethod?: string;
  /** 账期 */
  accountPeriod?: string;
  /** 任务时间 */
  taskTime?: string;
  /** 付款提醒 */
  reminder?: string;
  /** 备注 */
  remarks?: string;
  /** 付款状态 */
  status?: string;
}

/**
 * 付款记录
 */
export interface PaymentRecord {
  /** 记录ID */
  id?: string;
  /** 合同ID */
  contractId?: string;
  /** 付款金额 */
  amount?: number;
  /** 付款时间 */
  paymentTime?: string;
  /** 付款方式 */
  paymentMethod?: string;
  /** 付款人 */
  payer?: string;
  /** 收款人 */
  payee?: string;
  /** 备注 */
  remarks?: string;
}

/**
 * 合同基础信息 - 对接新后端 /system/contract
 * 字段名与后端 SysContractInfo 对齐
 */
export interface ContractBase {
  /** 合同ID */
  id?: string;
  /** 合同编号 - 后端字段: contractNo */
  no?: string;
  contractNo?: string;
  /** 合同名称 - 后端字段: contractName */
  name?: string;
  contractName?: string;
  /** 合同标题 */
  title?: string;
  /** 合同类型 - 后端字段: contractType */
  type?: ContractType;
  contractType?: string;
  /** 付款类型 */
  paymentType?: PaymentType;
  /** 状态 - 后端字段: status */
  status?: ContractStatus;
  /** 开始时间 - 后端字段: startDate */
  startTime?: string;
  startDate?: string;
  /** 结束时间 - 后端字段: endDate */
  endTime?: string;
  endDate?: string;
  /** 签署日期 - 后端字段: signingDate */
  signTime?: string;
  signingDate?: string;
  /** 合同金额 - 后端字段: amount */
  contractMoney?: number;
  amount?: number;
  /** 已收款金额 - 后端字段: receivedAmount */
  gathering?: number;
  receivedAmount?: number;
  /** 已付款金额 - 后端字段: paidAmount */
  payment?: number;
  paidAmount?: number;
  /** 合同甲方 - 后端字段: partyA */
  partyA?: string;
  /** 合同乙方 - 后端字段: partyB */
  partyB?: string;
  /** 合同丙方 */
  partyC?: string;
  /** 合同丁方 */
  partyD?: string;
  /** 主要内容 - 后端字段: content */
  content?: string;
  /** 重要条款 */
  important?: string;
  /** 说明备注 - 后端字段: remark */
  remarks?: string;
  remark?: string;
  /** 创建时间 */
  createDate?: string;
  /** 创建人 - 后端字段: createBy */
  createBy?: string;
  /** 更新人 - 后端字段: updateBy */
  updateBy?: string;
  /** 更新时间 - 后端字段: updateTime */
  updateTime?: string;
  /** 负责人ID - 后端字段: principalId */
  principal?: number | string;
  principalId?: number;
  /** 负责人名称 - 后端字段: principalName */
  principalName?: string;
  /** 负责人头像 */
  principalImage?: string;
  /** 部门ID - 后端字段: deptId */
  deptId?: number;
  /** 部门名称 - 后端字段: deptName */
  deptName?: string;
  /** 所属项目ID */
  belongProject?: string;
  /** 父合同ID */
  parentId?: string;
  /** 采购来源 */
  purchase?: string;
  /** 自动计算时间 */
  autoTime?: string;
}

/**
 * 合同详情（完整）
 */
export interface ContractDetail extends ContractBase {
  /** 合同成员列表 */
  contractMember?: ContractMember[];
  /** 抄送人员列表 */
  cCpersonnel?: ContractMember[];
  /** 附件列表 */
  fileList?: ContractFile[];
  /** 付款计划列表 */
  paymentPlanList?: PaymentPlanItem[];
  /** 付款记录列表 */
  paymentRecordList?: PaymentRecord[];
  /** 子合同列表 */
  subclassList?: Array<{ contractId: string; contractName?: string }>;
  /** 相关数据 */
  related?: string;
  /** 提醒设置 */
  reminder?: '0' | '1';
  /** 提前天数 */
  beforeDay?: number;
  /** 提醒人员 */
  beforeCautionMember?: string;
  /** 提醒频次 */
  beforeNum?: string;
  /** 超期提醒 */
  out?: '0' | '1';
  /** 超期提醒人员 */
  outCautionMember?: string;
  /** 超期提醒频次 */
  outNum?: string;
  /** 质保期 */
  qualityCount?: number;
  /** 质保单位 */
  qualityUnit?: string;
  /** 质保开始时间 */
  qualityStartDate?: string;
  /** 质保提醒 */
  quality?: '0' | '1';
  /** 质保提醒天数 */
  qualityNum?: number;
  /** 质保提醒人员 */
  qualityMember?: string;
  /** 收付款提醒 */
  receipt?: string;
  /** 验收提醒 */
  verification?: string;
  /** 合同选项卡设置 */
  tabSet?: string[];
}

/**
 * 合同列表查询参数
 */
export interface ContractQuery {
  /** 关键词 - 后端字段: keyword */
  keyword?: string;
  name?: string;
  /** 合同类型 - 后端字段: contractType */
  type?: ContractType;
  contractType?: string;
  /** 合同状态 - 后端字段: status */
  status?: ContractStatus;
  /** 负责人ID - 后端字段: principalId */
  principalId?: number;
  /** 部门ID - 后端字段: deptId */
  deptId?: number;
  /** 开始日期 - 后端字段: startDate */
  startDate?: string;
  startSignTime?: string;
  /** 结束日期 - 后端字段: endDate */
  endDate?: string;
  endSignTime?: string;
  /** 负责人名称 */
  principalName?: string;
  /** 负责人部门 */
  principalOffice?: string;
  /** 负责人岗位 */
  principalPost?: string;
  /** 付款类型 */
  paymentType?: PaymentType;
  /** 所属项目ID - 后端字段 belongProject（项目详情页合同 Tab 用它隔离数据） */
  belongProject?: string;
  /** 页码 */
  pageNum?: number;
  /** 页码别名：历史页面按 pageNo 传，api.ts 统一归一到后端的 pageNum */
  pageNo?: number;
  /** 每页数量 */
  pageSize?: number;
}

/**
 * 合同统计数据
 */
export interface ContractStatistics {
  /** 合同总数 */
  total?: number;
  /** 履行中合同数 */
  inProgress?: number;
  /** 有风险合同数 */
  atRisk?: number;
  /** 已违约合同数 */
  breached?: number;
  /** 即将到期合同数 */
  expiringSoon?: number;
  /** 已到期合同数 */
  expired?: number;
  /** 合同待收款 */
  daishou?: number;
  /** 合同已收款 */
  yishou?: number;
  /** 合同应付 */
  yingfu?: number;
  /** 合同已付 */
  yifu?: number;
}

/**
 * 合同首页统计数据
 */
export interface ContractDashboardStatistics {
  /** 我新建的合同数 */
  myCreate?: number;
  /** 抄送我的合同数 */
  caosong?: number;
  /** 我参与的合同数 */
  canyu?: number;
  /** 即将到期的合同数 */
  expiringSoon?: number;
  /** 风险合同数 */
  atRisk?: number;
  /** 归档合同数 */
  archived?: number;
}

/**
 * 合同健康度指标
 */
export interface HealthIndicator {
  /** 指标ID */
  id: string;
  /** 指标名称 */
  name: string;
  /** 指标值 */
  num: number;
}

/**
 * 年度合同量数据
 */
export interface YearContractData {
  /** 年份 */
  year: string;
  /** 每月合同数量 */
  month: number[];
}

/**
 * 季度数据
 */
export interface QuarterOption {
  id: number;
  name: string;
}

/**
 * 合同保存请求
 */
export interface ContractSaveRequest extends ContractBase {
  /** 合同成员 */
  contractMember?: Array<{ userId: string | number; type: ContractMemberType }>;
  /** 抄送人员 */
  cCpersonnel?: Array<{ userId: string | number; type: ContractMemberType }>;
  /** 子合同列表 */
  subclassList?: Array<{ contractId: string }>;
  /** 相关数据 */
  related?: string;
}

/**
 * 合同编辑表单数据
 */
export interface ContractFormData {
  /** 合同ID */
  id?: string;
  /** 合同编号 */
  no?: string;
  contractNo?: string;
  /** 合同标题 */
  name: string;
  contractName?: string;
  /** 合同类型 */
  type?: ContractType;
  contractType?: string;
  /** 付款类型 */
  paymentType?: PaymentType;
  /** 开始时间 */
  startTime?: string;
  startDate?: string;
  /** 结束时间 */
  endTime?: string;
  endDate?: string;
  /** 签署日期 */
  signTime?: string;
  signingDate?: string;
  /** 合同金额 */
  contractMoney?: number;
  amount?: number;
  /** 已收款金额 */
  gathering?: number;
  receivedAmount?: number;
  /** 已付款金额 */
  payment?: number;
  paidAmount?: number;
  /** 合同甲方 */
  partyA?: string;
  /** 合同乙方 */
  partyB?: string;
  /** 合同丙方 */
  partyC?: string;
  /** 合同丁方 */
  partyD?: string;
  /** 主要内容 */
  content?: string;
  /** 重要条款 */
  important?: string;
  /** 说明备注 */
  remarks?: string;
  remark?: string;
  /** 所属项目ID */
  belongProject?: string;
  /** 父合同ID */
  parentId?: string;
  /** 采购来源 */
  purchase?: string;
  /** 负责人列表 */
  principalList?: Array<{ id: number | string; name: string; photo?: string }>;
  /** 合同成员列表 */
  contractMember?: Array<{ id: number | string; name: string; photo?: string }>;
  /** 抄送成员列表 */
  cCpersonnel?: Array<{ id: number | string; name: string; photo?: string }>;
  /** 子合同列表 */
  subclassList?: string[];
  /** 附件列表 */
  fileList?: ContractFile[];
  /** 相关数据 */
  relatedList?: Array<{ moduleName: string; dataContent?: string }>;
  /** 提醒设置 */
  reminder?: '0' | '1';
  /** 提前天数 */
  beforeDay?: number;
  /** 提醒人员 */
  beforeCautionMember?: string;
  /** 提醒频次 */
  beforeNum?: string;
  /** 超期提醒 */
  out?: '0' | '1';
  /** 超期提醒人员 */
  outCautionMember?: string;
  /** 超期提醒频次 */
  outNum?: string;
  /** 质保期 */
  qualityCount?: number;
  /** 质保单位 */
  qualityUnit?: string;
  /** 质保开始时间 */
  qualityStartDate?: string;
  /** 质保提醒 */
  quality?: '0' | '1';
  /** 质保提醒天数 */
  qualityNum?: number;
  /** 质保提醒人员 */
  qualityMember?: string;
  /** 收付款提醒 */
  receipt?: string;
  /** 验收提醒 */
  verification?: string;
  /** 合同选项卡设置 */
  tabSet?: string[];
  /**
   * 自动计算时间（合同期限，仅由起止日期算出的展示值，不落库）。
   * 20261104-chenweihua BasicInfoForm 选完日期范围会写它、模板也要读它，
   * 缺这一条时 vue-tsc 报 TS2353/TS2339：ContractFormData 上不存在 autoTime。
   */
  autoTime?: string;
}

/**
 * 用户选择器返回结果
 */
export interface UserSelectorResult {
  /** 用户ID */
  id: number;
  /** 用户名 */
  name: string;
  /** 用户头像 */
  photo?: string;
}

/**
 * 合同状态统计项
 */
export interface ContractStatusItem {
  /** 状态ID */
  id: number;
  /** 状态名称 */
  name: string;
  /** 数量 */
  num: number;
  /** 百分比 */
  percent: number;
}

/** ========== 合同结算相关类型 ========== */

/**
 * 结算状态枚举
 */
export type SettlementStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';

/**
 * 结算状态映射
 */
export const SETTLEMENT_STATUS_MAP: Record<
  SettlementStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: '草稿', type: 'default' },
  pending: { label: '待审核', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'error' },
  completed: { label: '已完成', type: 'success' },
  cancelled: { label: '已撤回', type: 'default' }
};

/**
 * 结算类型枚举
 */
export type SettlementType = 'final' | 'partial';

/**
 * 结算类型映射
 */
export const SETTLEMENT_TYPE_MAP: Record<SettlementType, { label: string; color: string }> = {
  final: { label: '最终结算', color: '#0088fe' },
  partial: { label: '部分结算', color: '#e6a23c' }
};

/**
 * 结算方式选项
 */
export const SETTLEMENT_METHOD_OPTIONS = [
  { label: '银行转账', value: 'bank_transfer' },
  { label: '现金', value: 'cash' },
  { label: '支票', value: 'check' },
  { label: '商业汇票', value: 'commercial_bill' },
  { label: '其他', value: 'other' }
];

/**
 * 结算附件
 */
export interface SettlementAttachment {
  /** 文件ID */
  id?: string;
  /** 文件名 */
  name: string;
  /** 文件URL */
  url: string;
}

/**
 * 结算记录项
 */
export interface SettlementItem {
  /** 结算ID */
  id: string;
  /** 结算编号 */
  settlementNo: string;
  /** 结算类型：最终/部分 */
  settlementType: SettlementType;
  /** 结算金额 */
  amount: number;
  /** 税额 */
  taxAmount?: number;
  /** 税率 */
  taxRate?: number;
  /** 结算日期 */
  settlementDate: string;
  /** 结算方式 */
  settlementMethod: string;
  /** 结算依据 */
  basis?: string;
  /** 状态 */
  status: SettlementStatus;
  /** 申请人ID */
  applicantId?: number;
  /** 申请人名称 */
  applicantName?: string;
  /** 申请时间 */
  applyTime?: string;
  /** 审核时间 */
  approveTime?: string;
  /** 完成时间 */
  completeTime?: string;
  /** 备注 */
  remark?: string;
  /** 关联付款计划ID */
  relatedPaymentPlanId?: string;
  /** 关联发票ID */
  relatedInvoiceId?: string;
  /** 附件列表 */
  attachments?: SettlementAttachment[];
  /** 审批流程节点 */
  approvalNodes?: ApprovalNode[];
}

/**
 * 审批节点
 */
export interface ApprovalNode {
  /** 节点ID */
  id: string;
  /** 节点名称 */
  name: string;
  /** 审批人 */
  approver?: string;
  /** 审批状态 */
  status?: 'pending' | 'approved' | 'rejected' | 'skip';
  /** 审批意见 */
  comment?: string;
  /** 审批时间 */
  time?: string;
}

/**
 * 结算统计数据
 */
export interface SettlementStats {
  /** 合同总金额 */
  totalAmount: number;
  /** 已结算金额 */
  settledAmount: number;
  /** 待结算金额 */
  pendingAmount: number;
  /** 未结算金额 */
  unsettledAmount: number;
  /** 结算次数 */
  settlementCount: number;
}

/**
 * 结算表单数据
 */
export interface SettlementFormData {
  /** 结算类型 */
  settlementType: SettlementType;
  /** 结算金额 */
  amount: number;
  /** 税率 */
  taxRate?: number;
  /** 结算日期 */
  settlementDate?: number;
  /** 结算方式 */
  settlementMethod?: string;
  /** 结算依据 */
  basis?: string;
  /** 关联付款计划 */
  relatedPaymentPlanId?: string;
  /** 关联发票 */
  relatedInvoiceId?: string;
  /** 备注 */
  remark?: string;
}

/** ========== 发票管理类型 ========== */

/**
 * 发票类型枚举
 */
export type InvoiceType = 'special' | 'normal';

/**
 * 发票认证状态枚举
 */
export type InvoiceCertifyStatus = 'pending' | 'certified' | 'rejected';

/**
 * 发票状态枚举
 */
export type InvoiceStatus = 'pending' | 'completed';

/**
 * 发票项目
 */
export interface InvoiceItem {
  /** 发票ID */
  id: string;
  /** 合同ID */
  contractId?: string;
  /** 发票方向：issue-开票 receive-收票 */
  type: 'issue' | 'receive';
  /** 发票类型：special-专票 normal-普票 */
  invoiceType: InvoiceType;
  /** 发票抬头 */
  title: string;
  /** 税率 */
  taxRate: number;
  /** 金额 */
  amount: number;
  /** 税额 */
  taxAmount: number;
  /** 发票号码 */
  invoiceNo: string;
  /** 发票日期 */
  invoiceDate: string;
  /** 认证状态 */
  certifyStatus: InvoiceCertifyStatus;
  /** 认证日期 */
  certifyDate: string;
  /** 是否红冲 */
  redFlushed: boolean;
  /** 红冲日期 */
  redFlushDate: string;
  /** 状态 */
  status: InvoiceStatus;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: string;
  /** 创建人 */
  createBy?: string;
}

/** ========== 合同任务类型 ========== */

/**
 * 任务状态枚举
 */
export type TaskStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

/**
 * 任务优先级枚举
 */
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

/**
 * 任务项目
 */
export interface TaskItem {
  /** 任务ID */
  id: string;
  /** 合同ID */
  contractId?: string;
  /** 任务标题 */
  title: string;
  /** 任务描述 */
  description?: string;
  /** 状态 */
  status: TaskStatus;
  /** 优先级 */
  priority: TaskPriority;
  /**
   * 负责人ID
   * 20261105-chenweihua 后端 assigneeId 是 Long，Jackson 全局把 Long 序列化成字符串，
   * 所以运行时拿到的其实是 '1282359019545343551' 这种雪花串；用 number | string 如实标注，
   * 前端严禁再 Number() 它（19 位会丢精度）。人员选择器回填的是 string，直接透传即可。
   */
  assigneeId?: number | string;
  /** 负责人名称 */
  assigneeName?: string;
  /** 负责人头像 */
  assigneeAvatar?: string;
  /** 截止日期 */
  dueDate?: string;
  /** 开始日期 */
  startDate?: string;
  /** 完成日期 */
  completedDate?: string;
  /** 进度 */
  progress?: number;
  /** 评论数 */
  commentCount?: number;
  /** 创建时间 */
  createTime?: string;
}

/**
 * 任务评论
 */
export interface TaskComment {
  /** 评论ID */
  id: string;
  /** 任务ID */
  taskId: string;
  /** 评论内容 */
  content: string;
  /** 评论用户ID */
  userId: number;
  /** 评论用户名 */
  userName: string;
  /** 评论用户头像 */
  userAvatar?: string;
  /** 创建时间 */
  createTime: string;
}

/**
 * 工单状态枚举
 */
export type WorkOrderStatus = 'created' | 'assigned' | 'processing' | 'completed' | 'closed' | 'cancelled';

/**
 * 工单状态映射
 */
export const WORK_ORDER_STATUS_MAP: Record<
  WorkOrderStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' | 'processing' }
> = {
  created: { label: '待分配', type: 'warning' },
  assigned: { label: '已分配', type: 'info' },
  processing: { label: '处理中', type: 'processing' },
  completed: { label: '已完成', type: 'success' },
  closed: { label: '已关闭', type: 'default' },
  cancelled: { label: '已取消', type: 'error' }
};

/**
 * 工单优先级枚举
 */
export type WorkOrderPriority = 'low' | 'medium' | 'high' | 'urgent';

/**
 * 工单优先级映射
 */
export const WORK_ORDER_PRIORITY_MAP: Record<
  WorkOrderPriority,
  { label: string; type: 'default' | 'info' | 'warning' | 'error' }
> = {
  low: { label: '低', type: 'default' },
  medium: { label: '中', type: 'info' },
  high: { label: '高', type: 'warning' },
  urgent: { label: '紧急', type: 'error' }
};

/**
 * 工单类型选项
 */
export const WORK_ORDER_TYPE_OPTIONS = [
  { label: '咨询', value: 'consult' },
  { label: '问题', value: 'issue' },
  { label: '变更', value: 'change' },
  { label: '投诉', value: 'complaint' },
  { label: '其他', value: 'other' }
];

/**
 * 工单项目
 */
export interface WorkOrderItem {
  /** 工单ID */
  id: string;
  /** 合同ID */
  contractId?: string;
  /** 工单标题 */
  title: string;
  /** 工单类型编码 */
  type: string;
  /** 工单类型名称 */
  typeName: string;
  /** 工单描述 */
  description?: string;
  /** 状态 */
  status: WorkOrderStatus;
  /** 状态名称 */
  statusName: string;
  /** 优先级 */
  priority: WorkOrderPriority;
  /** 优先级名称 */
  priorityName: string;
  /** 发起人ID */
  requesterId?: number;
  /** 发起人名称 */
  requesterName?: string;
  /** 处理人ID */
  handlerId?: number;
  /** 处理人名称 */
  handlerName?: string;
  /** 处理人头像 */
  handlerAvatar?: string;
  /** 期望完成时间 */
  expectTime?: string;
  /** 完成时间 */
  completeTime?: string;
  /** 满意度评分 1-5 */
  satisfactionScore?: number;
  /** 满意度评价内容 */
  satisfactionComment?: string;
  /** 评论数 */
  commentCount?: number;
  /** 附件数 */
  attachmentCount?: number;
  /** SLA是否超时 */
  slaOverdue?: boolean;
  /** 创建时间 */
  createTime?: string;
}

/**
 * 工单评论
 */
export interface WorkOrderComment {
  /** 评论ID */
  id: string;
  /** 工单ID */
  workOrderId: string;
  /** 评论内容 */
  content: string;
  /** 评论用户ID */
  userId: number;
  /** 评论用户名 */
  userName: string;
  /** 评论用户头像 */
  userAvatar?: string;
  /** 创建时间 */
  createTime: string;
}

/**
 * 工单表单数据
 */
export interface WorkOrderFormData {
  /** 工单类型 */
  type: string;
  /** 工单标题 */
  title: string;
  /** 工单描述 */
  description?: string;
  /** 优先级 */
  priority: WorkOrderPriority;
  /** 期望处理时间 */
  expectTime?: number;
}

/**
 * 工单回复（详情页「处理进展」时间轴上的一条）
 *
 * 20261105-chenweihua 对应后端实体 SysContractWorkOrderReply。
 * 只有新增与查询两个接口：回复是留痕，不提供编辑/删除，所以这里没有 updateTime。
 * 后端两个接口只验登录（不挂 oa:contract:* 权限码），任何账号都能读能写，
 * 因此这个类型不预设任何权限前提。
 */
export interface WorkOrderReplyItem {
  /** 回复ID（雪花，字符串透传，严禁 Number()） */
  id: string;
  /** 所属工单ID（雪花，同样按字符串处理） */
  workOrderId: string;
  /** 冗余合同ID：只服务于后端删合同时的级联清理，前端不参与任何计算 */
  contractId?: string;
  /** 回复正文 */
  content: string;
  /** 回复人ID：服务端按登录态写入，前端传了也不采信，故只做展示/取头像用 */
  userId?: string;
  /** 回复人姓名（入库快照，不 join 用户表，用户改名也不影响历史留痕） */
  userName?: string;
  /** 回复人头像（同为快照） */
  userAvatar?: string;
  /** 回复时间：后端已按它正序返回（最早的在最上面），前端不再排序 */
  createTime: string;
}

/** ========== 工单常量导出 ========== */
// 注：WORK_ORDER_STATUS_MAP / WORK_ORDER_PRIORITY_MAP / WORK_ORDER_TYPE_OPTIONS
//     已在文件上半部分（约 836-1000 行）定义一次，此处不再重复导出，避免编译错误。
//     若需调整这些常量的内容，请修改原始定义处。

/** ========== 合同变更类型 ========== */

/**
 * 变更类型枚举
 */
export type ChangeType = 'amount' | 'period' | 'term' | 'party' | 'other';

/**
 * 变更状态枚举
 */
export type ChangeStatus = 'draft' | 'pending' | 'approved' | 'rejected';

/**
 * 变更项目
 *
 * 20261105-chenweihua 按后端实体 SysContractChange 的真实列补全（原先缺 applicantId 与审批四列，
 * 界面拿不到审批人、也没法在整行覆盖时把申请人原样带回）。
 * 可空列一律标成 `T | null` 而不是只写 `?:`：后端这些列真会返回 JSON null，
 * 而「编辑=整行覆盖」时我们必须把 null 显式写回报文，只标 optional 会让 TS 拒绝传 null。
 */
export interface ChangeItem {
  /** 变更ID（雪花，字符串透传，严禁 Number()） */
  id: string;
  /** 合同ID */
  contractId?: string;
  /** 变更单号：新增时服务端生成 BG+日期+序号，编辑时必须原样带回 */
  changeNo: string;
  /** 变更类型 */
  changeType: ChangeType;
  /** 变更类型名称：后端 decorateChange 现算的派生列，不入库、提交不用带 */
  changeTypeName: string;
  /** 变更标题 */
  title: string;
  /** 变更内容 */
  content: string;
  /** 变更原因 */
  reason: string;
  /** 变更前的值 */
  originalValue?: string | null;
  /** 变更后的值 */
  newValue?: string | null;
  /** 金额变更（BigDecimal 下发为字符串，api 层已转 number；负数=减额） */
  amountChange?: number | null;
  /** 状态 */
  status: ChangeStatus;
  /** 状态名称：后端派生列，同上 */
  statusName: string;
  /** 申请人ID：登录用户，新增时服务端写入；编辑必须带回，否则整行覆盖清列 */
  applicantId?: string | null;
  /** 申请人名称 */
  applicantName?: string | null;
  /** 申请时间：LocalDateTime 串 'yyyy-MM-dd HH:mm:ss'，草稿态为 null，提交审批时服务端写入 */
  applyTime?: string | null;
  /** 审批人ID：仅 /change/{id}/approve 写，保存接口不碰 */
  approverId?: string | null;
  /** 审批人名称 */
  approverName?: string | null;
  /** 审批时间：LocalDateTime 串，未审批为 null */
  approveTime?: string | null;
  /** 审批意见 */
  approveComment?: string | null;
}

/**
 * 变更差异
 */
export interface ChangeDiff {
  /** 字段名 */
  field: string;
  /** 字段中文名 */
  fieldName: string;
  /** 旧值 */
  oldValue: string;
  /** 新值 */
  newValue: string;
}

/** ========== 合同结算类型（扩展）========== */

/**
 * 合同结算项目 - 独立接口使用
 */
export interface ContractSettlementItem {
  /** 结算ID */
  id: string;
  /** 合同ID */
  contractId?: string;
  /** 结算编号 */
  settlementNo: string;
  /** 结算类型：final-最终结算 partial-部分结算 */
  settlementType: SettlementType;
  /** 结算金额 */
  amount: number;
  /** 税额 */
  taxAmount?: number;
  /** 税率 */
  taxRate?: number;
  /** 结算日期 */
  settlementDate: string;
  /** 结算方式 */
  settlementMethod: string;
  /** 结算依据 */
  basis?: string;
  /** 状态 */
  status: SettlementStatus;
  /** 状态名称 */
  statusName: string;
  /** 申请人名称 */
  applicantName?: string;
  /** 申请时间 */
  applyTime?: string;
}

/**
 * 合同结算统计数据
 */
export interface ContractSettlementStats {
  /** 合同总金额 */
  totalAmount: number;
  /** 已结算金额 */
  settledAmount: number;
  /** 待结算金额 */
  pendingAmount: number;
  /** 未结算金额 */
  unsettledAmount: number;
}

/** ========== 合同风险类型 ========== */

/**
 * 风险等级枚举
 */
export type RiskLevel = 'low' | 'medium' | 'high' | 'extreme';

/**
 * 风险等级映射
 */
export const RISK_LEVEL_MAP: Record<RiskLevel, { label: string; color: string }> = {
  extreme: { label: '极高', color: '#f56c6c' },
  high: { label: '高', color: '#e6a23c' },
  medium: { label: '中', color: '#0088fe' },
  low: { label: '低', color: '#67c23a' }
};

/**
 * 风险等级颜色
 */
export const RISK_LEVEL_COLORS: Record<RiskLevel, string> = {
  extreme: '#f56c6c',
  high: '#e6a23c',
  medium: '#0088fe',
  low: '#67c23a'
};

/**
 * 风险类别枚举
 *
 * 20261106-chenweihua 与后端 SysContractRisk.CATEGORY_* 对齐：
 * 类别码从 amount|period|compliance|performance|credit 收敛为
 * amount|deadline|compliance|performance|credit（period 并入 deadline，期限风险）。
 */
export type RiskCategory = 'amount' | 'deadline' | 'compliance' | 'performance' | 'credit';

/**
 * 风险类别映射
 */
export const RISK_CATEGORY_MAP: Record<RiskCategory, { label: string; color: string }> = {
  amount: { label: '金额风险', color: '#e6a23c' },
  deadline: { label: '期限风险', color: '#0088fe' },
  compliance: { label: '合规风险', color: '#f56c6c' },
  performance: { label: '履约风险', color: '#9b59b6' },
  credit: { label: '信用风险', color: '#2ecc71' }
};

/**
 * 风险状态枚举
 *
 * 20261106-chenweihua 与后端 SysContractRisk.STATUS_* 对齐：
 * identified|assessed|handling|resolved|accepted -> pending|handling|assessed|resolved|closed。
 */
export type RiskStatus = 'pending' | 'handling' | 'assessed' | 'resolved' | 'closed';

/**
 * 风险状态映射
 */
export const RISK_STATUS_MAP: Record<
  RiskStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待处理', type: 'info' },
  handling: { label: '处理中', type: 'warning' },
  assessed: { label: '已评估', type: 'warning' },
  resolved: { label: '已解决', type: 'success' },
  closed: { label: '已关闭', type: 'default' }
};

/**
 * 风险项
 */
export interface RiskItem {
  /** 风险ID */
  id: string;
  /** 风险标题 */
  title: string;
  /** 风险类别 */
  category: RiskCategory;
  /** 风险类别名称 */
  categoryName: string;
  /** 风险等级 */
  level: RiskLevel;
  /** 风险等级名称 */
  levelName: string;
  /** 可能性 1-5 */
  probability: number;
  /** 影响程度 1-5 */
  impact: number;
  /** 风险值 = probability * impact */
  riskValue: number;
  /** 处理状态 */
  status: RiskStatus;
  /** 状态名称 */
  statusName: string;
  /** 风险描述 */
  description?: string;
  /** 应对方案 */
  response?: string;
  /** 责任人ID（雪花ID经后端序列化后为字符串，兼容两种形态） */
  handlerId?: number | string;
  /** 责任人名称 */
  handlerName?: string;
  /** 截止日期 */
  dueDate?: string;
  /** 解决日期 */
  resolveDate?: string;
  /** 创建时间 */
  createTime: string;
}

/**
 * 风险统计数据
 */
export interface RiskStats {
  /** 风险总数 */
  totalRisks: number;
  /** 高风险数量 */
  highRisks: number;
  /** 中风险数量 */
  mediumRisks: number;
  /** 低风险数量 */
  lowRisks: number;
  /** 极高风险数量 */
  extremeRisks: number;
  /** 已解决风险数量 */
  resolvedRisks: number;
  /** 处理中风险数量 */
  handlingRisks: number;
}

/**
 * 风险分布项
 */
export interface RiskDistributionItem {
  /** 风险类别 */
  category: RiskCategory;
  /** 类别名称 */
  categoryName: string;
  /** 数量 */
  count: number;
  /** 占比 */
  percentage: number;
}

/**
 * 风险趋势项
 */
export interface RiskTrendItem {
  /** 月份 */
  month: string;
  /** 新增风险 */
  newRisks: number;
  /** 已解决 */
  resolvedRisks: number;
  /** 累计风险 */
  totalRisks: number;
}

/**
 * 风险表单数据
 */
export interface RiskFormData {
  /** 风险标题 */
  title: string;
  /** 风险类别 */
  category: RiskCategory | null;
  /** 风险等级 */
  level: RiskLevel | null;
  /** 可能性 */
  probability: number;
  /** 影响程度 */
  impact: number;
  /** 风险描述 */
  description: string;
  /** 应对方案 */
  response: string;
  /** 责任人ID（UserSelector 回传 number|string） */
  handlerId: number | string | null;
  /** 责任人名称（仅前端回显用，提交时由服务端取登录/所选人员信息） */
  handlerName?: string;
  /** 截止日期（时间戳） */
  dueDate: number | null;
  /** 备注 */
  remark: string;
}

/** ========== 合同纠纷类型 ========== */

/**
 * 纠纷类型枚举
 *
 * 20261106-chenweihua 与后端 SysContractDispute.TYPE_* 对齐，共 5 码：
 * negotiation(协商) | litigation(诉讼) | arbitration(仲裁) | mediation(调解) | other(其他)
 */
export type DisputeType = 'negotiation' | 'litigation' | 'arbitration' | 'mediation' | 'other';

/**
 * 纠纷类型映射
 */
export const DISPUTE_TYPE_MAP: Record<DisputeType, { label: string; color: string }> = {
  negotiation: { label: '协商', color: '#e6a23c' },
  litigation: { label: '诉讼', color: '#0088fe' },
  arbitration: { label: '仲裁', color: '#909399' },
  mediation: { label: '调解', color: '#2ecc71' },
  other: { label: '其他', color: '#909399' }
};

/**
 * 案件状态枚举
 *
 * 20261106-chenweihua 与后端 SysContractDispute.CASE_STATUS_* 对齐，共 5 码：
 * negotiating(协商中) | litigating(诉讼中) | arbitrating(仲裁中) | closed(已结案) | withdrawn(已撤诉)
 */
export type DisputeCaseStatus = 'negotiating' | 'litigating' | 'arbitrating' | 'closed' | 'withdrawn';

/**
 * 案件状态映射
 */
export const DISPUTE_STATUS_MAP: Record<
  DisputeCaseStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  negotiating: { label: '协商中', type: 'warning' },
  litigating: { label: '诉讼中', type: 'info' },
  arbitrating: { label: '仲裁中', type: 'default' },
  closed: { label: '已结案', type: 'success' },
  withdrawn: { label: '已撤诉', type: 'info' }
};

/**
 * 案件阶段枚举
 *
 * 20261106-chenweihua 与后端 SysContractCaseProgress.stage 码值对齐，共 5 档：
 * filing(立案) | hearing(开庭) | judgment(判决) | execution(执行) | closed(结案)
 */
export type DisputeStage = 'filing' | 'hearing' | 'judgment' | 'execution' | 'closed';

/**
 * 案件阶段映射（带进度百分比）
 */
export const DISPUTE_STAGE_MAP: Record<DisputeStage, { label: string; progress: number }> = {
  filing: { label: '立案', progress: 20 },
  hearing: { label: '开庭', progress: 45 },
  judgment: { label: '判决', progress: 70 },
  execution: { label: '执行', progress: 90 },
  closed: { label: '结案', progress: 100 }
};

/**
 * 证据类型枚举
 *
 * 20261106-chenweihua 与后端 SysContractEvidence.EVIDENCE_TYPE_* 对齐，共 6 码：
 * contract(合同文件) | letter(往来函件) | invoice(发票票据) | photo(照片影像) | record(录音录像) | other(其他)
 */
export type EvidenceType = 'contract' | 'letter' | 'invoice' | 'photo' | 'record' | 'other';

/**
 * 证据类型选项（NSelect options）
 */
export const EVIDENCE_TYPE_OPTIONS: Array<{ label: string; value: EvidenceType }> = [
  { label: '合同文件', value: 'contract' },
  { label: '往来函件', value: 'letter' },
  { label: '发票票据', value: 'invoice' },
  { label: '照片影像', value: 'photo' },
  { label: '录音录像', value: 'record' },
  { label: '其他', value: 'other' }
];

/**
 * 纠纷记录项
 */
export interface DisputeItem {
  /** 纠纷ID */
  id: string;
  /** 合同ID */
  contractId?: string;
  /** 纠纷单号（LF + yyyyMMdd + 3位流水，服务端生成） */
  disputeNo?: string;
  /** 纠纷类型 */
  disputeType: DisputeType;
  /** 纠纷类型名称 */
  disputeTypeName: string;
  /** 纠纷原因 */
  disputeReason: string;
  /** 涉案金额（后端 DECIMAL，可为空；null/缺省时列表展示 '-'） */
  disputeAmount?: number;
  /** 涉及方（后端 String 列；旧数据可能是 JSON 数组串，展示时前端兜底解析） */
  involvedParties?: string;
  /** 案件状态 */
  caseStatus: DisputeCaseStatus;
  /** 案件状态名称 */
  caseStatusName: string;
  /** 当前阶段 */
  currentStage?: DisputeStage | null;
  /** 当前阶段名称 */
  currentStageName?: string | null;
  /** 受理法院/仲裁机构 */
  courtOrArbitration?: string;
  /** 案号 */
  caseNumber?: string;
  /** 立案日期 */
  filingDate?: string;
  /** 开庭日期 */
  hearingDate?: string;
  /** 经办人ID（雪花ID字符串化，兼容两种形态） */
  handlerId?: number | string;
  /** 经办人名称 */
  handlerName?: string;
  /** 委托律师 */
  lawyer?: string;
  /** 律师费 */
  lawyerFee?: number;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/**
 * 纠纷统计数据
 */
export interface DisputeStats {
  /** 案件总数 */
  totalCases: number;
  /** 协商中数量 */
  negotiatingCount: number;
  /** 诉讼中数量 */
  litigatingCount: number;
  /** 仲裁中数量 */
  arbitratingCount: number;
  /** 已结案数量 */
  closedCount: number;
  /** 涉案总金额 */
  totalDisputeAmount: number;
}

/**
 * 证据材料项
 */
export interface EvidenceItem {
  /** 证据ID */
  id: string;
  /** 纠纷ID */
  disputeId: string;
  /** 合同ID（冗余列，删除合同时级联清理用） */
  contractId?: string;
  /** 证据名称 */
  evidenceName: string;
  /** 证据类型 */
  evidenceType: EvidenceType;
  /** 证据类型名称 */
  evidenceTypeName: string;
  /** 描述 */
  description?: string;
  /** 文件路径（文件本体走 /system/contract/file/upload 上传，此处登记业务元数据） */
  filePath?: string;
  /** 文件名 */
  fileName?: string;
  /** 文件大小（字节） */
  fileSize?: number;
  /** 是否关键证据 */
  isKeyEvidence?: boolean;
  /** 上传人ID */
  uploaderId?: number | string;
  /** 上传人名称（服务端取登录态） */
  uploaderName?: string;
  /** 上传日期 */
  uploadDate?: string;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: string;
}

/**
 * 案件进度项
 */
export interface CaseProgressItem {
  /** 进度ID */
  id: string;
  /** 纠纷ID */
  disputeId: string;
  /** 合同ID（冗余列） */
  contractId?: string;
  /** 案件阶段码值（filing/hearing/judgment/execution/closed） */
  stage: DisputeStage;
  /** 进展日期 */
  progressDate?: string;
  /** 进展内容 */
  progressContent: string;
  /** 阶段结果 */
  progressResult?: string;
  /** 下一步计划 */
  nextStep?: string;
  /** 操作人ID */
  operatorId?: number | string;
  /** 操作人名称（服务端取登录态） */
  operatorName?: string;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: string;
}

/**
 * 纠纷表单数据
 */
export interface DisputeFormData {
  /** 纠纷类型 */
  disputeType: DisputeType | null;
  /** 纠纷原因 */
  disputeReason: string;
  /** 涉案金额 */
  disputeAmount: number | null;
  /** 涉及方（逗号分隔文本，直接落 String 列） */
  involvedParties: string;
  /** 案件状态 */
  caseStatus: DisputeCaseStatus;
  /** 受理法院/仲裁机构 */
  courtOrArbitration: string;
  /** 案号 */
  caseNumber: string;
  /** 开庭日期（时间戳） */
  hearingDate: number | null;
  /** 经办人ID（UserSelector 回传 number|string） */
  handlerId: number | string | null;
  /** 经办人名称 */
  handlerName: string;
  /** 备注 */
  remark: string;
}

/**
 * 证据表单数据
 */
export interface EvidenceFormData {
  /** 证据名称 */
  evidenceName: string;
  /** 证据类型 */
  evidenceType: EvidenceType | null;
  /** 描述 */
  description: string;
  /** 是否关键证据 */
  isKeyEvidence: boolean;
  /** 备注 */
  remark: string;
}

/**
 * 进度更新表单数据
 */
export interface ProgressFormData {
  /** 案件阶段 */
  stage: DisputeStage | null;
  /** 进展日期（时间戳） */
  progressDate: number | null;
  /** 进展内容 */
  progressContent: string;
  /** 阶段结果 */
  progressResult: string;
  /** 下一步计划 */
  nextStep: string;
  /** 备注 */
  remark: string;
}

/** ========== 字段映射工具 ========== */

/**
 * 将后端响应字段映射为前端类型
 * 后端字段: contractNo, contractName, contractType, amount, receivedAmount, paidAmount,
 *           signingDate, startDate, endDate, principalId, principalName, deptId, deptName
 * 前端字段: no, name, type, contractMoney, gathering, payment, signTime, startTime, endTime,
 *           principal, principalName (same), deptId (same), deptName (same)
 */
export function mapBackendToContractDetail(raw: Record<string, unknown>): ContractDetail {
  return {
    id: raw.id as string | undefined,
    // 后端 contractNo -> 前端 no/contractNo
    no: (raw.contractNo as string) || (raw.no as string),
    contractNo: raw.contractNo as string | undefined,
    // 后端 contractName -> 前端 name/contractName
    name: (raw.contractName as string) || (raw.name as string),
    contractName: raw.contractName as string | undefined,
    // 后端 contractType -> 前端 type/contractType
    type: (raw.contractType as ContractType) || (raw.type as ContractType),
    contractType: raw.contractType as string | undefined,
    // 后端 amount -> 前端 contractMoney/amount
    contractMoney: (raw.amount as number) || (raw.contractMoney as number),
    amount: raw.amount as number | undefined,
    // 后端 receivedAmount -> 前端 gathering/receivedAmount
    gathering: (raw.receivedAmount as number) || (raw.gathering as number),
    receivedAmount: raw.receivedAmount as number | undefined,
    // 后端 paidAmount -> 前端 payment/paidAmount
    payment: (raw.paidAmount as number) || (raw.payment as number),
    paidAmount: raw.paidAmount as number | undefined,
    // 日期字段
    signTime: (raw.signingDate as string) || (raw.signTime as string),
    signingDate: raw.signingDate as string | undefined,
    startTime: (raw.startDate as string) || (raw.startTime as string),
    startDate: raw.startDate as string | undefined,
    endTime: (raw.endDate as string) || (raw.endTime as string),
    endDate: raw.endDate as string | undefined,
    // 甲方乙方
    partyA: raw.partyA as string | undefined,
    partyB: raw.partyB as string | undefined,
    partyC: raw.partyC as string | undefined,
    partyD: raw.partyD as string | undefined,
    // 负责人
    principal: (raw.principalId as number | string) || (raw.principal as number | string),
    principalId: raw.principalId as number | undefined,
    principalName: raw.principalName as string | undefined,
    // 部门
    deptId: raw.deptId as number | undefined,
    deptName: raw.deptName as string | undefined,
    // 内容备注
    content: raw.content as string | undefined,
    remarks: (raw.remark as string) || (raw.remarks as string),
    remark: raw.remark as string | undefined,
    // 元数据
    status: raw.status as ContractStatus | undefined,
    paymentType: raw.paymentType as PaymentType | undefined,
    createBy: raw.createBy as string | undefined,
    createDate: raw.createTime as string | undefined,
    updateBy: raw.updateBy as string | undefined,
    updateTime: raw.updateTime as string | undefined
  };
}

/**
 * 将前端表单数据映射为后端请求
 */
export function mapFormToBackend(data: Partial<ContractFormData>): Record<string, unknown> {
  return {
    id: data.id,
    contractNo: data.contractNo || data.no,
    contractName: data.contractName || data.name,
    contractType: data.contractType || data.type,
    amount: data.amount || data.contractMoney,
    receivedAmount: data.receivedAmount || data.gathering,
    paidAmount: data.paidAmount || data.payment,
    signingDate: data.signingDate || data.signTime,
    startDate: data.startDate || data.startTime,
    endDate: data.endDate || data.endTime,
    partyA: data.partyA,
    partyB: data.partyB,
    partyC: data.partyC,
    partyD: data.partyD,
    principalId: data.principalList?.[0]?.id,
    principalName: data.principalList?.[0]?.name,
    content: data.content,
    remark: data.remark || data.remarks,
    paymentType: data.paymentType
  };
}

/** ========== 合同范本库类型 ========== */

/**
 * 范本分类枚举
 */
export type TemplateCategory = 'purchase' | 'sale' | 'service' | 'lease' | 'investment' | 'labor' | 'other';

/**
 * 范本状态枚举
 */
export type TemplateStatus = 'draft' | 'published' | 'archived';

/**
 * 变量类型枚举
 */
export type VariableType = 'text' | 'number' | 'date' | 'select';

/**
 * 范本变量
 */
export interface TemplateVariable {
  /** 变量键名 */
  key: string;
  /** 显示标签 */
  label: string;
  /** 变量类型 */
  type: VariableType;
  /** 是否必填 */
  required: boolean;
  /** 默认值 */
  defaultValue?: string;
  /** 选项列表（select类型用） */
  options?: string[];
}

/**
 * 合同范本
 */
export interface ContractTemplate {
  /** 范本ID */
  id: string;
  /** 范本名称 */
  name: string;
  /** 分类编码 */
  category: TemplateCategory;
  /** 分类名称 */
  categoryName: string;
  /** 范本内容 */
  content: string;
  /** 变量列表 */
  variables: TemplateVariable[];
  /** 标签列表 */
  tags: string[];
  /** 版本号 */
  version: number;
  /** 使用次数 */
  useCount: number;
  /** 最后使用时间 */
  lastUseTime?: string;
  /** 创建时间 */
  createTime: string;
  /** 更新时间 */
  updateTime: string;
  /** 状态 */
  status: TemplateStatus;
}

/**
 * 范本统计
 */
export interface TemplateStats {
  /** 范本总数 */
  totalCount: number;
  /** 使用总次数 */
  totalUseCount: number;
  /** 本月新增 */
  monthlyNew: number;
}

/**
 * 条款片段
 */
export interface ClauseItem {
  /** 条款ID */
  id: string;
  /** 条款标题 */
  title: string;
  /** 条款内容 */
  content: string;
  /** 分类 */
  category: string;
  /** 使用次数 */
  useCount: number;
}

/**
 * 分类映射
 */
export const CATEGORY_MAP: Record<TemplateCategory, { label: string; color: string }> = {
  purchase: { label: '采购合同', color: '#0088fe' },
  sale: { label: '销售合同', color: '#67c23a' },
  service: { label: '服务合同', color: '#9b59b6' },
  lease: { label: '租赁合同', color: '#e6a23c' },
  investment: { label: '投资合同', color: '#f56c6c' },
  labor: { label: '劳动合同', color: '#1abc9c' },
  other: { label: '其他合同', color: '#909399' }
};

/**
 * 状态映射
 */
export const TEMPLATE_STATUS_MAP: Record<
  TemplateStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: '草稿', type: 'default' },
  published: { label: '已发布', type: 'success' },
  archived: { label: '已归档', type: 'warning' }
};

/**
 * 分类选项（用于下拉选择）
 */
export const CATEGORY_OPTIONS: Array<{ label: string; value: TemplateCategory }> = [
  { label: '采购合同', value: 'purchase' },
  { label: '销售合同', value: 'sale' },
  { label: '服务合同', value: 'service' },
  { label: '租赁合同', value: 'lease' },
  { label: '投资合同', value: 'investment' },
  { label: '劳动合同', value: 'labor' },
  { label: '其他合同', value: 'other' }
];

/**
 * 状态选项（用于下拉选择）
 */
export const TEMPLATE_STATUS_OPTIONS: Array<{ label: string; value: TemplateStatus }> = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已归档', value: 'archived' }
];
