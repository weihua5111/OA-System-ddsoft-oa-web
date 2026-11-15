// 20261114-chenweihua：发票对账与付款数据层（发票 ↔ PO ↔ 收货三单匹配 → 差异处理 → 付款计划 → 付款审批）。
// 依赖：vue、demo/store(pushToast/db)、demo/data(伙伴主档)。被依赖：reconciliation 演示页与 Pv* 子组件。
// 约束：金额单位万元、比率 0–1、日期 YYYY-MM-DD；三单差异、付款净额、指标口径只在本模块计算，
//       页面与子组件只读派生结果；写操作一律走本模块动作函数，页面不得直改 sdb。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型
// ============================================================

/** 发票状态：待匹配 → 已匹配 / 差异待处理 → 已挂账 → 已付款（异常出口：已退票） */
export type InvoiceStatus = 'pending' | 'matched' | 'diff' | 'posted' | 'returned' | 'paid';
/** 付款申请状态：审批中 → 已批准 → 已付款 */
export type PaymentStatus = 'approving' | 'approved' | 'paid';
/** 付款方式 */
export type PaymentMethod = 'cash' | 'note';
/** 抵扣项类型 */
export type DeductionType = 'rebate' | 'warranty' | 'tax';
/** 差异处理动作 */
export type DiffAction = 'supplement' | 'return' | 'post';
/** 发票处理留痕动作（三单匹配也留痕，用于对账及时率） */
export type HandleAction = DiffAction | 'match';

export interface Po {
  id: string;
  poNo: string;
  partnerId: string;
  itemName: string;
  /** 采购数量 */
  qty: number;
  /** 采购单价（万元/件） */
  unitPrice: number;
  /** 税率（0-1） */
  taxRate: number;
  poDate: string;
}

export interface Receipt {
  id: string;
  receiptNo: string;
  poNo: string;
  partnerId: string;
  /** 实收数量 */
  qty: number;
  /** 验收单价（万元/件） */
  unitPrice: number;
  receiptDate: string;
  warehouse: string;
}

export interface Deduction {
  type: DeductionType;
  /** 抵扣金额（万元） */
  amount: number;
  note: string;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  partnerId: string;
  poNo: string;
  receiptNo: string;
  /** 开票数量 */
  qty: number;
  /** 开票单价（万元/件） */
  unitPrice: number;
  /** 税率（0-1） */
  taxRate: number;
  invoiceDate: string;
  /** 账期天数 */
  termDays: number;
  status: InvoiceStatus;
  deductions: Deduction[];
  /** 补票场景：挂账但付款挂起 */
  paymentSuspended: boolean;
  handleAction?: HandleAction;
  handledBy?: string;
  handledAt?: string;
  remark: string;
}

export interface ApprovalStep {
  stage: '申请' | '财务复核' | '付款确认';
  operator: string;
  at: string;
  opinion: string;
}

export interface PaymentRequest {
  id: string;
  invoiceId: string;
  partnerId: string;
  /** 付款金额（万元，已扣抵扣项的净额） */
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  appliedBy: string;
  appliedAt: string;
  trail: ApprovalStep[];
}

/** 付款计划在页面上呈现的状态（发票侧视角，不等于付款申请状态） */
export type PlanStatus = 'unpaid' | 'approving' | 'approved' | 'paid' | 'suspended' | 'none';

// ============================================================
// 字典
// ============================================================

export const invoiceStatusLabel: Record<InvoiceStatus, string> = {
  pending: '待匹配',
  matched: '已匹配',
  diff: '差异待处理',
  posted: '已挂账',
  returned: '已退票',
  paid: '已付款'
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  approving: '审批中',
  approved: '已批准',
  paid: '已付款'
};

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  cash: '现金',
  note: '银行承兑汇票'
};

export const deductionTypeLabel: Record<DeductionType, string> = {
  rebate: '返利抵扣',
  warranty: '质保金',
  tax: '代扣税费'
};

export const diffActionLabel: Record<DiffAction, string> = {
  supplement: '补票（挂账并挂起付款）',
  return: '退票（退回供应商）',
  post: '差异挂账（允许付款）'
};

export const planStatusLabel: Record<PlanStatus, string> = {
  unpaid: '待付款',
  approving: '审批中',
  approved: '已批准',
  paid: '已付款',
  suspended: '付款挂起',
  none: '无付款计划'
};

// ============================================================
// 口径常量（阈值只允许出现在数据层）
// ============================================================

/** 法定税率档位，开票税率必须落在其中 */
export const TAX_RATE_OPTIONS = [0.01, 0.03, 0.06, 0.09, 0.13];
/** 税率区间校验上下界 */
export const TAX_RATE_RANGE = { min: 0, max: 0.13 };
/** 开票后完成三单匹配的时限（天），超过即视为对账不及时 */
export const MATCH_SLA_DAYS = 5;
/** 开票后仍未处理（待匹配/差异待处理）的逾期阈值（天） */
export const OVERDUE_INVOICE_DAYS = 30;
/** 差异率预警线：差异发票占比超过该值即视为对账质量不达标 */
export const DIFF_RATE_ALERT = 0.15;
/** 对账及时率目标线：低于该值即视为对账时效不达标 */
export const TIMELY_RATE_TARGET = 0.9;

// ============================================================
// 工具
// ============================================================

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

function dateAdd(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return formatDate(dt);
}

function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round(
    (new Date(y2, (m2 || 1) - 1, d2 || 1).getTime() - new Date(y1, (m1 || 1) - 1, d1 || 1).getTime()) / 86400000
  );
}

function today(): string {
  return dateOffset(0);
}

/** 金额统一保留两位，比对用差值保留四位避免浮点噪声 */
function round2(v: number): number {
  return Number(v.toFixed(2));
}

function round4(v: number): number {
  return Number(v.toFixed(4));
}

// ============================================================
// 种子数据
// ============================================================

