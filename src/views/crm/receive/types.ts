/**
 * CRM收款管理模块 - 类型定义
 * @author chenweihua
 * @date 2026-04-23
 */

// ==================== 枚举类型 ====================

/** 收款状态 */
export type CrmReceiveStatus = 'pending' | 'partial' | 'received' | 'confirmed';

/** 收款方式 */
export type CrmReceiveMethod = 'bank_transfer' | 'cash' | 'check' | 'commercial_acceptance' | 'electronic';

/** 确认状态 */
export type CrmConfirmStatus = 'unconfirmed' | 'confirmed' | 'rejected';

// ==================== 接口类型 ====================

/** 收款记录 */
export interface CrmReceive {
  id: string;
  receiveNo: string;
  customerId: string;
  customerName: string;
  contractId: string;
  contractNo: string;
  contactId?: string;
  contactName?: string;
  receiveDate: string;
  receiveAmount: number;
  receiveMethod: CrmReceiveMethod;
  receiveStatus: CrmReceiveStatus;
  confirmStatus: CrmConfirmStatus;
  confirmedBy?: string;
  confirmedTime?: string;
  bankName?: string;
  bankAccount?: string;
  attachFiles?: string[];
  remark?: string;
  createTime: string;
  createBy: string;
  updateTime: string;
  updateBy: string;
}

/** 收款查询参数 */
export interface CrmReceiveQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  receiveStatus?: CrmReceiveStatus;
  customerId?: string;
  contractId?: string;
  receiveDateStart?: string;
  receiveDateEnd?: string;
  ownerId?: string;
}

/** 收款统计 */
export interface CrmReceiveStatistics {
  totalCount: number;
  totalAmount: number;
  pendingAmount: number;
  receivedAmount: number;
  confirmedAmount: number;
  todayReceived: number;
  todayCount: number;
}

/** 收款保存参数 */
export interface CrmReceiveSaveParams {
  id?: string;
  customerId: string;
  contractId?: string;
  contactId?: string;
  receiveDate: string;
  receiveAmount: number;
  receiveMethod: CrmReceiveMethod;
  bankName?: string;
  bankAccount?: string;
  attachFiles?: string[];
  remark?: string;
}

/** 收款确认参数 */
export interface CrmReceiveConfirmParams {
  id: string;
  confirmStatus: CrmConfirmStatus;
  remark?: string;
}

// ==================== 常量映射 ====================

/** 收款状态颜色 */
export const CrmReceiveStatusColors: Record<CrmReceiveStatus, string> = {
  pending: '#f59e0b',
  partial: '#3b82f6',
  received: '#22c55e',
  confirmed: '#8b5cf6'
};

/** 收款状态标签 */
export const CrmReceiveStatusLabels: Record<CrmReceiveStatus, string> = {
  pending: '待确认',
  partial: '部分到账',
  received: '已到账',
  confirmed: '已确认'
};

/** 收款状态选项 */
export const CrmReceiveStatusOptions = [
  { label: '待确认', value: 'pending' },
  { label: '部分到账', value: 'partial' },
  { label: '已到账', value: 'received' },
  { label: '已确认', value: 'confirmed' }
];

/** 收款方式选项 */
export const CrmReceiveMethodOptions = [
  { label: '银行转账', value: 'bank_transfer' },
  { label: '现金', value: 'cash' },
  { label: '支票', value: 'check' },
  { label: '银行承兑汇票', value: 'commercial_acceptance' },
  { label: '电子转账', value: 'electronic' }
];

/** 收款方式标签 */
export const CrmReceiveMethodLabels: Record<CrmReceiveMethod, string> = {
  bank_transfer: '银行转账',
  cash: '现金',
  check: '支票',
  commercial_acceptance: '银行承兑汇票',
  electronic: '电子转账'
};

/** 确认状态颜色 */
export const CrmConfirmStatusColors: Record<CrmConfirmStatus, string> = {
  unconfirmed: '#94a3b8',
  confirmed: '#22c55e',
  rejected: '#ef4444'
};

/** 确认状态标签 */
export const CrmConfirmStatusLabels: Record<CrmConfirmStatus, string> = {
  unconfirmed: '未确认',
  confirmed: '已确认',
  rejected: '已驳回'
};

/** 确认状态选项 */
export const CrmConfirmStatusOptions = [
  { label: '未确认', value: 'unconfirmed' },
  { label: '已确认', value: 'confirmed' },
  { label: '已驳回', value: 'rejected' }
];
