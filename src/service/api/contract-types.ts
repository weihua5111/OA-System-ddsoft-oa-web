/**
 * Contract 合同管理模块类型定义
 * 对应后端 /oa/contract API
 * @author chenweihua
 */

// ============================================================
// 枚举定义
// ============================================================

// 合同状态枚举
export type ContractStatus =
  | '0' // 后端数字状态 - 草稿
  | '1' // 后端数字状态 - 履行中
  | '2' // 后端数字状态 - 已保全
  | '3' // 后端数字状态 - 已到期
  | '4' // 后端数字状态 - 已完成
  | '5' // 后端数字状态 - 已归档
  | 'draft' // 前端字符串状态
  | 'pending' // 前端字符串状态
  | 'signing' // 前端字符串状态
  | 'performing' // 前端字符串状态
  | 'completed' // 前端字符串状态
  | 'cancelled' // 前端字符串状态
  | 'expired'; // 前端字符串状态
// 付款类型
export type PaymentType = 1 | 2 | '1' | '2'; // 1: 付款, 2: 收款

// 合同类型
export type ContractType = 1 | 2 | 3 | '1' | '2' | '3'; // 1: 正式合同, 2: 临时合同, 3: 补充合同

// 采购来源
export type PurchaseType = '1' | '2' | '3' | '4'; // 1: 单一来源, 2: 竞争性谈判, 3: 公开招标, 4: 邀请招标
// 合同状态映射:
export const CONTRACT_STATUS_MAP: Record<string, { label: string; color: string }> = {
  '0': { label: '草稿', color: '#909399' },
  '1': { label: '履行中', color: '#0088fe' },
  '2': { label: '已保全', color: '#f56c6c' },
  '3': { label: '已到期', color: '#e6a23c' },
  '4': { label: '已完成', color: '#67c23a' },
  '5': { label: '已归档', color: '#8e8e93' }
};

// 合同类型映射
export const CONTRACT_TYPE_MAP: Record<string, { label: string; color: string }> = {
  '1': { label: '正式合同', color: '#0088fe' },
  '2': { label: '临时合同', color: '#e6a23c' },
  '3': { label: '补充合同', color: '#909399' }
};

// 付款类型映射
export const PAYMENT_TYPE_MAP: Record<string, { label: string; color: string }> = {
  '1': { label: '付款', color: '#67c23a' },
  '2': { label: '收款', color: '#0088fe' }
};

// ============================================================
// 接口定义
// ============================================================

// 合同基本信息
export interface ContractBaseInfo {
  id?: string | number;
  contractName?: string;     // 合同名称 (后端字段)
  name?: string;             // 合同名称 (前端兼容)
  no?: string;               // 合同编号
  contractNo?: string;       // 合同编号 (后端字段)
  paymentType?: PaymentType;  // 付款类型
  type?: ContractType;       // 合同类型
  contractType?: string;      // 合同类型 (后端字段)
  contractMoney?: number;    // 合同金额
  amount?: number;           // 合同金额 (后端字段)
  startTime?: string;        // 开始时间  startDate?: string;        // 开始日期(后端字段)
  endTime?: string;          // 结束时间
  endDate?: string;          // 结束日期 (后端字段)
  signTime?: string;         // 签署日期
  signDate?: string;         // 签署日期 (后端字段)
  status?: ContractStatus;
  content?: string;          // 主要内容
  important?: string;        // 重要条款
  remarks?: string;          // 说明备注
  remark?: string;           // 备注 (后端字段)
  partyA?: string;           // 甲方
  partyB?: string;           // 乙方
  partyC?: string;           // 丙方
  partyD?: string;           // 丁方
  signStatus?: string;       // 签署状态  payment?: number;          // 已付金额  gathering?: number;        // 已收金额  currency?: string;         // 币种
  paymentMethod?: string;    // 付款方式
  paymentTerm?: string;      // 付款期限
  depositAmount?: number;    // 保证金金额  attachmentUrl?: string;     // 合同附件URL
}