export const poSeed: Po[] = [
  {
    id: 'po001',
    poNo: 'PO202610001',
    partnerId: 'p001',
    itemName: '精密轴承组件',
    qty: 12000,
    unitPrice: 0.0455,
    taxRate: 0.13,
    poDate: dateOffset(-45)
  },
  {
    id: 'po002',
    poNo: 'PO202610002',
    partnerId: 'p003',
    itemName: '复合材料板',
    qty: 8000,
    unitPrice: 0.0268,
    taxRate: 0.13,
    poDate: dateOffset(-40)
  },
  {
    id: 'po003',
    poNo: 'PO202610003',
    partnerId: 'p004',
    itemName: '化工原料',
    qty: 5000,
    unitPrice: 0.162,
    taxRate: 0.13,
    poDate: dateOffset(-38)
  },
  {
    id: 'po004',
    poNo: 'PO202610004',
    partnerId: 'p007',
    itemName: '储能电芯',
    qty: 2000,
    unitPrice: 0.138,
    taxRate: 0.13,
    poDate: dateOffset(-35)
  },
  {
    id: 'po005',
    poNo: 'PO202610005',
    partnerId: 'p010',
    itemName: '产线工装设备',
    qty: 12,
    unitPrice: 38.5,
    taxRate: 0.13,
    poDate: dateOffset(-60)
  },
  {
    id: 'po006',
    poNo: 'PO202610006',
    partnerId: 'p011',
    itemName: '生物制剂原料',
    qty: 4200,
    unitPrice: 0.436,
    taxRate: 0.06,
    poDate: dateOffset(-30)
  },
  {
    id: 'po007',
    poNo: 'PO202610007',
    partnerId: 'p012',
    itemName: '电池模组',
    qty: 6000,
    unitPrice: 0.093,
    taxRate: 0.13,
    poDate: dateOffset(-28)
  },
  {
    id: 'po008',
    poNo: 'PO202610008',
    partnerId: 'p014',
    itemName: '包装耗材',
    qty: 20000,
    unitPrice: 0.0125,
    taxRate: 0.13,
    poDate: dateOffset(-26)
  },
  {
    id: 'po009',
    poNo: 'PO202610009',
    partnerId: 'p016',
    itemName: '仓储物流服务',
    qty: 1,
    unitPrice: 92,
    taxRate: 0.09,
    poDate: dateOffset(-70)
  },
  {
    id: 'po010',
    poNo: 'PO202610010',
    partnerId: 'p019',
    itemName: '包装材料',
    qty: 15000,
    unitPrice: 0.0158,
    taxRate: 0.13,
    poDate: dateOffset(-22)
  },
  {
    id: 'po011',
    poNo: 'PO202610011',
    partnerId: 'p020',
    itemName: '出口报关服务',
    qty: 1,
    unitPrice: 68,
    taxRate: 0.06,
    poDate: dateOffset(-20)
  },
  {
    id: 'po012',
    poNo: 'PO202610012',
    partnerId: 'p002',
    itemName: '电子元器件',
    qty: 9000,
    unitPrice: 0.052,
    taxRate: 0.13,
    poDate: dateOffset(-18)
  },
  {
    id: 'po013',
    poNo: 'PO202610013',
    partnerId: 'p005',
    itemName: '软件实施服务',
    qty: 1,
    unitPrice: 45,
    taxRate: 0.06,
    poDate: dateOffset(-15)
  }
];

export const receiptSeed: Receipt[] = [
  {
    id: 'gr001',
    receiptNo: 'GR20261001',
    poNo: 'PO202610001',
    partnerId: 'p001',
    qty: 12000,
    unitPrice: 0.0455,
    receiptDate: dateOffset(-42),
    warehouse: '华东中心仓'
  },
  {
    id: 'gr002',
    receiptNo: 'GR20261002',
    poNo: 'PO202610002',
    partnerId: 'p003',
    qty: 8000,
    unitPrice: 0.0268,
    receiptDate: dateOffset(-37),
    warehouse: '华东中心仓'
  },
  {
    id: 'gr003',
    receiptNo: 'GR20261003',
    poNo: 'PO202610003',
    partnerId: 'p004',
    qty: 5000,
    unitPrice: 0.162,
    receiptDate: dateOffset(-35),
    warehouse: '华南中心仓'
  },
  {
    id: 'gr004',
    receiptNo: 'GR20261004',
    poNo: 'PO202610004',
    partnerId: 'p007',
    qty: 2000,
    unitPrice: 0.138,
    receiptDate: dateOffset(-33),
    warehouse: '华南中心仓'
  },
  {
    id: 'gr005',
    receiptNo: 'GR20261005',
    poNo: 'PO202610005',
    partnerId: 'p010',
    qty: 12,
    unitPrice: 38.5,
    receiptDate: dateOffset(-55),
    warehouse: '设备验收区'
  },
  {
    id: 'gr006',
    receiptNo: 'GR20261006',
    poNo: 'PO202610006',
    partnerId: 'p011',
    qty: 4200,
    unitPrice: 0.436,
    receiptDate: dateOffset(-28),
    warehouse: '华中中心仓'
  },
  {
    id: 'gr007',
    receiptNo: 'GR20261007',
    poNo: 'PO202610007',
    partnerId: 'p012',
    qty: 6000,
    unitPrice: 0.093,
    receiptDate: dateOffset(-25),
    warehouse: '华中中心仓'
  },
  {
    id: 'gr008',
    receiptNo: 'GR20261008',
    poNo: 'PO202610008',
    partnerId: 'p014',
    qty: 20000,
    unitPrice: 0.0125,
    receiptDate: dateOffset(-24),
    warehouse: '西南中心仓'
  },
  {
    id: 'gr009',
    receiptNo: 'GR20261009',
    poNo: 'PO202610009',
    partnerId: 'p016',
    qty: 1,
    unitPrice: 92,
    receiptDate: dateOffset(-66),
    warehouse: '物流交付'
  },
  {
    id: 'gr010',
    receiptNo: 'GR20261010',
    poNo: 'PO202610010',
    partnerId: 'p019',
    qty: 15000,
    unitPrice: 0.0158,
    receiptDate: dateOffset(-20),
    warehouse: '西南中心仓'
  },
  {
    id: 'gr011',
    receiptNo: 'GR20261011',
    poNo: 'PO202610011',
    partnerId: 'p020',
    qty: 1,
    unitPrice: 68,
    receiptDate: dateOffset(-18),
    warehouse: '出口交付'
  },
  {
    id: 'gr012',
    receiptNo: 'GR20261012',
    poNo: 'PO202610012',
    partnerId: 'p002',
    qty: 9000,
    unitPrice: 0.052,
    receiptDate: dateOffset(-16),
    warehouse: '华东中心仓'
  },
  {
    id: 'gr013',
    receiptNo: 'GR20261013',
    poNo: 'PO202610013',
    partnerId: 'p005',
    qty: 1,
    unitPrice: 45,
    receiptDate: dateOffset(-13),
    warehouse: '服务交付'
  },
  {
    id: 'gr014',
    receiptNo: 'GR20261014',
    poNo: 'PO202610012',
    partnerId: 'p002',
    qty: 3000,
    unitPrice: 0.052,
    receiptDate: dateOffset(-10),
    warehouse: '华东中心仓'
  }
];

