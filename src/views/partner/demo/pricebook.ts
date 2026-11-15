// 20261114-chenweihua：价格与政策管理数据层（价盘四级价格 + 有效期 + 变更审批 + 政策绑定 + 一致性校验）。
// 依赖：vue、demo/store（pushToast）。被依赖：pricebook.vue、PvPriceConsistency.vue。
// 约束：价格层级 标准价 ≥ 渠道价 ≥ 授权价，促销价必须落在 [授权价, 渠道价)；
//       价格变更只有审批通过才回写价盘；一致性校验与阈值口径只在本文件，页面不得自算。
//       单价单位「元/件」（与寻源域一致），涉及金额合计一律万元；比率 0–1；日期 YYYY-MM-DD。
import { reactive } from 'vue';
import { pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与状态字典
// ============================================================

export type PriceStatus = 'active' | 'draft' | 'expired';
export type PriceChangeField = 'channelPrice' | 'authPrice' | 'promoPrice';
export type PriceChangeStatus = 'pending' | 'approved' | 'rejected';
export type PolicyType = 'rebate' | 'spif' | 'ship_debit';
export type PolicyBase = 'sell_in' | 'sell_out';

export interface PriceItem {
  id: string;
  sku: string;
  product: string;
  category: string;
  /** 标准价（目录价，层级最高） */
  standardPrice: number;
  /** 渠道价（普通渠道提货价） */
  channelPrice: number;
  /** 授权价（授权经销商最低价，层级最低） */
  authPrice: number;
  /** 促销价：null＝无促销；有值时必须 ≥ 授权价且 < 渠道价 */
  promoPrice: number | null;
  promoStart: string | null;
  promoEnd: string | null;
  effectiveFrom: string;
  effectiveTo: string;
  status: PriceStatus;
  /** 绑定的返利/激励政策；授权价必须绑定政策，否则视为一致性异常 */
  policyId: string | null;
  version: number;
  updatedBy: string;
  updatedAt: string;
}

export interface PriceChange {
  id: string;
  priceId: string;
  field: PriceChangeField;
  oldValue: number;
  newValue: number;
  /** 促销价变更必须同时给出促销起止，避免「改了价忘了期」 */
  promoStart?: string;
  promoEnd?: string;
  // 20261114-chenweihua：旧促销期快照——「只改期不改价」的变更要能展示期变化，且审批回写后旧值仍可追溯
  oldPromoStart?: string;
  oldPromoEnd?: string;
  reason: string;
  applicant: string;
  appliedAt: string;
  status: PriceChangeStatus;
  approver?: string;
  approvedAt?: string;
  opinion?: string;
}

export interface RebatePolicy {
  id: string;
  name: string;
  type: PolicyType;
  /** 计提比率 0–1 */
  rate: number;
  base: PolicyBase;
  start: string;
  end: string;
  status: 'active' | 'expired' | 'draft';
}

export const priceStatusLabel: Record<PriceStatus, string> = {
  active: '生效中',
  draft: '草稿',
  expired: '已失效'
};
export const priceStatusTagType: Record<PriceStatus, 'success' | 'default' | 'warning'> = {
  active: 'success',
  draft: 'default',
  expired: 'warning'
};
export const changeFieldLabel: Record<PriceChangeField, string> = {
  channelPrice: '渠道价',
  authPrice: '授权价',
  promoPrice: '促销价'
};
export const changeStatusLabel: Record<PriceChangeStatus, string> = {
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回'
};
export const policyTypeLabel: Record<PolicyType, string> = {
  rebate: '返利',
  spif: 'SPIF 单笔激励',
  ship_debit: 'Ship&Debit'
};
export const policyBaseLabel: Record<PolicyBase, string> = {
  sell_in: '按进货（sell-in）',
  sell_out: '按动销（sell-out）'
};
export const policyStatusLabel: Record<RebatePolicy['status'], string> = {
  active: '生效中',
  draft: '草稿',
  expired: '已过期'
};
export const policyStatusTagType: Record<RebatePolicy['status'], 'success' | 'default' | 'warning'> = {
  active: 'success',
  draft: 'default',
  expired: 'warning'
};

/** 到期预警窗口：距失效日 ≤ 该天数视为「即将到期」 */
export const PRICE_EXPIRING_DAYS = 30;

// ============================================================
// 种子（20 条价盘：正常 / 层级倒挂 / 促销越界 / 过期 / 零值 / 缺期 / 未绑政策 / 临界）
// ============================================================

export const priceSeed: PriceItem[] = [
  {
    id: 'pb01',
    sku: 'JX-6205',
    product: '精密轴承 6205',
    category: '机械件',
    standardPrice: 455,
    channelPrice: 432,
    authPrice: 410,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol01',
    version: 3,
    updatedBy: '采购部·周敏',
    updatedAt: '2026-09-12'
  },
  {
    id: 'pb02',
    sku: 'DQ-750W',
    product: '伺服电机 750W',
    category: '电气件',
    standardPrice: 2680,
    channelPrice: 2546,
    authPrice: 2412,
    promoPrice: 2480,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol02',
    version: 5,
    updatedBy: '采购部·周敏',
    updatedAt: '2026-10-28'
  },
  {
    id: 'pb03',
    sku: 'HG-46',
    product: '工业润滑油 46#',
    category: '化工',
    standardPrice: 162,
    channelPrice: 154,
    authPrice: 146,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol01',
    version: 2,
    updatedBy: '采购部·林川',
    updatedAt: '2026-07-19'
  },
  {
    id: 'pb04',
    sku: 'BC-5L',
    product: '五层包装纸箱',
    category: '包材',
    standardPrice: 13.8,
    channelPrice: 13.1,
    authPrice: 12.4,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol03',
    version: 1,
    updatedBy: '采购部·林川',
    updatedAt: '2026-03-02'
  },
  {
    id: 'pb05',
    sku: 'DZ-48V',
    product: '锂电池组 48V',
    category: '电子',
    standardPrice: 1380,
    channelPrice: 1311,
    authPrice: 1242,
    // 20261114-chenweihua：异常样本——促销价击穿授权价下限，一致性校验必须抓出来
    promoPrice: 1180,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol02',
    version: 4,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-10-30'
  },
  {
    id: 'pb06',
    sku: 'SB-Y385',
    product: '大型伺服压机',
    category: '设备',
    standardPrice: 385000,
    channelPrice: 365750,
    authPrice: 346500,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol04',
    version: 2,
    updatedBy: '采购部·周敏',
    updatedAt: '2026-06-15'
  },
  {
    id: 'pb07',
    sku: 'SB-CNC5',
    product: '数控系统 五轴',
    category: '设备',
    standardPrice: 920000,
    channelPrice: 874000,
    authPrice: 828000,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol04',
    version: 1,
    updatedBy: '采购部·周敏',
    updatedAt: '2026-04-08'
  },
  {
    id: 'pb08',
    sku: 'DQ-BP55',
    product: '变频器 5.5kW',
    category: '电气件',
    standardPrice: 988,
    channelPrice: 938.6,
    authPrice: 889.2,
    // 20261114-chenweihua：异常样本——促销价不低于渠道价，等于没有促销
    promoPrice: 950,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol02',
    version: 3,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-10-25'
  },
  {
    id: 'pb09',
    sku: 'DZ-CGQ',
    product: '传感器模组',
    category: '电子',
    // 20261114-chenweihua：异常样本——渠道价高于标准价，层级倒挂
    standardPrice: 268,
    channelPrice: 281.4,
    authPrice: 241.2,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol01',
    version: 2,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-08-21'
  },
  {
    id: 'pb10',
    sku: 'JX-JSQ',
    product: '行星减速机',
    category: '机械件',
    standardPrice: 4360,
    channelPrice: 4142,
    // 20261114-chenweihua：异常样本——授权价高于渠道价，层级倒挂
    authPrice: 4400,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol01',
    version: 2,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-08-30'
  },
  {
    id: 'pb11',
    sku: 'JX-MFQ',
    product: '丁腈密封圈',
    category: '机械件',
    standardPrice: 12.5,
    channelPrice: 11.9,
    authPrice: 11.3,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    // 20261114-chenweihua：异常样本——已过有效期但状态仍标「生效中」
    effectiveTo: '2026-09-30',
    status: 'active',
    policyId: 'pol01',
    version: 1,
    updatedBy: '采购部·林川',
    updatedAt: '2026-01-10'
  },
  {
    id: 'pb12',
    sku: 'JX-YYG',
    product: '液压油缸',
    category: '机械件',
    standardPrice: 15800,
    channelPrice: 15010,
    authPrice: 14220,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-08-31',
    status: 'expired',
    policyId: 'pol05',
    version: 2,
    updatedBy: '采购部·林川',
    updatedAt: '2026-08-31'
  },
  {
    id: 'pb13',
    sku: 'DZ-TP10',
    product: '触摸屏 10寸',
    category: '电子',
    standardPrice: 1250,
    channelPrice: 1187.5,
    authPrice: 1125,
    // 20261114-chenweihua：异常样本——有促销价但缺促销起止日期
    promoPrice: 1150,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol02',
    version: 3,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-10-12'
  },
  {
    id: 'pb14',
    sku: 'JX-LZQ',
    product: '梅花联轴器',
    category: '机械件',
    standardPrice: 88,
    channelPrice: 83.6,
    authPrice: 79.2,
    // 20261114-chenweihua：异常样本——促销期超出价盘有效期
    promoPrice: 80,
    promoStart: '2026-10-01',
    promoEnd: '2026-12-31',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-11-30',
    status: 'active',
    policyId: 'pol01',
    version: 2,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-09-28'
  },
  {
    id: 'pb15',
    sku: 'DQ-BJ57',
    product: '步进电机 57',
    category: '电气件',
    standardPrice: 460,
    channelPrice: 437,
    authPrice: 414,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-12-01',
    effectiveTo: '2027-11-30',
    status: 'draft',
    policyId: null,
    version: 1,
    updatedBy: '采购部·周敏',
    updatedAt: '2026-11-08'
  },
  {
    id: 'pb16',
    sku: 'QD-DCF',
    product: '气动电磁阀',
    category: '气动件',
    standardPrice: 138,
    channelPrice: 131.1,
    authPrice: 124.2,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    // 20261114-chenweihua：异常样本——授权价未绑定返利政策，结算时无法计提
    policyId: null,
    version: 2,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-07-05'
  },
  {
    id: 'pb17',
    sku: 'JX-DG25',
    product: '直线导轨 25',
    category: '机械件',
    standardPrice: 1580,
    channelPrice: 1501,
    authPrice: 1422,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    // 20261114-chenweihua：边界样本——距失效 ≤30 天，触发到期预警
    effectiveTo: '2026-12-05',
    status: 'active',
    policyId: 'pol01',
    version: 2,
    updatedBy: '采购部·林川',
    updatedAt: '2026-05-16'
  },
  {
    id: 'pb18',
    sku: 'JX-SG1605',
    product: '滚珠丝杠 1605',
    category: '机械件',
    standardPrice: 2412,
    channelPrice: 2291.4,
    authPrice: 2170.8,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-10',
    status: 'active',
    policyId: 'pol02',
    version: 3,
    updatedBy: '采购部·林川',
    updatedAt: '2026-06-20'
  },
  {
    id: 'pb19',
    sku: 'DZ-CAM5',
    product: '工业相机 500万',
    category: '电子',
    standardPrice: 9800,
    channelPrice: 9310,
    authPrice: 8820,
    // 20261114-chenweihua：异常样本——促销价零值（录入事故），必须被校验拦截
    promoPrice: 0,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol02',
    version: 2,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-02'
  },
  {
    id: 'pb20',
    sku: 'DZ-SMQ',
    product: '无线扫码枪',
    category: '电子',
    standardPrice: 1042,
    channelPrice: 989.9,
    authPrice: 937.8,
    // 20261114-chenweihua：边界样本——促销价恰好等于授权价（下限临界，允许）
    promoPrice: 937.8,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    status: 'active',
    policyId: 'pol03',
    version: 4,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-10-31'
  }
];

export const changeSeed: PriceChange[] = [
  {
    id: 'pc01',
    priceId: 'pb02',
    field: 'channelPrice',
    oldValue: 2546,
    newValue: 2498,
    reason: '年度降本谈判达成，渠道价下调 1.9%',
    applicant: '采购部·周敏',
    appliedAt: '2026-11-10',
    status: 'pending'
  },
  {
    id: 'pc02',
    priceId: 'pb05',
    field: 'promoPrice',
    oldValue: 1180,
    newValue: 1250,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    reason: '促销价击穿授权价下限，回调至授权价之上',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-11',
    status: 'pending'
  },
  {
    id: 'pc03',
    priceId: 'pb09',
    field: 'channelPrice',
    oldValue: 281.4,
    newValue: 254.6,
    reason: '渠道价倒挂标准价，按标准价 95 折修正',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-09-02',
    status: 'approved',
    approver: '采购总监·何静',
    approvedAt: '2026-09-03',
    opinion: '同意，倒挂必须当周清零'
  },
  {
    id: 'pc04',
    priceId: 'pb10',
    field: 'authPrice',
    oldValue: 4400,
    newValue: 3924,
    reason: '授权价高于渠道价，按渠道价 95 折修正',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-09-05',
    status: 'approved',
    approver: '采购总监·何静',
    approvedAt: '2026-09-06',
    opinion: '同意'
  },
  {
    id: 'pc05',
    priceId: 'pb16',
    field: 'authPrice',
    oldValue: 124.2,
    newValue: 118,
    reason: '经销商申请更低授权价',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-10-18',
    status: 'rejected',
    approver: '采购总监·何静',
    approvedAt: '2026-10-19',
    opinion: '未附政策绑定依据，先补政策再议价'
  },
  {
    id: 'pc06',
    priceId: 'pb01',
    field: 'authPrice',
    oldValue: 410,
    newValue: 398,
    reason: '战略经销商年度议价',
    applicant: '采购部·周敏',
    appliedAt: '2026-11-12',
    status: 'pending'
  },
  {
    id: 'pc07',
    priceId: 'pb14',
    field: 'promoPrice',
    oldValue: 80,
    newValue: 80,
    promoStart: '2026-10-01',
    promoEnd: '2026-11-30',
    oldPromoStart: '2026-10-01',
    oldPromoEnd: '2026-12-31',
    reason: '促销期超出价盘有效期，收缩促销止期',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-13',
    status: 'pending'
  },
  {
    id: 'pc08',
    priceId: 'pb19',
    field: 'promoPrice',
    oldValue: 0,
    newValue: 9000,
    promoStart: '2026-11-01',
    promoEnd: '2026-11-30',
    reason: '促销价零值录入事故，修正为渠道价 96.7 折',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-13',
    status: 'pending'
  }
];

export const policySeed: RebatePolicy[] = [
  {
    id: 'pol01',
    name: '年度返利·机械件',
    type: 'rebate',
    rate: 0.03,
    base: 'sell_in',
    start: '2026-01-01',
    end: '2026-12-31',
    status: 'active'
  },
  {
    id: 'pol02',
    name: 'Q4 冲量 SPIF',
    type: 'spif',
    rate: 0.02,
    base: 'sell_out',
    start: '2026-10-01',
    end: '2026-12-31',
    status: 'active'
  },
  {
    id: 'pol03',
    name: '包材集采返利',
    type: 'rebate',
    rate: 0.015,
    base: 'sell_in',
    start: '2026-01-01',
    end: '2026-12-31',
    status: 'active'
  },
  {
    id: 'pol04',
    name: '大额设备 Ship&Debit',
    type: 'ship_debit',
    rate: 0.05,
    base: 'sell_in',
    start: '2026-01-01',
    end: '2026-12-31',
    status: 'active'
  },
  {
    id: 'pol05',
    name: '上半年返利',
    type: 'rebate',
    rate: 0.02,
    base: 'sell_in',
    start: '2026-01-01',
    end: '2026-06-30',
    status: 'expired'
  },
  {
    id: 'pol06',
    name: '新品推广 SPIF',
    type: 'spif',
    rate: 0.03,
    base: 'sell_out',
    start: '2026-12-01',
    end: '2027-02-28',
    status: 'draft'
  }
];

// ============================================================
// 响应式库与重置
// ============================================================

export const pdb = reactive({
  prices: priceSeed.map(p => ({ ...p })),
  changes: changeSeed.map(c => ({ ...c })),
  policies: policySeed.map(p => ({ ...p }))
});

const pricebookSnapshot = { prices: priceSeed, changes: changeSeed, policies: policySeed };

export function resetPricebook(): void {
  pdb.prices = pricebookSnapshot.prices.map(p => ({ ...p }));
  pdb.changes = pricebookSnapshot.changes.map(c => ({ ...c }));
  pdb.policies = pricebookSnapshot.policies.map(p => ({ ...p }));
}

let seq = 6000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// ============================================================
// 派生口径（页面与组件只调用这里的函数，不得自算）
// ============================================================

/** 距失效日天数（负数＝已过期） */
export function daysToExpiry(p: PriceItem): number {
  return Math.round((new Date(p.effectiveTo).getTime() - new Date(today()).getTime()) / 86400000);
}

/** 即将到期：生效中且距失效 ≤ PRICE_EXPIRING_DAYS 天（含已过期） */
export function isExpiringSoon(p: PriceItem): boolean {
  return p.status === 'active' && daysToExpiry(p) <= PRICE_EXPIRING_DAYS;
}

/**
 * 一致性校验：返回该 SKU 的全部异常描述。
 * 历史异常允许存在于种子（整改对象），但新建/变更动作会在入口拦截同类问题。
 */
export function consistencyIssuesOf(p: PriceItem): string[] {
  const issues: string[] = [];
  if (p.channelPrice > p.standardPrice) issues.push('渠道价高于标准价（层级倒挂）');
  if (p.authPrice > p.channelPrice) issues.push('授权价高于渠道价（层级倒挂）');
  if (p.promoPrice !== null) {
    if (p.promoPrice <= 0) issues.push('促销价为零或负值');
    else if (p.promoPrice < p.authPrice) issues.push('促销价低于授权价下限');
    else if (p.promoPrice >= p.channelPrice) issues.push('促销价不低于渠道价（无折扣）');
    if (!p.promoStart || !p.promoEnd) issues.push('促销价缺少起止日期');
    else if (p.promoStart < p.effectiveFrom || p.promoEnd > p.effectiveTo) {
      issues.push('促销期超出价盘有效期');
    }
  }
  if (p.status === 'active' && p.effectiveTo < today()) issues.push('已过有效期仍标「生效中」');
  if (p.status === 'active' && !p.policyId) issues.push('授权价未绑定返利政策');
  return issues;
}

/** 全量一致性异常清单（SKU + 异常描述），供整改面板直接渲染 */
export function consistencyIssues(): { price: PriceItem; issues: string[] }[] {
  return pdb.prices.map(p => ({ price: p, issues: consistencyIssuesOf(p) })).filter(x => x.issues.length > 0);
}

export function policyOf(p: PriceItem): RebatePolicy | undefined {
  return pdb.policies.find(x => x.id === p.policyId);
}

export function changesOfPrice(priceId: string): PriceChange[] {
  return pdb.changes.filter(c => c.priceId === priceId);
}

export function pricebookMetrics(): {
  skuCount: number;
  activeCount: number;
  expiringCount: number;
  issueSkuCount: number;
  pendingChanges: number;
  policyBoundRate: number;
} {
  const active = pdb.prices.filter(p => p.status === 'active');
  const bound = active.filter(p => p.policyId).length;
  return {
    skuCount: pdb.prices.length,
    activeCount: active.length,
    expiringCount: pdb.prices.filter(isExpiringSoon).length,
    issueSkuCount: consistencyIssues().length,
    pendingChanges: pdb.changes.filter(c => c.status === 'pending').length,
    policyBoundRate: active.length ? Number((bound / active.length).toFixed(4)) : 0
  };
}

// ============================================================
// 动作（校验失败 pushToast 点名原因并返回 false，弹窗不关）
// ============================================================

/** 层级校验：给定三个价格判断是否满足 标准 ≥ 渠道 ≥ 授权；促销价另校验 */
function hierarchyError(standard: number, channel: number, auth: number): string {
  if (channel > standard) return '渠道价不能高于标准价';
  if (auth > channel) return '授权价不能高于渠道价';
  return '';
}

export async function createPrice(input: {
  sku: string;
  product: string;
  category: string;
  standardPrice: number;
  channelPrice: number;
  authPrice: number;
  effectiveFrom: string;
  effectiveTo: string;
  policyId: string | null;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  if (!input.sku.trim() || !input.product.trim()) {
    pushToast('warning', 'SKU 与产品名称为必填项');
    return false;
  }
  if (pdb.prices.some(p => p.sku === input.sku.trim())) {
    pushToast('warning', `SKU ${input.sku} 已存在，价盘不允许重复 SKU`);
    return false;
  }
  if (input.standardPrice <= 0 || input.channelPrice <= 0 || input.authPrice <= 0) {
    pushToast('warning', '标准价 / 渠道价 / 授权价必须大于 0');
    return false;
  }
  const err = hierarchyError(input.standardPrice, input.channelPrice, input.authPrice);
  if (err) {
    pushToast('warning', err);
    return false;
  }
  if (!input.effectiveFrom || !input.effectiveTo || input.effectiveTo <= input.effectiveFrom) {
    pushToast('warning', '请填写有效期，且失效日必须晚于生效日');
    return false;
  }
  pdb.prices.unshift({
    id: nextId('pb'),
    sku: input.sku.trim(),
    product: input.product.trim(),
    category: input.category.trim() || '未分类',
    standardPrice: input.standardPrice,
    channelPrice: input.channelPrice,
    authPrice: input.authPrice,
    promoPrice: null,
    promoStart: null,
    promoEnd: null,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
    status: 'draft',
    policyId: input.policyId,
    version: 1,
    updatedBy: '采购部·周敏',
    updatedAt: today()
  });
  pushToast('success', `价盘 ${input.sku} 已创建（草稿，启用前请绑定政策）`);
  return true;
}

export async function applyPriceChange(input: {
  priceId: string;
  field: PriceChangeField;
  newValue: number;
  reason: string;
  promoStart?: string;
  promoEnd?: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = pdb.prices.find(x => x.id === input.priceId);
  if (!p) {
    pushToast('warning', '价盘记录不存在');
    return false;
  }
  if (!input.reason.trim()) {
    pushToast('warning', '请填写变更原因，审批需要依据');
    return false;
  }
  if (input.newValue <= 0) {
    pushToast('warning', '新价格必须大于 0');
    return false;
  }
  const next = { standard: p.standardPrice, channel: p.channelPrice, auth: p.authPrice };
  if (input.field === 'channelPrice') next.channel = input.newValue;
  if (input.field === 'authPrice') next.auth = input.newValue;
  const err = hierarchyError(next.standard, next.channel, next.auth);
  if (err) {
    pushToast('warning', `${err}，变更被拦下`);
    return false;
  }
  if (input.field === 'promoPrice') {
    if (input.newValue < p.authPrice) {
      pushToast('warning', '促销价不能低于授权价下限');
      return false;
    }
    if (input.newValue >= p.channelPrice) {
      pushToast('warning', '促销价必须低于渠道价，否则没有促销意义');
      return false;
    }
    if (!input.promoStart || !input.promoEnd) {
      pushToast('warning', '促销价变更必须同时填写促销起止日期');
      return false;
    }
    if (input.promoStart < p.effectiveFrom || input.promoEnd > p.effectiveTo) {
      pushToast('warning', '促销期必须落在价盘有效期内');
      return false;
    }
  }
  if (pdb.changes.some(c => c.priceId === p.id && c.field === input.field && c.status === 'pending')) {
    pushToast('warning', '该字段已有待审批变更，请先处理完再提新单');
    return false;
  }
  pdb.changes.unshift({
    id: nextId('pc'),
    priceId: p.id,
    field: input.field,
    oldValue: p[input.field] ?? 0,
    newValue: input.newValue,
    promoStart: input.promoStart,
    promoEnd: input.promoEnd,
    oldPromoStart: p.promoStart ?? undefined,
    oldPromoEnd: p.promoEnd ?? undefined,
    reason: input.reason.trim(),
    applicant: '采购部·周敏',
    appliedAt: today(),
    status: 'pending'
  });
  pushToast('success', '变更已提交，审批通过后才会回写价盘');
  return true;
}

export async function reviewPriceChange(
  changeId: string,
  decision: { approved: boolean; approver: string; opinion: string }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = pdb.changes.find(x => x.id === changeId);
  if (!c || c.status !== 'pending') {
    pushToast('warning', '只有待审批的变更可以处理');
    return false;
  }
  if (!decision.opinion.trim()) {
    pushToast('warning', '请填写审批意见，留痕不能为空');
    return false;
  }
  c.status = decision.approved ? 'approved' : 'rejected';
  c.approver = decision.approver;
  c.approvedAt = today();
  c.opinion = decision.opinion.trim();
  if (decision.approved) {
    const p = pdb.prices.find(x => x.id === c.priceId);
    if (p) {
      p[c.field] = c.newValue;
      if (c.field === 'promoPrice') {
        p.promoStart = c.promoStart ?? p.promoStart;
        p.promoEnd = c.promoEnd ?? p.promoEnd;
      }
      p.version += 1;
      p.updatedBy = decision.approver;
      p.updatedAt = today();
    }
  }
  pushToast('success', decision.approved ? '变更已通过并回写价盘' : '变更已驳回，价盘保持原状');
  return true;
}

export async function bindPolicy(priceId: string, policyId: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = pdb.prices.find(x => x.id === priceId);
  const pol = pdb.policies.find(x => x.id === policyId);
  if (!p || !pol) {
    pushToast('warning', '价盘或政策不存在');
    return false;
  }
  if (pol.status !== 'active') {
    pushToast('warning', '只能绑定生效中的政策');
    return false;
  }
  p.policyId = policyId;
  p.updatedAt = today();
  pushToast('success', `${p.sku} 已绑定「${pol.name}」`);
  return true;
}

export async function activatePrice(priceId: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = pdb.prices.find(x => x.id === priceId);
  if (!p || p.status !== 'draft') {
    pushToast('warning', '只有草稿可以启用');
    return false;
  }
  if (!p.policyId) {
    pushToast('warning', '启用前必须绑定返利政策，否则结算无法计提');
    return false;
  }
  if (p.effectiveTo < today()) {
    pushToast('warning', '有效期已过，不能启用');
    return false;
  }
  p.status = 'active';
  p.updatedAt = today();
  pushToast('success', `${p.sku} 已启用`);
  return true;
}