// 合同成员
export interface ContractMember {
  id?: string | number;
  userId?: string | number;
  userName?: string;
  userImage?: string;
  photo?: string;
  name?: string;
  type?: number; // 0: 参与人, 1: 抄送人
}

// 合同文件
export interface ContractFile {
  id?: string | number;
  fileName?: string;
  filePath?: string;
  url?: string;
}

// 合同详情
export interface ContractDetail extends ContractBaseInfo {
  principal?: string | number;         // 负责人ID
  principalName?: string;              // 负责人姓名  principalImage?: string;            // 负责人头像  contractMember?: ContractMember[];   // 合同成员
  cCpersonnel?: ContractMember[];     // 抄送人员  fileList?: ContractFile[];           // 合同文件列表
  related?: string;                    // 相关数据JSON
  subclassList?: { contractId: string | number }[]; // 子合同列表  tabSet?: string[];                   // 选项卡设置  purchase?: string;                   // 采购来源
  belongProject?: string | number;     // 所属项目  projectId?: string | number;         // 项目ID (后端字段)
  parentId?: string | number;         // 父合同ID
  order?: number;                      // 业务表格ID
  imgUrl?: string;                     // 图片预览
  createBy?: string;                   // 创建人  createByName?: string;               // 创建人姓名  createTime?: string;                // 创建时间
  updateTime?: string;                // 更新时间
  projectName?: string;                // 项目名称 (后端字段)
  customerId?: string | number;        // 客户ID
  customerName?: string;              // 客户名称
  // 后端新增字段
  partyAContact?: string;              // 甲方联系人  partyAPhone?: string;                // 甲方电话
  partyBContact?: string;              // 乙方联系人  partyBPhone?: string;                // 乙方电话
  createDept?: string;                 // 创建部门
}

// 合同创建/编辑DTO
export interface ContractCreateDTO extends ContractBaseInfo {
  id?: string | number;
  principal?: string | number;
  contractMember?: { userId: string | number; type: number }[];
  cCpersonnel?: { userId: string | number; type: number }[];
  fileList?: ContractFile[];
  related?: string;
  subclassList?: { contractId: string | number }[];
  tabSet?: string[];
  reminder?: number;
  beforeDay?: number;
  beforeCautionMember?: string;
  beforeNum?: string;
  out?: number;
  outCautionMember?: string;
  outNum?: string;
  quality?: number;
  qualityCount?: number;
  qualityUnit?: string;
  qualityStartDate?: string;
  qualityNum?: number;
  qualityMember?: string;
  receipt?: string;
  verification?: string;
}

// 合同列表项:
export interface ContractListItem {
  id: string | number;
  contractName?: string;        // 合同名称 (后端字段)
  name?: string;                // 合同名称 (前端兼容)
  contractNo?: string;          // 合同编号 (后端字段)
  no?: string;                  // 合同编号
  principalName?: string;
  principal?: string | number;
  principalImage?: string;
  status?: string;
  paymentType?: PaymentType;
  type?: ContractType;
  contractMoney?: number;
  amount?: number;
  payment?: number;
  gathering?: number;
  startTime?: string;
  startDate?: string;
  endTime?: string;
  endDate?: string;
  signTime?: string;
  signDate?: string;
  signStatus?: string;
  partyA?: string;
  partyB?: string;
  partyC?: string;
  partyD?: string;
  fileList?: ContractFile[];
  createDate?: string;
  createTime?: string;
}