export const invoiceSeed: Invoice[] = [
  {
    id: 'iv001',
    invoiceNo: 'INV202611001',
    partnerId: 'p001',
    poNo: 'PO202610001',
    receiptNo: 'GR20261001',
    qty: 12000,
    unitPrice: 0.0455,
    taxRate: 0.13,
    invoiceDate: dateOffset(-40),
    termDays: 60,
    status: 'paid',
    deductions: [],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·周敏',
    handledAt: dateOffset(-39),
    remark: '三单一致，已全额付款'
  },
  {
    id: 'iv002',
    invoiceNo: 'INV202611002',
    partnerId: 'p003',
    poNo: 'PO202610002',
    receiptNo: 'GR20261002',
    qty: 8000,
    unitPrice: 0.0268,
    taxRate: 0.13,
    invoiceDate: dateOffset(-37),
    termDays: 60,
    status: 'posted',
    deductions: [{ type: 'warranty', amount: 10.72, note: '质保金 5%' }],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·林川',
    handledAt: dateOffset(-36),
    remark: '已挂账，付款审批中'
  },
  {
    id: 'iv003',
    invoiceNo: 'INV202611003',
    partnerId: 'p004',
    poNo: 'PO202610003',
    receiptNo: 'GR20261003',
    qty: 5000,
    unitPrice: 0.162,
    taxRate: 0.13,
    invoiceDate: dateOffset(-35),
    termDays: 45,
    status: 'matched',
    deductions: [{ type: 'tax', amount: 12.3, note: '代扣个税' }],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·周敏',
    handledAt: dateOffset(-34),
    remark: '三单一致，待挂账付款'
  },
  {
    id: 'iv004',
    invoiceNo: 'INV202611004',
    partnerId: 'p007',
    poNo: 'PO202610004',
    receiptNo: 'GR20261004',
    qty: 2000,
    unitPrice: 0.138,
    taxRate: 0.13,
    invoiceDate: dateOffset(-8),
    termDays: 60,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: '新到发票，等待三单匹配'
  },
  {
    id: 'iv005',
    invoiceNo: 'INV202611005',
    partnerId: 'p010',
    poNo: 'PO202610005',
    receiptNo: 'GR20261005',
    qty: 12,
    unitPrice: 38.5,
    taxRate: 0.13,
    invoiceDate: dateOffset(-55),
    termDays: 30,
    status: 'posted',
    deductions: [{ type: 'warranty', amount: 46.2, note: '质保金 10%' }],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·林川',
    handledAt: dateOffset(-54),
    remark: '设备验收合格，付款已批准待出纳'
  },
  {
    id: 'iv006',
    invoiceNo: 'INV202611006',
    partnerId: 'p011',
    poNo: 'PO202610006',
    receiptNo: 'GR20261006',
    qty: 4200,
    unitPrice: 0.436,
    taxRate: 0.06,
    invoiceDate: dateOffset(-28),
    termDays: 60,
    status: 'matched',
    deductions: [],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·周敏',
    handledAt: dateOffset(-27),
    remark: '生物制品适用 6% 税率，三单一致'
  },
  {
    id: 'iv007',
    invoiceNo: 'INV202611007',
    partnerId: 'p012',
    poNo: 'PO202610007',
    receiptNo: 'GR20261007',
    qty: 6000,
    unitPrice: 0.0988,
    taxRate: 0.13,
    invoiceDate: dateOffset(-25),
    termDays: 60,
    status: 'diff',
    deductions: [],
    paymentSuspended: false,
    remark: '发票单价高于 PO 单价'
  },
  {
    id: 'iv008',
    invoiceNo: 'INV202611008',
    partnerId: 'p014',
    poNo: 'PO202610008',
    receiptNo: 'GR20261008',
    qty: 20000,
    unitPrice: 0.0125,
    taxRate: 0.09,
    invoiceDate: dateOffset(-24),
    termDays: 30,
    status: 'diff',
    deductions: [],
    paymentSuspended: false,
    remark: '税率档位与 PO 不一致'
  },
  {
    id: 'iv009',
    invoiceNo: 'INV202611009',
    partnerId: 'p016',
    poNo: 'PO202610009',
    receiptNo: 'GR20261009',
    qty: 1,
    unitPrice: 92,
    taxRate: 0.09,
    invoiceDate: dateOffset(-66),
    termDays: 45,
    status: 'paid',
    deductions: [],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·林川',
    handledAt: dateOffset(-65),
    remark: '物流服务跨月账期，已结清'
  },
  {
    id: 'iv010',
    invoiceNo: 'INV202611010',
    partnerId: 'p019',
    poNo: 'PO202610010',
    receiptNo: 'GR20261010',
    qty: 15000,
    unitPrice: 0.0158,
    taxRate: 0.13,
    invoiceDate: dateOffset(-20),
    termDays: 60,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: '待匹配'
  },
  {
    id: 'iv011',
    invoiceNo: 'INV202611011',
    partnerId: 'p020',
    poNo: 'PO202610011',
    receiptNo: 'GR20261011',
    qty: 1,
    unitPrice: 68,
    taxRate: 0.06,
    invoiceDate: dateOffset(-18),
    termDays: 30,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: '出口服务发票，待匹配'
  },
  {
    id: 'iv012',
    invoiceNo: 'INV202611012',
    partnerId: 'p002',
    poNo: 'PO202610012',
    receiptNo: 'GR20261012',
    qty: 9000,
    unitPrice: 0.052,
    taxRate: 0.13,
    invoiceDate: dateOffset(-16),
    termDays: 60,
    status: 'paid',
    deductions: [],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·周敏',
    handledAt: dateOffset(-13),
    remark: '本期已付款'
  },
  {
    id: 'iv013',
    invoiceNo: 'INV202611013',
    partnerId: 'p005',
    poNo: 'PO202610013',
    receiptNo: 'GR20261013',
    qty: 1,
    unitPrice: 45,
    taxRate: 0.06,
    invoiceDate: dateOffset(-15),
    termDays: 30,
    status: 'pending',
    deductions: [{ type: 'rebate', amount: 2.35, note: '返利抵扣' }],
    paymentSuspended: false,
    remark: '待匹配，含返利抵扣'
  },
  {
    id: 'iv014',
    invoiceNo: 'INV202611014',
    partnerId: 'p012',
    poNo: 'PO202610007',
    receiptNo: 'GR20261007',
    qty: 6600,
    unitPrice: 0.093,
    taxRate: 0.13,
    invoiceDate: dateOffset(-22),
    termDays: 60,
    status: 'diff',
    deductions: [],
    paymentSuspended: false,
    remark: '开票数量超收货数量'
  },
  {
    id: 'iv015',
    invoiceNo: 'INV202611001',
    partnerId: 'p001',
    poNo: 'PO202610001',
    receiptNo: 'GR20261001',
    qty: 12000,
    unitPrice: 0.0455,
    taxRate: 0.13,
    invoiceDate: dateOffset(-12),
    termDays: 60,
    status: 'diff',
    deductions: [],
    paymentSuspended: false,
    remark: '发票号与 INV202611001 重复，疑似重复报销'
  },
  {
    id: 'iv016',
    invoiceNo: 'INV202611016',
    partnerId: 'p003',
    poNo: 'PO202610002',
    receiptNo: 'GR20261002',
    qty: 0,
    unitPrice: 0,
    taxRate: 0.13,
    invoiceDate: dateOffset(-10),
    termDays: 30,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: '零金额发票，需退回重开'
  },
  {
    id: 'iv017',
    invoiceNo: 'INV202611017',
    partnerId: 'p007',
    poNo: 'PO202610004',
    receiptNo: 'GR20261004',
    qty: 2000,
    unitPrice: 0.138,
    taxRate: 0.13,
    invoiceDate: dateOffset(-75),
    termDays: 60,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: '开票已超期未处理'
  },
  {
    id: 'iv018',
    invoiceNo: 'INV202611018',
    partnerId: 'p014',
    poNo: 'PO202610008',
    receiptNo: 'GR20261008',
    qty: 20000,
    unitPrice: 0.0125,
    taxRate: 0.13,
    invoiceDate: dateOffset(-30),
    termDays: 60,
    status: 'returned',
    deductions: [],
    paymentSuspended: false,
    handleAction: 'return',
    handledBy: '采购员·林川',
    handledAt: dateOffset(-25),
    remark: '税率开错已退票重开'
  },
  {
    id: 'iv019',
    invoiceNo: 'INV202611019',
    partnerId: 'p011',
    poNo: 'PO202610006',
    receiptNo: 'GR20261006',
    qty: 4380,
    unitPrice: 0.436,
    taxRate: 0.06,
    invoiceDate: dateOffset(-20),
    termDays: 60,
    status: 'posted',
    deductions: [{ type: 'rebate', amount: 50, note: '返利抵扣 50 万' }],
    paymentSuspended: false,
    handleAction: 'post',
    handledBy: '采购总监·何静',
    handledAt: dateOffset(-18),
    remark: '数量差异已挂账，允许按净额付款'
  },
  {
    id: 'iv020',
    invoiceNo: 'INV202611020',
    partnerId: 'p016',
    poNo: 'PO202610009',
    receiptNo: 'GR20261009',
    qty: 1,
    unitPrice: 95.6,
    taxRate: 0.09,
    invoiceDate: dateOffset(-8),
    termDays: 45,
    status: 'posted',
    deductions: [],
    paymentSuspended: true,
    handleAction: 'supplement',
    handledBy: '财务·吴桐',
    handledAt: dateOffset(-6),
    remark: '单价差异待补票，付款已挂起'
  },
  {
    id: 'iv021',
    invoiceNo: 'INV202611021',
    partnerId: 'p002',
    poNo: 'PO202610012',
    receiptNo: 'GR20261014',
    qty: 3000,
    unitPrice: 0.052,
    taxRate: 0.13,
    invoiceDate: dateOffset(-9),
    termDays: 60,
    status: 'posted',
    deductions: [{ type: 'tax', amount: 3.53, note: '代扣税费' }],
    paymentSuspended: false,
    handleAction: 'match',
    handledBy: '采购员·周敏',
    handledAt: dateOffset(-2),
    remark: '二次到货对应发票，已挂账'
  },
  {
    id: 'iv022',
    invoiceNo: 'INV202611022',
    partnerId: 'p019',
    poNo: 'PO202610010',
    receiptNo: 'GR20261010',
    qty: 15000,
    unitPrice: 0.0158,
    taxRate: 0.13,
    invoiceDate: dateOffset(-5),
    termDays: 60,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: '新到发票，待匹配'
  }
];

