/**
 * CRM合同管理模块 - 类型定义
 * @author chenweihua
 * @date 2026-04-22
 */

// ==================== 枚举类型 ====================

/** 合同状态 */
export type CrmContractStatus = 'not_effective' | 'effective' | 'expired' | 'terminated' | 'dissolved';

/** 回款周期 */
export type CrmPaymentCycle = 'immediate' | 'days_7' | 'days_30' | 'days_60' | 'days_90' | 'other';

/** 发票类型 */
export type CrmInvoiceType = 'special' | 'normal';

/** 发票状态 */
export type CrmInvoiceStatus = 'pending' | 'issued' | 'void';

/** 回款计划状态 */
export type CrmPaymentPlanStatus = 'pending' | 'partial' | 'completed' | 'overdue';

// ==================== 接口类型 ====================

/** 合同信息 */
export interface CrmContract {
  id: string;
  customerId: string;
  customerName: string;
  contractNo: string;
  contractName: string;
  contractAmount: number;
  signedDate: string;
  expireDate: string;
  contractStatus: CrmContractStatus;
  receivedAmount: number;
  unreceivedAmount: number;
  overdueAmount: number;
  lastPaymentDate: string;
  paymentCycle: CrmPaymentCycle;
  paymentMethods: string[];
  paymentPlans: CrmPaymentPlan[];
  collectionRecords: CrmCollectionRecord[];
  invoiceRecords: CrmInvoiceRecord[];
  contractFile?: string;
  remark?: string;
  createTime: string;
  createBy: string;
  updateTime: string;
  updateBy: string;
}

/** 回款计划 */
export interface CrmPaymentPlan {
  id: string;
  contractId: string;
  planAmount: number;
  planDate: string;
  actualAmount: number;
  actualDate: string;
  status: CrmPaymentPlanStatus;
  remark: string;
}

/** 催收记录 */
export interface CrmCollectionRecord {
  id: string;
  contractId: string;
  collectionTime: string;
  collectionMethod: string;
  collectionResult: string;
  collector: string;
  collectorName: string;
  nextFollowTime: string;
  remark: string;
}

/** 发票记录 */
export interface CrmInvoiceRecord {
  id: string;
  contractId: string;
  invoiceNo: string;
  invoiceAmount: number;
  invoiceDate: string;
  invoiceType: CrmInvoiceType;
  status: CrmInvoiceStatus;
  taxAmount: number;
  invoiceContent: string;
  remark: string;
}

/** 合同列表查询参数 */
export interface CrmContractQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  contractStatus?: CrmContractStatus;
  customerId?: string;
  signedDateStart?: string;
  signedDateEnd?: string;
  expireDateStart?: string;
  expireDateEnd?: string;
  ownerId?: string;
}

/** 合同统计 */
export interface CrmContractStatistics {
  totalCount: number;
  totalAmount: number;
  receivedAmount: number;
  unreceivedAmount: number;
  overdueAmount: number;
  effectiveCount: number;
  expiredCount: number;
  pendingCount: number;
}

/** 合同保存参数 */
export interface CrmContractSaveParams {
  id?: string;
  customerId: string;
  contractName: string;
  contractAmount: number;
  signedDate: string;
  expireDate: string;
  paymentCycle: CrmPaymentCycle;
  paymentMethods: string[];
  paymentPlans: Omit<CrmPaymentPlan, 'id' | 'contractId'>[];
  contractFile?: string;
  remark?: string;
}

// ==================== 常量映射 ====================

/** 合同状态颜色 */
export const CrmContractStatusColors: Record<CrmContractStatus, string> = {
  not_effective: '#94a3b8',
  effective: '#22c55e',
  expired: '#ef4444',
  terminated: '#f59e0b',
  dissolved: '#6b7280'
};

/** 合同状态标签 */
export const CrmContractStatusLabels: Record<CrmContractStatus, string> = {
  not_effective: '未生效',
  effective: '生效中',
  expired: '已过期',
  terminated: '已终止',
  dissolved: '已解除'
};

/** 回款周期标签 */
export const CrmPaymentCycleLabels: Record<CrmPaymentCycle, string> = {
  immediate: '现款现货',
  days_7: '7天',
  days_30: '30天',
  days_60: '60天',
  days_90: '90天',
  other: '其他'
};

/** 回款周期选项 */
export const CrmPaymentCycleOptions = [
  { label: '现款现货', value: 'immediate' },
  { label: '7天', value: 'days_7' },
  { label: '30天', value: 'days_30' },
  { label: '60天', value: 'days_60' },
  { label: '90天', value: 'days_90' },
  { label: '其他', value: 'other' }
];

/** 合同状态选项 */
export const CrmContractStatusOptions = [
  { label: '未生效', value: 'not_effective' },
  { label: '生效中', value: 'effective' },
  { label: '已过期', value: 'expired' },
  { label: '已终止', value: 'terminated' },
  { label: '已解除', value: 'dissolved' }
];

/** 回款计划状态颜色 */
export const CrmPaymentPlanStatusColors: Record<CrmPaymentPlanStatus, string> = {
  pending: '#f59e0b',
  partial: '#3b82f6',
  completed: '#22c55e',
  overdue: '#ef4444'
};

/** 回款计划状态标签 */
export const CrmPaymentPlanStatusLabels: Record<CrmPaymentPlanStatus, string> = {
  pending: '待回款',
  partial: '部分回款',
  completed: '已完成',
  overdue: '已逾期'
};

/** 发票类型选项 */
export const CrmInvoiceTypeOptions = [
  { label: '增值税专用发票', value: 'special' },
  { label: '增值税普通发票', value: 'normal' }
];

/** 催收方式选项 */
export const CrmCollectionMethodOptions = [
  { label: '电话催收', value: 'phone' },
  { label: '邮件催收', value: 'email' },
  { label: '上门拜访', value: 'visit' },
  { label: '法律函件', value: 'legal' },
  { label: '其他', value: 'other' }
];