// 合同分页列表响应
export interface ContractListResp {
  list: ContractListItem[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// 合同列表查询参数
export interface ContractListQuery {
  pageNo?: number;
  pageSize?: number;
  name?: string;               // 合同名称 (兼容前端)
  contractName?: string;       // 合同名称 (后端)
  keyword?: string;            // 关键字搜索  type?: ContractType;         // 合同类型
  contractType?: string;        // 合同类型 (后端)
  paymentType?: PaymentType;    // 付款类型
  status?: ContractStatus;     // 合同状态  principalName?: string;      // 负责人  principalOffice?: string;     // 负责人部门  principalPost?: string;       // 负责人岗位  startSignTime?: string;       // 开始签约时间  signDateFrom?: string;        // 签约日期从(后端)
  endSignTime?: string;        // 结束签约时间
  signDateTo?: string;          // 签约日期至(后端)
  year?: string;               // 年份
  month?: string;               // 月份
  createBy?: string | number;   // 创建人ID (后端)
  projectId?: string | number;  // 项目ID (后端)
  customerId?: string | number; // 客户ID (后端)
}

// 首页统计数据
export interface ContractHomeStats {
  myCreate: number;          // 我创建的合同
  caosong: number;           // 抄送给我的合同  canyu: number;             // 我参与的合同
  expiringSoon: number;      // 即将到期的合同  riskContract: number;      // 风险合同
  archived: number;          // 归档合同
  daishou: number;           // 待收  yishou: number;            // 已收  yingfu: number;            // 应负
  yifu: number;              // 已负
  quarter?: number;          // 季度
  // 后端统计字段
  totalCount?: number;       // 合同总数
  totalAmount?: number;      // 合同总金额
  ongoingCount?: number;     // 履行中合同数
  ongoingAmount?: number;     // 履行中合同金额
  completedCount?: number;   // 已完成合同数
  completedAmount?: number;   // 已完成合同金额
}

// 合同数月度统计:
export interface ContractMonthlyCount {
  year: string;
  month: number[];
}

// 健康度指标:
export interface ContractHealthIndicator {
  id: number;
  name: string;
  num: number;
}

// 合同状态统计:
export interface ContractStatusStat {
  id: number;
  name: string;
  num: number;
  percent: number;
}

// 合同状态列表:
export interface ContractStatusListResp {
  performing: number;    // 履行中
  risk: number;         // 有风险
  breached: number;      // 已保全
  expiringSoon: number; // 即将到期
  expired: number;       // 已到期
}

// 付款计划项:
export interface PaymentPlanItem {
  id?: string | number;
  totalBatch?: number;        // 总批次数
  currentBatch?: number;      // 第几批次
  paymentRatio?: number;     // 付款比例
  paymentAmount?: number;     // 付款金额
  amount?: number;            // 付款金额 (后端字段)
  paymentCondition?: string;  // 付款条件
  paymentMethod?: string;     // 付款方式
  acceptanceCriteria?: string; // 验收标准
  settlementMethod?: string;  // 结算方式
  accountPeriod?: string;    // 账期
  taskTime?: string;          // 任务时间
  paymentReminder?: string;   // 付款提醒
  remarks?: string;           // 备注
  status?: string;            // 付款状态  statusName?: string;
}

// 合同计划数据
export interface ContractPlanData {
  remarks?: string;
  paymentPlan?: PaymentPlanItem[];
}

// 合同提醒统计
export interface ContractReminderStats {
  todoContract: number;       // 待办合同
  performingContract: number;  // 履约中合同  expiringContract: number;   // 即将过期
  riskContract: number;       // 风险合同
  paymentReminder: number;    // 支付提醒  expireReminder: number;      // 到期提醒
  matterReminder: number;     // 事项提醒
}

// 合同统计VO (后端响应)
export interface ContractStatisticsVO {
  totalCount?: number;
  totalAmount?: number;
  monthNewCount?: number;
  monthNewAmount?: number;
  yearNewCount?: number;
  yearNewAmount?: number;
  ongoingCount?: number;
  ongoingAmount?: number;
  completedCount?: number;
  completedAmount?: number;
  yearStatistics?: Array<{ month: string; amount: number }>;
  typeStatistics?: Array<{ type: string; count: number; amount: number }>;
  monthPaymentAmount?: number;
  yearPaymentAmount?: number;
}