export const paymentSeed: PaymentRequest[] = [
  {
    id: 'pr001',
    invoiceId: 'iv001',
    partnerId: 'p001',
    amount: 616.98,
    method: 'cash',
    status: 'paid',
    appliedBy: '采购员·周敏',
    appliedAt: dateOffset(-39),
    trail: [
      { stage: '申请', operator: '采购员·周敏', at: dateOffset(-39), opinion: '三单一致，申请付款' },
      { stage: '财务复核', operator: '财务·吴桐', at: dateOffset(-38), opinion: '单据齐全，同意付款' },
      { stage: '付款确认', operator: '出纳·钱进', at: dateOffset(-35), opinion: '电汇已支付' }
    ]
  },
  {
    id: 'pr002',
    invoiceId: 'iv002',
    partnerId: 'p003',
    amount: 231.55,
    method: 'note',
    status: 'approving',
    appliedBy: '采购员·林川',
    appliedAt: dateOffset(-36),
    trail: [
      { stage: '申请', operator: '采购员·林川', at: dateOffset(-36), opinion: '质保金 5% 抵扣后申请承兑汇票付款' }
    ]
  },
  {
    id: 'pr003',
    invoiceId: 'iv003',
    partnerId: 'p004',
    amount: 903,
    method: 'cash',
    status: 'approving',
    appliedBy: '采购员·周敏',
    appliedAt: dateOffset(-34),
    trail: [{ stage: '申请', operator: '采购员·周敏', at: dateOffset(-34), opinion: '化工原料到票，申请付款' }]
  },
  {
    id: 'pr004',
    invoiceId: 'iv005',
    partnerId: 'p010',
    amount: 475.86,
    method: 'cash',
    status: 'approved',
    appliedBy: '采购员·林川',
    appliedAt: dateOffset(-54),
    trail: [
      { stage: '申请', operator: '采购员·林川', at: dateOffset(-54), opinion: '设备验收合格，申请付款' },
      { stage: '财务复核', operator: '财务·吴桐', at: dateOffset(-53), opinion: '质保金 10% 已扣，同意付款' }
    ]
  },
  {
    id: 'pr005',
    invoiceId: 'iv009',
    partnerId: 'p016',
    amount: 100.28,
    method: 'cash',
    status: 'paid',
    appliedBy: '采购员·林川',
    appliedAt: dateOffset(-64),
    trail: [
      { stage: '申请', operator: '采购员·林川', at: dateOffset(-64), opinion: '物流服务发票，申请付款' },
      { stage: '财务复核', operator: '财务·吴桐', at: dateOffset(-63), opinion: '同意付款' },
      { stage: '付款确认', operator: '出纳·钱进', at: dateOffset(-58), opinion: '电汇已支付' }
    ]
  },
  {
    id: 'pr006',
    invoiceId: 'iv019',
    partnerId: 'p011',
    amount: 1974.26,
    method: 'note',
    status: 'approved',
    appliedBy: '采购员·周敏',
    appliedAt: dateOffset(-17),
    trail: [
      { stage: '申请', operator: '采购员·周敏', at: dateOffset(-17), opinion: '差异已挂账，返利抵扣后申请付款' },
      { stage: '财务复核', operator: '财务·吴桐', at: dateOffset(-16), opinion: '同意按净额付款' }
    ]
  },
  {
    id: 'pr007',
    invoiceId: 'iv021',
    partnerId: 'p002',
    amount: 172.75,
    method: 'cash',
    status: 'approving',
    appliedBy: '采购员·周敏',
    appliedAt: dateOffset(-8),
    trail: [{ stage: '申请', operator: '采购员·周敏', at: dateOffset(-8), opinion: '二次到货发票，申请付款' }]
  },
  {
    id: 'pr008',
    invoiceId: 'iv012',
    partnerId: 'p002',
    amount: 528.84,
    method: 'cash',
    status: 'paid',
    appliedBy: '采购员·林川',
    appliedAt: dateOffset(-14),
    trail: [
      { stage: '申请', operator: '采购员·林川', at: dateOffset(-14), opinion: '电子元器件到票，申请付款' },
      { stage: '财务复核', operator: '财务·吴桐', at: dateOffset(-13), opinion: '同意付款' },
      { stage: '付款确认', operator: '出纳·钱进', at: today(), opinion: '本期电汇已支付' }
    ]
  }
];

