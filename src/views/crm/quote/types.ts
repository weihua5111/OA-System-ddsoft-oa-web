/**
 * CRM报价管理模块 - 类型定义
 * @author chenweihua
 * @date 2026-04-23
 */

// ==================== 枚举类型 ====================

/** 报价状态 */
export type CrmQuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'converted';

/** 报价方式 */
export type CrmQuoteMethod = 'oral' | 'written' | 'email' | 'document';

/** 报价类型 */
export type CrmQuoteType = 'product' | 'solution' | 'service' | 'project' | 'mixed';

/** 有效期类型 */
export type CrmQuoteValidPeriod = 'days_7' | 'days_15' | 'days_30' | 'days_60' | 'days_90' | 'custom';

// ==================== 接口类型 ====================

/** 报价记录 */
export interface CrmQuote {
  id: string;
  quoteNo: string;
  quoteTitle: string;
  customerId: string;
  customerName: string;
  contactId?: string;
  contactName?: string;
  contactPhone?: string;
  quoteType: CrmQuoteType;
  quoteStatus: CrmQuoteStatus;
  quoteMethod: CrmQuoteMethod;
  quoteDate: string;
  validUntil?: string;
  validPeriod: CrmQuoteValidPeriod;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  quoteContent?: string;
  quoteItems: CrmQuoteItem[];
  attachFiles?: string[];
  remark?: string;
  opportunityId?: string;
  opportunityName?: string;
  contractId?: string;
  contractNo?: string;
  sentDate?: string;
  responseDate?: string;
  responseResult?: string;
  createTime: string;
  createBy: string;
  updateTime: string;
  updateBy: string;
}

/** 报价明细项 */
export interface CrmQuoteItem {
  id: string;
  itemNo: number;
  productId?: string;
  productName: string;
  productSpec?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  discountRate: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  remark?: string;
}

/** 报价查询参数 */
export interface CrmQuoteQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  quoteStatus?: CrmQuoteStatus;
  quoteType?: CrmQuoteType;
  customerId?: string;
  quoteDateStart?: string;
  quoteDateEnd?: string;
  ownerId?: string;
}

/** 报价统计 */
export interface CrmQuoteStatistics {
  totalCount: number;
  totalAmount: number;
  draftCount: number;
  sentCount: number;
  acceptedCount: number;
  rejectedCount: number;
  conversionRate: number;
  thisMonthCount: number;
  thisMonthAmount: number;
}

/** 报价保存参数 */
export interface CrmQuoteSaveParams {
  id?: string;
  quoteTitle: string;
  customerId: string;
  contactId?: string;
  quoteType: CrmQuoteType;
  quoteDate: string;
  validPeriod: CrmQuoteValidPeriod;
  quoteContent?: string;
  quoteItems: Omit<CrmQuoteItem, 'id'>[];
  discountRate?: number;
  taxRate?: number;
  attachFiles?: string[];
  remark?: string;
}

/** 报价响应参数 */
export interface CrmQuoteResponseParams {
  id: string;
  result: 'accepted' | 'rejected';
  responseDate?: string;
  responseResult?: string;
}

// ==================== 常量映射 ====================

/** 报价状态颜色 */
export const CrmQuoteStatusColors: Record<CrmQuoteStatus, string> = {
  draft: '#94a3b8',
  sent: '#3b82f6',
  accepted: '#22c55e',
  rejected: '#ef4444',
  expired: '#f59e0b',
  converted: '#8b5cf6'
};

/** 报价状态标签 */
export const CrmQuoteStatusLabels: Record<CrmQuoteStatus, string> = {
  draft: '草稿',
  sent: '已发送',
  accepted: '已接受',
  rejected: '已拒绝',
  expired: '已过期',
  converted: '已转合同'
};

/** 报价状态选项 */
export const CrmQuoteStatusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发送', value: 'sent' },
  { label: '已接受', value: 'accepted' },
  { label: '已拒绝', value: 'rejected' },
  { label: '已过期', value: 'expired' },
  { label: '已转合同', value: 'converted' }
];

/** 报价方式选项 */
export const CrmQuoteMethodOptions = [
  { label: '口头报价', value: 'oral' },
  { label: '书面报价', value: 'written' },
  { label: '邮件报价', value: 'email' },
  { label: '正式文档', value: 'document' }
];

/** 报价方式标签 */
export const CrmQuoteMethodLabels: Record<CrmQuoteMethod, string> = {
  oral: '口头',
  written: '书面',
  email: '邮件',
  document: '正式文档'
};

/** 报价类型选项 */
export const CrmQuoteTypeOptions = [
  { label: '产品报价', value: 'product' },
  { label: '方案报价', value: 'solution' },
  { label: '服务报价', value: 'service' },
  { label: '项目报价', value: 'project' },
  { label: '综合报价', value: 'mixed' }
];

/** 报价类型标签 */
export const CrmQuoteTypeLabels: Record<CrmQuoteType, string> = {
  product: '产品报价',
  solution: '方案报价',
  service: '服务报价',
  project: '项目报价',
  mixed: '综合报价'
};

/** 有效期选项 */
export const CrmQuoteValidPeriodOptions = [
  { label: '7天', value: 'days_7' },
  { label: '15天', value: 'days_15' },
  { label: '30天', value: 'days_30' },
  { label: '60天', value: 'days_60' },
  { label: '90天', value: 'days_90' },
  { label: '自定义', value: 'custom' }
];

/** 有效期标签 */
export const CrmQuoteValidPeriodLabels: Record<CrmQuoteValidPeriod, string> = {
  days_7: '7天',
  days_15: '15天',
  days_30: '30天',
  days_60: '60天',
  days_90: '90天',
  custom: '自定义'
};
