/**
 * CRM付款管理模块 - 类型定义
 * @author chenweihua
 * @date 2026-04-23
 */

// ==================== 枚举类型 ====================

/** 付款状态 */
export type CrmPaymentStatus = 'pending_approval' | 'pending' | 'paid' | 'cancelled' | 'rejected';

/** 付款方式 */
export type CrmPaymentMethod = 'bank_transfer' | 'cash' | 'check' | 'commercial_acceptance' | 'electronic';

/** 审批状态 */
export type CrmApprovalStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled';

// ==================== 接口类型 ====================

/** 付款记录 */
export interface CrmPayment {
  id: string;
  paymentNo: string;
  supplierId: string;
  supplierName: string;
  contractId: string;
  contractNo: string;
  paymentDate: string;
  paymentAmount: number;
  paymentMethod: CrmPaymentMethod;
  paymentStatus: CrmPaymentStatus;
  approvalStatus: CrmApprovalStatus;
  approvedBy?: string;
  approvedTime?: string;
  bankName?: string;
  bankAccount?: string;
  attachFiles?: string[];
  remark?: string;
  createTime: string;
  createBy: string;
  updateTime: string;
  updateBy: string;
}

/** 付款查询参数 */
export interface CrmPaymentQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  paymentStatus?: CrmPaymentStatus;
  supplierId?: string;
  contractId?: string;
  paymentDateStart?: string;
  paymentDateEnd?: string;
  ownerId?: string;
}

/** 付款统计 */
export interface CrmPaymentStatistics {
  totalCount: number;
  totalAmount: number;
  pendingApprovalAmount: number;
  pendingPaymentAmount: number;
  paidAmount: number;
  todayPayment: number;
  todayCount: number;
}

/** 付款保存参数 */
export interface CrmPaymentSaveParams {
  id?: string;
  supplierId: string;
  contractId?: string;
  paymentDate: string;
  paymentAmount: number;
  paymentMethod: CrmPaymentMethod;
  bankName?: string;
  bankAccount?: string;
  attachFiles?: string[];
  remark?: string;
}

/** 付款审批参数 */
export interface CrmPaymentApproveParams {
  id: string;
  approvalStatus: CrmApprovalStatus;
  remark?: string;
}

// ==================== 常量映射 ====================

/** 付款状态颜色 */
export const CrmPaymentStatusColors: Record<CrmPaymentStatus, string> = {
  pending_approval: '#f59e0b',
  pending: '#3b82f6',
  paid: '#22c55e',
  cancelled: '#94a3b8',
  rejected: '#ef4444'
};

/** 付款状态标签 */
export const CrmPaymentStatusLabels: Record<CrmPaymentStatus, string> = {
  pending_approval: '待审批',
  pending: '待付款',
  paid: '已付款',
  cancelled: '已取消',
  rejected: '已驳回'
};

/** 付款状态选项 */
export const CrmPaymentStatusOptions = [
  { label: '待审批', value: 'pending_approval' },
  { label: '待付款', value: 'pending' },
  { label: '已付款', value: 'paid' },
  { label: '已取消', value: 'cancelled' },
  { label: '已驳回', value: 'rejected' }
];

/** 付款方式选项 */
export const CrmPaymentMethodOptions = [
  { label: '银行转账', value: 'bank_transfer' },
  { label: '现金', value: 'cash' },
  { label: '支票', value: 'check' },
  { label: '银行承兑汇票', value: 'commercial_acceptance' },
  { label: '电子转账', value: 'electronic' }
];

/** 付款方式标签 */
export const CrmPaymentMethodLabels: Record<CrmPaymentMethod, string> = {
  bank_transfer: '银行转账',
  cash: '现金',
  check: '支票',
  commercial_acceptance: '银行承兑汇票',
  electronic: '电子转账'
};

/** 审批状态颜色 */
export const CrmApprovalStatusColors: Record<CrmApprovalStatus, string> = {
  draft: '#94a3b8',
  pending: '#f59e0b',
  approved: '#22c55e',
  rejected: '#ef4444',
  cancelled: '#6b7280'
};

/** 审批状态标签 */
export const CrmApprovalStatusLabels: Record<CrmApprovalStatus, string> = {
  draft: '草稿',
  pending: '审批中',
  approved: '已批准',
  rejected: '已驳回',
  cancelled: '已撤回'
};

/** 审批状态选项 */
export const CrmApprovalStatusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '审批中', value: 'pending' },
  { label: '已批准', value: 'approved' },
  { label: '已驳回', value: 'rejected' },
  { label: '已撤回', value: 'cancelled' }
];