// ============================================================
// 状态
// ============================================================

export const sdb = reactive({
  pos: poSeed.map(p => ({ ...p })) as Po[],
  receipts: receiptSeed.map(r => ({ ...r })) as Receipt[],
  invoices: invoiceSeed.map(i => ({ ...i, deductions: i.deductions.map(d => ({ ...d })) })) as Invoice[],
  payments: paymentSeed.map(p => ({ ...p, trail: p.trail.map(t => ({ ...t })) })) as PaymentRequest[]
});

export function resetSettlement(): void {
  sdb.pos = poSeed.map(p => ({ ...p }));
  sdb.receipts = receiptSeed.map(r => ({ ...r }));
  sdb.invoices = invoiceSeed.map(i => ({ ...i, deductions: i.deductions.map(d => ({ ...d })) }));
  sdb.payments = paymentSeed.map(p => ({ ...p, trail: p.trail.map(t => ({ ...t })) }));
}

let seq = 7000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

/** 伙伴简称统一取主档，避免展示名与伙伴主档脱节 */
export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

// ============================================================
// 派生口径（页面与子组件一律读这里的函数，不自行计算）
// ============================================================

/** 发票未税金额（万元） */
export function invoiceAmountExTax(inv: Invoice): number {
  return round2(inv.qty * inv.unitPrice);
}

