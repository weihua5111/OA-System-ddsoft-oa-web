/**
 * CRM开票管理模块 - 类型定义
 * @author chenweihua
 * @date 2026-04-23
 */

// ==================== 枚举类型 ====================

/** 发票类型 */
export type CrmInvoiceType = 'special' | 'normal' | 'electronic';

/** 发票状态 */
export type CrmInvoiceStatus = 'pending' | 'processing' | 'issued' | 'voided' | 'red_flush';

/** 税率 */
export type CrmTaxRate = '0' | '3' | '6' | '9' | '13';

/** 发票来源 */
export type CrmInvoiceSource = 'receive' | 'payment' | 'manual';

// ==================== 接口类型 ====================

/** 发票记录 */
export interface CrmInvoice {
  id: string;
  invoiceNo: string;
  invoiceCode: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  contractId?: string;
  contractNo?: string;
  invoiceType: CrmInvoiceType;
  invoiceStatus: CrmInvoiceStatus;
  invoiceDate: string;
  invoiceAmount: number;
  taxRate: CrmTaxRate;
  taxAmount: number;
  totalAmount: number;
  invoiceSource: CrmInvoiceSource;
  sellerName: string;
  sellerTaxNo: string;
  sellerAddress?: string;
  sellerPhone?: string;
  sellerBank?: string;
  sellerAccount?: string;
  buyerName: string;
  buyerTaxNo: string;
  buyerAddress?: string;
  buyerPhone?: string;
  buyerBank?: string;
  buyerAccount?: string;
  invoiceContent: string;
  invoiceItems?: CrmInvoiceItem[];
  attachFiles?: string[];
  remark?: string;
  voidReason?: string;
  voidTime?: string;
  voidBy?: string;
  redFlushReason?: string;
  createTime: string;
  createBy: string;
  updateTime: string;
  updateBy: string;
}

/** 发票明细项 */
export interface CrmInvoiceItem {
  id: string;
  itemNo: number;
  goodsName: string;
  goodsSpec?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  taxRate: CrmTaxRate;
  taxAmount: number;
  totalAmount: number;
}

/** 发票查询参数 */
export interface CrmInvoiceQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  invoiceStatus?: CrmInvoiceStatus;
  invoiceType?: CrmInvoiceType;
  customerId?: string;
  invoiceDateStart?: string;
  invoiceDateEnd?: string;
  ownerId?: string;
}

/** 发票统计 */
export interface CrmInvoiceStatistics {
  totalCount: number;
  totalAmount: number;
  totalTaxAmount: number;
  pendingCount: number;
  issuedCount: number;
  voidedCount: number;
  todayIssued: number;
  todayCount: number;
}

/** 发票保存参数 */
export interface CrmInvoiceSaveParams {
  id?: string;
  customerId: string;
  contractId?: string;
  invoiceType: CrmInvoiceType;
  invoiceDate: string;
  invoiceAmount: number;
  taxRate: CrmTaxRate;
  invoiceContent: string;
  buyerName: string;
  buyerTaxNo: string;
  buyerAddress?: string;
  buyerPhone?: string;
  buyerBank?: string;
  buyerAccount?: string;
  invoiceItems?: Omit<CrmInvoiceItem, 'id'>[];
  attachFiles?: string[];
  remark?: string;
}

/** 发票作废/红冲参数 */
export interface CrmInvoiceVoidParams {
  id: string;
  voidType: 'void' | 'red_flush';
  reason: string;
}

// ==================== 常量映射 ====================

/** 发票状态颜色 */
export const CrmInvoiceStatusColors: Record<CrmInvoiceStatus, string> = {
  pending: '#f59e0b',
  processing: '#3b82f6',
  issued: '#22c55e',
  voided: '#94a3b8',
  red_flush: '#ef4444'
};

/** 发票状态标签 */
export const CrmInvoiceStatusLabels: Record<CrmInvoiceStatus, string> = {
  pending: '待开票',
  processing: '开票中',
  issued: '已开票',
  voided: '已作废',
  red_flush: '红冲'
};

/** 发票状态选项 */
export const CrmInvoiceStatusOptions = [
  { label: '待开票', value: 'pending' },
  { label: '开票中', value: 'processing' },
  { label: '已开票', value: 'issued' },
  { label: '已作废', value: 'voided' },
  { label: '红冲', value: 'red_flush' }
];

/** 发票类型选项 */
export const CrmInvoiceTypeOptions = [
  { label: '增值税专用发票', value: 'special' },
  { label: '增值税普通发票', value: 'normal' },
  { label: '电子发票', value: 'electronic' }
];

/** 发票类型标签 */
export const CrmInvoiceTypeLabels: Record<CrmInvoiceType, string> = {
  special: '增值税专用发票',
  normal: '增值税普通发票',
  electronic: '电子发票'
};

/** 税率选项 */
export const CrmTaxRateOptions = [
  { label: '0%', value: '0' },
  { label: '3%', value: '3' },
  { label: '6%', value: '6' },
  { label: '9%', value: '9' },
  { label: '13%', value: '13' }
];

/** 税率标签 */
export const CrmTaxRateLabels: Record<CrmTaxRate, string> = {
  '0': '0%',
  '3': '3%',
  '6': '6%',
  '9': '9%',
  '13': '13%'
};