/** 发票含税金额（万元） */
export function invoiceAmountWithTax(inv: Invoice): number {
  return round2(invoiceAmountExTax(inv) * (1 + inv.taxRate));
}

/** 抵扣合计（万元） */
export function deductionTotal(inv: Invoice): number {
  return round2(inv.deductions.reduce((s, d) => s + d.amount, 0));
}

/** 付款净额（万元）：含税应付 − 抵扣合计 */
export function netPayable(inv: Invoice): number {
  return round2(invoiceAmountWithTax(inv) - deductionTotal(inv));
}

/** 账期到期日 */
export function dueDateOf(inv: Invoice): string {
  return dateAdd(inv.invoiceDate, inv.termDays);
}

/** 距离到期天数（负数=已逾期） */
export function daysToDue(inv: Invoice): number {
  return daysBetween(today(), dueDateOf(inv));
}

/** 发票是否超期未处理（开票至今超过逾期阈值且仍未匹配/挂账/付款/退票） */
export function isOverdueInvoice(inv: Invoice): boolean {
  if (inv.status !== 'pending' && inv.status !== 'diff') return false;
  return daysBetween(inv.invoiceDate, today()) > OVERDUE_INVOICE_DAYS;
}

export interface MatchResult {
  poQty: number;
  receiptQty: number;
  invoiceQty: number;
  /** 数量差异 = 发票数量 − 收货数量 */
  qtyDiff: number;
  poUnitPrice: number;
  invoiceUnitPrice: number;
  /** 单价差异 = 发票单价 − PO 单价 */
  priceDiff: number;
  poTaxRate: number;
  invoiceTaxRate: number;
  /** 税率差异 = 发票税率 − PO 税率 */
  taxDiff: number;
  /**
   * 应计含税金额（万元）：收货数量 × PO 单价 × (1 + PO 税率)。
   * 基准取收货数量而不是 PO 数量：数量差异本就对收货单，
   * 若基准用 PO 数量，一次到货分批开票就会凭空多出一笔差额。
   */
  expectedAmount: number;
  /** 差额 = 发票含税金额 − 应计含税金额 */
  diffAmount: number;
  hasDiff: boolean;
}

/** 三单匹配结果：数量对收货、单价与税率对 PO */
export function matchResult(inv: Invoice): MatchResult {
  const po = sdb.pos.find(p => p.poNo === inv.poNo);
  const rc = sdb.receipts.find(r => r.receiptNo === inv.receiptNo);
  const poQty = po ? po.qty : 0;
  const poUnitPrice = po ? po.unitPrice : 0;
  const poTaxRate = po ? po.taxRate : 0;
  const receiptQty = rc ? rc.qty : 0;
  const qtyDiff = round4(inv.qty - receiptQty);
  const priceDiff = round4(inv.unitPrice - poUnitPrice);
  const taxDiff = round4(inv.taxRate - poTaxRate);
  const expectedAmount = round2(receiptQty * poUnitPrice * (1 + poTaxRate));
  const diffAmount = round2(invoiceAmountWithTax(inv) - expectedAmount);
  return {
    poQty,
    receiptQty,
    invoiceQty: inv.qty,
    qtyDiff,
    poUnitPrice,
    invoiceUnitPrice: inv.unitPrice,
    priceDiff,
    poTaxRate,
    invoiceTaxRate: inv.taxRate,
    taxDiff,
    expectedAmount,
    diffAmount,
    hasDiff: qtyDiff !== 0 || priceDiff !== 0 || taxDiff !== 0
  };
}

/** 重复发票号清单：同一发票号出现多次即为重复报销风险 */
export function duplicateInvoiceNos(): string[] {
  const counter = new Map<string, number>();
  sdb.invoices.forEach(i => counter.set(i.invoiceNo, (counter.get(i.invoiceNo) || 0) + 1));
  return [...counter.entries()].filter(([, n]) => n > 1).map(([no]) => no);
}

export interface PaymentPlan {
  invoiceId: string;
  invoiceNo: string;
  partnerId: string;
  /** 账期天数 */
  termDays: number;
  dueDate: string;
  /** 含税应付（万元） */
  grossAmount: number;
  /** 抵扣合计（万元） */
  deductionTotal: number;
  /** 付款净额（万元） */
  netAmount: number;
  daysToDue: number;
  overdue: boolean;
  status: PlanStatus;
  requestId?: string;
}

/** 某张发票的付款计划：只有已挂账 / 已付款的发票才具备付款计划，其余一律无 */
export function paymentPlanOf(inv: Invoice): PaymentPlan {
  const req = sdb.payments.find(p => p.invoiceId === inv.id);
  const days = daysToDue(inv);
  let status: PlanStatus = 'none';
  if (inv.status === 'posted' || inv.status === 'paid') {
    if (inv.paymentSuspended) status = 'suspended';
    else if (req) status = req.status;
    else status = 'unpaid';
  }
  return {
    invoiceId: inv.id,
    invoiceNo: inv.invoiceNo,
    partnerId: inv.partnerId,
    termDays: inv.termDays,
    dueDate: dueDateOf(inv),
    grossAmount: invoiceAmountWithTax(inv),
    deductionTotal: deductionTotal(inv),
    netAmount: netPayable(inv),
    daysToDue: days,
    overdue: days < 0 && inv.status !== 'paid' && inv.status !== 'returned',
    status,
    requestId: req?.id
  };
}

/** 付款计划清单：只含已挂账与已付款的发票，未挂账的发票还不具备付款条件 */
export function paymentPlans(): PaymentPlan[] {
  return sdb.invoices.filter(i => i.status === 'posted' || i.status === 'paid').map(paymentPlanOf);
}

export interface SettlementMetrics {
  invoiceCount: number;
  pendingMatchCount: number;
  diffCount: number;
  /** 差异率 = 差异待处理发票数 ÷ 发票总数 */
  diffRate: number;
  /** 对账及时率 = 开票后 MATCH_SLA_DAYS 天内完成处理的发票数 ÷ 已完成对账的发票数 */
  reconcileTimelyRate: number;
  /** 待付款金额（万元，含税应付 − 抵扣合计） */
  pendingPayAmount: number;
  /** 本期已付金额（万元） */
  paidPeriodAmount: number;
  /** 累计已付金额（万元） */
  paidTotalAmount: number;
  overdueInvoiceCount: number;
  duplicateInvoiceCount: number;
}

/** 本期口径：自然月（YYYY-MM） */
export function currentPeriod(): string {
  return today().slice(0, 7);
}

/** 付款日期：取审批轨迹里的「付款确认」时间，没有则退回申请时间 */
export function paidAtOf(req: PaymentRequest): string {
  return req.trail.find(t => t.stage === '付款确认')?.at ?? req.appliedAt;
}

/** 发票对账域指标卡口径 */
export function settlementMetrics(): SettlementMetrics {
  const invoices = sdb.invoices;
  const invoiceCount = invoices.length;
  const pendingMatchCount = invoices.filter(i => i.status === 'pending').length;
  const diffCount = invoices.filter(i => i.status === 'diff').length;
  const completed = invoices.filter(i => i.status === 'matched' || i.status === 'posted' || i.status === 'paid');
  const timely = completed.filter(i => {
    if (!i.handledAt) return false;
    return daysBetween(i.invoiceDate, i.handledAt) <= MATCH_SLA_DAYS;
  });
  const paid = sdb.payments.filter(p => p.status === 'paid');
  const paidTotalAmount = round2(paid.reduce((s, p) => s + p.amount, 0));
  const paidPeriodAmount = round2(
    paid.filter(p => paidAtOf(p).slice(0, 7) === currentPeriod()).reduce((s, p) => s + p.amount, 0)
  );
  const pendingPayAmount = round2(
    paymentPlans()
      .filter(p => p.status !== 'paid' && p.status !== 'suspended' && p.status !== 'none')
      .reduce((s, p) => s + p.netAmount, 0)
  );
  return {
    invoiceCount,
    pendingMatchCount,
    diffCount,
    diffRate: invoiceCount ? Number((diffCount / invoiceCount).toFixed(4)) : 0,
    reconcileTimelyRate: completed.length ? Number((timely.length / completed.length).toFixed(4)) : 0,
    pendingPayAmount,
    paidPeriodAmount,
    paidTotalAmount,
    overdueInvoiceCount: invoices.filter(isOverdueInvoice).length,
    duplicateInvoiceCount: duplicateInvoiceNos().length
  };
}

// ============================================================
// 动作
// ============================================================

/** 新建发票：入账前必须过重复号、税率区间与三单归属校验 */
export async function createInvoice(input: {
  invoiceNo: string;
  partnerId: string;
  poNo: string;
  receiptNo: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  invoiceDate: string;
  termDays: number;
  remark: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const invoiceNo = input.invoiceNo.trim();
  if (!invoiceNo) {
    pushToast('warning', '请填写发票号');
    return false;
  }
  if (sdb.invoices.some(i => i.invoiceNo === invoiceNo)) {
    pushToast('error', `发票号 ${invoiceNo} 已存在，重复发票号不可入账`);
    return false;
  }
  if (!input.partnerId) {
    pushToast('warning', '请选择供应商');
    return false;
  }
  const po = sdb.pos.find(p => p.poNo === input.poNo.trim());
  if (!po) {
    pushToast('warning', `关联 PO ${input.poNo} 不存在`);
    return false;
  }
  const rc = sdb.receipts.find(r => r.receiptNo === input.receiptNo.trim());
  if (!rc) {
    pushToast('warning', `收货单 ${input.receiptNo} 不存在`);
    return false;
  }
  if (rc.poNo !== po.poNo) {
    pushToast('warning', `收货单 ${rc.receiptNo} 不属于 PO ${po.poNo}，三单归属不一致`);
    return false;
  }
  if (input.qty < 0 || input.unitPrice < 0) {
    pushToast('warning', '开票数量与单价不能为负');
    return false;
  }
  if (input.taxRate < TAX_RATE_RANGE.min || input.taxRate > TAX_RATE_RANGE.max) {
    pushToast('warning', `税率须在 ${TAX_RATE_RANGE.min} ~ ${TAX_RATE_RANGE.max} 之间`);
    return false;
  }
  if (!TAX_RATE_OPTIONS.includes(input.taxRate)) {
    pushToast('warning', '税率不在法定税率档位内，请重新选择');
    return false;
  }
  if (!input.invoiceDate) {
    pushToast('warning', '请填写开票日期');
    return false;
  }
  if (input.termDays < 0) {
    pushToast('warning', '账期天数不能为负');
    return false;
  }
  sdb.invoices.unshift({
    id: nextId('iv'),
    invoiceNo,
    partnerId: input.partnerId,
    poNo: po.poNo,
    receiptNo: rc.receiptNo,
    qty: input.qty,
    unitPrice: input.unitPrice,
    taxRate: input.taxRate,
    invoiceDate: input.invoiceDate,
    termDays: input.termDays,
    status: 'pending',
    deductions: [],
    paymentSuspended: false,
    remark: input.remark.trim()
  });
  pushToast('success', `发票 ${invoiceNo} 已登记，进入待匹配`);
  return true;
}

/** 执行三单匹配：无差异才允许置为已匹配，有差异一律落差异待处理 */
export async function matchInvoice(invoiceId: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const inv = sdb.invoices.find(i => i.id === invoiceId);
  if (!inv) return false;
  const m = matchResult(inv);
  if (m.hasDiff) {
    inv.status = 'diff';
    pushToast('error', `三单存在差异（数量 ${m.qtyDiff} / 单价 ${m.priceDiff} / 税率 ${m.taxDiff}），已置为差异待处理`);
    return false;
  }
  inv.status = 'matched';
  inv.handleAction = 'match';
  inv.handledBy = '当前用户';
  inv.handledAt = today();
  pushToast('success', `发票 ${inv.invoiceNo} 三单匹配通过`);
  return true;
}

/** 差异处理：补票 / 退票 / 差异挂账，处理人与处理时间必留 */
export async function resolveInvoiceDiff(
  invoiceId: string,
  input: { action: DiffAction; handler: string; remark: string }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const inv = sdb.invoices.find(i => i.id === invoiceId);
  if (!inv) return false;
  if (inv.status !== 'diff') {
    pushToast('warning', '仅「差异待处理」的发票可做差异处理');
    return false;
  }
  const handler = input.handler.trim();
  if (!handler) {
    pushToast('warning', '请填写处理人');
    return false;
  }
  const remark = input.remark.trim();
  if (!remark) {
    pushToast('warning', '请填写处理说明');
    return false;
  }
  if (input.action === 'return') {
    inv.status = 'returned';
    inv.paymentSuspended = false;
  } else if (input.action === 'supplement') {
    inv.status = 'posted';
    inv.paymentSuspended = true;
  } else {
    inv.status = 'posted';
    inv.paymentSuspended = false;
  }
  inv.handleAction = input.action;
  inv.handledBy = handler;
  inv.handledAt = today();
  inv.remark = `${remark}（${handler} ${today()}）`;
  const tip = diffActionTip(input.action, inv.invoiceNo);
  pushToast(input.action === 'return' ? 'warning' : 'success', tip);
  return true;
}

/** 差异处理结果的提示语：退票是作废（warning），补票与挂账是完成处理（success） */
function diffActionTip(action: DiffAction, invoiceNo: string): string {
  if (action === 'return') return `发票 ${invoiceNo} 已退回供应商并作废`;
  if (action === 'supplement') return `发票 ${invoiceNo} 已补票挂账，付款挂起至补票完成`;
  return `发票 ${invoiceNo} 差异已挂账，允许按净额付款`;
}

/** 提交付款申请：仅已挂账且未挂起付款的发票可申请 */
export async function applyPayment(
  invoiceId: string,
  input: { method: PaymentMethod; remark: string }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const inv = sdb.invoices.find(i => i.id === invoiceId);
  if (!inv) return false;
  if (inv.status !== 'posted') {
    pushToast('warning', '只有已挂账的发票才能申请付款');
    return false;
  }
  if (inv.paymentSuspended) {
    pushToast('warning', '该发票因补票挂起了付款，请先完成补票再申请');
    return false;
  }
  if (sdb.payments.some(p => p.invoiceId === inv.id && p.status !== 'paid')) {
    pushToast('warning', `发票 ${inv.invoiceNo} 已有在途付款申请，不能重复提交`);
    return false;
  }
  const amount = netPayable(inv);
  if (amount <= 0) {
    pushToast('warning', '抵扣后净额不大于 0，无需付款');
    return false;
  }
  sdb.payments.unshift({
    id: nextId('pr'),
    invoiceId: inv.id,
    partnerId: inv.partnerId,
    amount,
    method: input.method,
    status: 'approving',
    appliedBy: '当前用户',
    appliedAt: today(),
    trail: [
      {
        stage: '申请',
        operator: '当前用户',
        at: today(),
        opinion: input.remark.trim() || `${partnerName(inv.partnerId)} 发票 ${inv.invoiceNo} 申请付款`
      }
    ]
  });
  pushToast('success', `发票 ${inv.invoiceNo} 付款申请已提交，等待财务复核`);
  return true;
}

/** 财务复核：审批中的申请通过后进入已批准，未批准前不能付款 */
export async function approvePayment(requestId: string, opinion: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const req = sdb.payments.find(p => p.id === requestId);
  if (!req) return false;
  if (req.status !== 'approving') {
    pushToast('warning', '仅审批中的付款申请可复核');
    return false;
  }
  if (!opinion.trim()) {
    pushToast('warning', '请填写复核意见');
    return false;
  }
  req.status = 'approved';
  req.trail.push({ stage: '财务复核', operator: '财务·吴桐', at: today(), opinion: opinion.trim() });
  pushToast('success', '付款申请已批准，可执行付款');
  return true;
}

/** 付款确认：未批准的申请不允许付款 */
export async function confirmPayment(requestId: string, opinion: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const req = sdb.payments.find(p => p.id === requestId);
  if (!req) return false;
  if (req.status !== 'approved') {
    pushToast('warning', '未批准的付款申请不能付款，请先完成财务复核');
    return false;
  }
  if (!opinion.trim()) {
    pushToast('warning', '请填写付款确认意见');
    return false;
  }
  req.status = 'paid';
  req.trail.push({ stage: '付款确认', operator: '出纳·钱进', at: today(), opinion: opinion.trim() });
  const inv = sdb.invoices.find(i => i.id === req.invoiceId);
  if (inv) inv.status = 'paid';
  pushToast('success', `付款已完成，金额 ${req.amount.toFixed(2)} 万元`);
  return true;
}

/** 调整抵扣项：抵扣合计不得超过含税应付 */
export async function updateDeductions(invoiceId: string, deductions: Deduction[]): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const inv = sdb.invoices.find(i => i.id === invoiceId);
  if (!inv) return false;
  if (inv.status === 'paid') {
    pushToast('warning', '已付款发票不能修改抵扣项');
    return false;
  }
  if (deductions.some(d => d.amount < 0)) {
    pushToast('warning', '抵扣金额不能为负');
    return false;
  }
  const total = round2(deductions.reduce((s, d) => s + d.amount, 0));
  const gross = invoiceAmountWithTax(inv);
  if (total > gross) {
    pushToast('warning', `抵扣合计 ${total} 万元超过含税应付 ${gross} 万元`);
    return false;
  }
  inv.deductions = deductions.map(d => ({ ...d }));
  pushToast('success', `抵扣项已更新，净额 ${round2(gross - total).toFixed(2)} 万元`);
  return true;
}
