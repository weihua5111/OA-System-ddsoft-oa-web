// 20261114-chenweihua：寻源比价数据层（RFQ 询价 → 供应商报价 → 比价矩阵 → 定标与份额分配）。
// 依赖：vue、demo/store(pushToast/db)、demo/data(伙伴主档)。被依赖：sourcing 演示页。
// 约束：一笔 RFQ 的定标份额合计必须为 100%；同一伙伴对同一 RFQ 只能有一条有效报价；
//       目标价与中标价的差额即「可量化节约」，比价口径统一在本模块，页面不得自算。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型
// ============================================================

/** 询价单状态：草稿 → 报价中 → 定标中 → 已定标（可取消 / 过期） */
export type RfqStatus = 'draft' | 'quoting' | 'evaluating' | 'awarded' | 'cancelled' | 'expired';
/** 寻源策略：单一来源 / 双源 / 多源 */
export type RfqStrategy = 'single' | 'dual' | 'multi';
/** 报价状态 */
export type QuoteStatus = 'quoted' | 'shortlisted' | 'awarded' | 'rejected' | 'expired';

export interface RfqItem {
  id: string;
  product: string;
  sku: string;
  /** 需求量 */
  qty: number;
  unit: string;
  /** 目标单价（元/件） */
  targetPrice: number;
}

export interface Rfq {
  id: string;
  rfqNo: string;
  title: string;
  /** 采购品类 */
  category: string;
  items: RfqItem[];
  status: RfqStatus;
  strategy: RfqStrategy;
  /** 邀请供应商数 */
  invitedCount: number;
  /** 截止时间 */
  deadline: string;
  createdAt: string;
  /** 采购员 */
  buyer: string;
  /** 预估总金额（万元） */
  estAmount: number;
  remark: string;
}

export interface QuoteLine {
  itemId: string;
  /** 报价单价（元/件） */
  price: number;
}

export interface RfqQuote {
  id: string;
  rfqId: string;
  partnerId: string;
  quotedAt: string;
  lines: QuoteLine[];
  /** 税率（0-1） */
  taxRate: number;
  /** 交期（天） */
  leadDays: number;
  /** 付款条件：如 月结60 */
  paymentTerm: string;
  /** 报价有效期 */
  validUntil: string;
  status: QuoteStatus;
  /** 综合评分（0-100），价格 / 交期 / 商务各占权重 */
  score: number;
  note: string;
}

export interface Award {
  id: string;
  rfqId: string;
  partnerId: string;
  /** 授标份额（0-1），同一 RFQ 合计必须为 1 */
  share: number;
  /** 授标金额（万元） */
  amount: number;
  /** 定标理由 */
  reason: string;
  awardedBy: string;
  awardedAt: string;
}

// ============================================================
// 字典
// ============================================================

export const rfqStatusLabel: Record<RfqStatus, string> = {
  draft: '草稿',
  quoting: '报价中',
  evaluating: '定标中',
  awarded: '已定标',
  cancelled: '已取消',
  expired: '已过期'
};

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  quoted: '已报价',
  shortlisted: '入围',
  awarded: '已授标',
  rejected: '已淘汰',
  expired: '报价过期'
};

export const rfqStrategyLabel: Record<RfqStrategy, string> = {
  single: '单一来源',
  dual: '双源供应',
  multi: '多源竞争'
};

export const categoryLabel: Record<string, string> = {
  raw: '原材料',
  component: '零部件',
  packaging: '包装耗材',
  equipment: '设备与工装',
  service: '服务外包',
  logistics: '物流仓储'
};

/** 综合评分权重：价格 60 / 交期 25 / 商务条款 15（唯一来源，页面不得另设） */
export const SCORE_WEIGHT = { price: 0.6, lead: 0.25, term: 0.15 };

/** 报价有效期短于该天数即视为过期 */
export const QUOTE_VALID_DAYS = 30;

// ============================================================
// 种子数据
// ============================================================

function pad(n: number, len = 3): string {
  return String(n).padStart(len, '0');
}
function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const rfqRaw: {
  id: string;
  title: string;
  category: keyof typeof categoryLabel;
  qty: number;
  targetPrice: number;
  status: RfqStatus;
  strategy: RfqStrategy;
  invited: number;
  deadline: number;
  buyer: string;
  remark: string;
}[] = [
  {
    id: 'rfq001',
    title: '2026 Q4 精密轴承组件框架采购',
    category: 'component',
    qty: 120000,
    targetPrice: 4.55,
    status: 'awarded',
    strategy: 'dual',
    invited: 6,
    deadline: -48,
    buyer: '采购部·周敏',
    remark: '双源：主力 70%，备供 30%，避免断供'
  },
  {
    id: 'rfq002',
    title: '复合材料板年度用量招标',
    category: 'raw',
    qty: 86000,
    targetPrice: 2.68,
    status: 'awarded',
    strategy: 'multi',
    invited: 8,
    deadline: -36,
    buyer: '采购部·周敏',
    remark: '三源竞争，按产能与交付能力分配'
  },
  {
    id: 'rfq003',
    title: '包装耗材季度补充询价',
    category: 'packaging',
    qty: 240000,
    targetPrice: 1.25,
    status: 'evaluating',
    strategy: 'multi',
    invited: 5,
    deadline: 2,
    buyer: '采购部·林川',
    remark: '需比价后本周内定标'
  },
  {
    id: 'rfq004',
    title: '储能电芯 2027 年度框架',
    category: 'component',
    qty: 46000,
    targetPrice: 13.8,
    status: 'quoting',
    strategy: 'dual',
    invited: 4,
    deadline: 9,
    buyer: '采购部·林川',
    remark: '含年度价格调整条款'
  },
  {
    id: 'rfq005',
    title: '产线工装设备采购',
    category: 'equipment',
    qty: 12,
    targetPrice: 385000,
    status: 'quoting',
    strategy: 'single',
    invited: 3,
    deadline: 14,
    buyer: '工程部·赵宇',
    remark: '单一来源：原厂专利配套'
  },
  {
    id: 'rfq006',
    title: '干线运输服务年度招标',
    category: 'logistics',
    qty: 1,
    targetPrice: 920000,
    status: 'awarded',
    strategy: 'multi',
    invited: 7,
    deadline: -72,
    buyer: '行政部·钱进',
    remark: '按线路分包'
  },
  {
    id: 'rfq007',
    title: '仓储外包服务比价',
    category: 'service',
    qty: 1,
    targetPrice: 680000,
    status: 'expired',
    strategy: 'single',
    invited: 2,
    deadline: -9,
    buyer: '行政部·钱进',
    remark: '两家均未在截止前报价，需重开'
  },
  {
    id: 'rfq008',
    title: '终端整机组装外协招标',
    category: 'service',
    qty: 64000,
    targetPrice: 5.2,
    status: 'draft',
    strategy: 'multi',
    invited: 0,
    deadline: 21,
    buyer: '渠道部·孙涛',
    remark: '待补充工艺协议'
  },
  {
    id: 'rfq009',
    title: '生物制剂原料紧急补采',
    category: 'raw',
    qty: 4200,
    targetPrice: 43.6,
    status: 'quoting',
    strategy: 'single',
    invited: 2,
    deadline: 4,
    buyer: '采购部·周敏',
    remark: '产能缺口紧急补采'
  },
  {
    id: 'rfq010',
    title: '化工原料半年度锁价',
    category: 'raw',
    qty: 26000,
    targetPrice: 16.2,
    status: 'cancelled',
    strategy: 'dual',
    invited: 4,
    deadline: -20,
    buyer: '采购部·林川',
    remark: '供应商停产，询价作废'
  }
];

export const rfqSeed: Rfq[] = rfqRaw.map((r, i) => ({
  id: r.id,
  rfqNo: `RFQ2026${pad(i + 1, 4)}`,
  title: r.title,
  category: r.category,
  items: [
    {
      id: `${r.id}i1`,
      product: r.title.replace(/^(.*?)(年度|季度|框架|招标|询价|比价|补采|锁价).*$/, '$1').trim() || '物料',
      sku: `SKU-${pad(i + 1, 4)}`,
      qty: r.qty,
      unit: r.qty > 1000 ? '件' : '项',
      targetPrice: r.targetPrice
    }
  ],
  status: r.status,
  strategy: r.strategy,
  invitedCount: r.invited,
  deadline: dateOffset(r.deadline),
  createdAt: dateOffset(r.deadline - 15),
  buyer: r.buyer,
  estAmount: Number(((r.qty * r.targetPrice) / 10000).toFixed(2)),
  remark: r.remark
}));

export const quoteSeed: RfqQuote[] = [
  // rfq001 已定标：两家入围，主力 70%
  {
    id: 'q001',
    rfqId: 'rfq001',
    partnerId: 'p001',
    quotedAt: dateOffset(-52),
    lines: [{ itemId: 'rfq001i1', price: 4.32 }],
    taxRate: 0.13,
    leadDays: 18,
    paymentTerm: '月结60',
    validUntil: dateOffset(-22),
    status: 'awarded',
    score: 94.5,
    note: '含税价优于目标价，产能可满足 70% 份额'
  },
  {
    id: 'q002',
    rfqId: 'rfq001',
    partnerId: 'p003',
    quotedAt: dateOffset(-51),
    lines: [{ itemId: 'rfq001i1', price: 4.41 }],
    taxRate: 0.13,
    leadDays: 21,
    paymentTerm: '月结45',
    validUntil: dateOffset(-21),
    status: 'awarded',
    score: 90.2,
    note: '作为备供，接受 30% 份额'
  },
  {
    id: 'q003',
    rfqId: 'rfq001',
    partnerId: 'p012',
    quotedAt: dateOffset(-53),
    lines: [{ itemId: 'rfq001i1', price: 4.68 }],
    taxRate: 0.13,
    leadDays: 26,
    paymentTerm: '月结30',
    validUntil: dateOffset(-23),
    status: 'rejected',
    score: 78.4,
    note: '价格高于目标价且交期偏长'
  },
  {
    id: 'q004',
    rfqId: 'rfq001',
    partnerId: 'p002',
    quotedAt: dateOffset(-50),
    lines: [{ itemId: 'rfq001i1', price: 4.55 }],
    taxRate: 0.13,
    leadDays: 22,
    paymentTerm: '月结60',
    validUntil: dateOffset(-20),
    status: 'rejected',
    score: 82.1,
    note: '价格持平，无成本优势'
  },
  // rfq002 已定标：三源
  {
    id: 'q005',
    rfqId: 'rfq002',
    partnerId: 'p003',
    quotedAt: dateOffset(-40),
    lines: [{ itemId: 'rfq002i1', price: 2.59 }],
    taxRate: 0.13,
    leadDays: 15,
    paymentTerm: '月结60',
    validUntil: dateOffset(-10),
    status: 'awarded',
    score: 96.3,
    note: '材料自产，成本最优'
  },
  {
    id: 'q006',
    rfqId: 'rfq002',
    partnerId: 'p011',
    quotedAt: dateOffset(-39),
    lines: [{ itemId: 'rfq002i1', price: 2.64 }],
    taxRate: 0.13,
    leadDays: 20,
    paymentTerm: '月结60',
    validUntil: dateOffset(-9),
    status: 'awarded',
    score: 91.7,
    note: '产能可承接 40%'
  },
  {
    id: 'q007',
    rfqId: 'rfq002',
    partnerId: 'p010',
    quotedAt: dateOffset(-38),
    lines: [{ itemId: 'rfq002i1', price: 2.72 }],
    taxRate: 0.13,
    leadDays: 24,
    paymentTerm: '月结30',
    validUntil: dateOffset(-8),
    status: 'awarded',
    score: 85.4,
    note: '承接剩余份额，保交付'
  },
  {
    id: 'q008',
    rfqId: 'rfq002',
    partnerId: 'p019',
    quotedAt: dateOffset(-41),
    lines: [{ itemId: 'rfq002i1', price: 2.81 }],
    taxRate: 0.13,
    leadDays: 28,
    paymentTerm: '月结30',
    validUntil: dateOffset(-11),
    status: 'rejected',
    score: 72.8,
    note: '报价偏高'
  },
  // rfq003 定标中
  {
    id: 'q009',
    rfqId: 'rfq003',
    partnerId: 'p019',
    quotedAt: dateOffset(-4),
    lines: [{ itemId: 'rfq003i1', price: 1.18 }],
    taxRate: 0.13,
    leadDays: 12,
    paymentTerm: '月结30',
    validUntil: dateOffset(26),
    status: 'shortlisted',
    score: 93.1,
    note: '价格最优'
  },
  {
    id: 'q010',
    rfqId: 'rfq003',
    partnerId: 'p013',
    quotedAt: dateOffset(-3),
    lines: [{ itemId: 'rfq003i1', price: 1.21 }],
    taxRate: 0.13,
    leadDays: 14,
    paymentTerm: '月结45',
    validUntil: dateOffset(27),
    status: 'shortlisted',
    score: 89.6,
    note: '交期稳定'
  },
  {
    id: 'q011',
    rfqId: 'rfq003',
    partnerId: 'p014',
    quotedAt: dateOffset(-2),
    lines: [{ itemId: 'rfq003i1', price: 1.26 }],
    taxRate: 0.13,
    leadDays: 16,
    paymentTerm: '月结30',
    validUntil: dateOffset(28),
    status: 'quoted',
    score: 81.2,
    note: '待比价'
  },
  // rfq004 报价中
  {
    id: 'q012',
    rfqId: 'rfq004',
    partnerId: 'p012',
    quotedAt: dateOffset(-2),
    lines: [{ itemId: 'rfq004i1', price: 13.55 }],
    taxRate: 0.13,
    leadDays: 30,
    paymentTerm: '月结60',
    validUntil: dateOffset(28),
    status: 'quoted',
    score: 88.4,
    note: '含年度价格保护'
  },
  {
    id: 'q013',
    rfqId: 'rfq004',
    partnerId: 'p016',
    quotedAt: dateOffset(-1),
    lines: [{ itemId: 'rfq004i1', price: 13.98 }],
    taxRate: 0.13,
    leadDays: 25,
    paymentTerm: '月结45',
    validUntil: dateOffset(29),
    status: 'quoted',
    score: 84.9,
    note: '交期较短'
  },
  // rfq005 报价中
  {
    id: 'q014',
    rfqId: 'rfq005',
    partnerId: 'p015',
    quotedAt: dateOffset(-1),
    lines: [{ itemId: 'rfq005i1', price: 372000 }],
    taxRate: 0.13,
    leadDays: 90,
    paymentTerm: '预付30',
    validUntil: dateOffset(29),
    status: 'quoted',
    score: 90.8,
    note: '原厂方案，含安装调试'
  },
  // rfq006 已定标
  {
    id: 'q015',
    rfqId: 'rfq006',
    partnerId: 'p004',
    quotedAt: dateOffset(-80),
    lines: [{ itemId: 'rfq006i1', price: 895000 }],
    taxRate: 0.09,
    leadDays: 5,
    paymentTerm: '月结30',
    validUntil: dateOffset(-50),
    status: 'awarded',
    score: 92.7,
    note: '干线网络覆盖最优'
  },
  {
    id: 'q016',
    rfqId: 'rfq006',
    partnerId: 'p016',
    quotedAt: dateOffset(-79),
    lines: [{ itemId: 'rfq006i1', price: 862000 }],
    taxRate: 0.09,
    leadDays: 8,
    paymentTerm: '月结30',
    validUntil: dateOffset(-49),
    status: 'awarded',
    score: 91.2,
    note: '仓储到干线一体化'
  },
  {
    id: 'q017',
    rfqId: 'rfq006',
    partnerId: 'p021',
    quotedAt: dateOffset(-78),
    lines: [{ itemId: 'rfq006i1', price: 839000 }],
    taxRate: 0.09,
    leadDays: 12,
    paymentTerm: '预付30',
    validUntil: dateOffset(-48),
    status: 'rejected',
    score: 76.5,
    note: '预付比例不接受'
  },
  // rfq007 过期（无报价）
  {
    id: 'q018',
    rfqId: 'rfq007',
    partnerId: 'p016',
    quotedAt: dateOffset(-14),
    lines: [{ itemId: 'rfq007i1', price: 642000 }],
    taxRate: 0.06,
    leadDays: 7,
    paymentTerm: '月结30',
    validUntil: dateOffset(-4),
    status: 'expired',
    score: 79.3,
    note: '逾期报价，询价单已过期'
  },
  // rfq009 紧急补采
  {
    id: 'q019',
    rfqId: 'rfq009',
    partnerId: 'p011',
    quotedAt: dateOffset(-1),
    lines: [{ itemId: 'rfq009i1', price: 42.9 }],
    taxRate: 0.13,
    leadDays: 10,
    paymentTerm: '预付100',
    validUntil: dateOffset(29),
    status: 'quoted',
    score: 86.6,
    note: '需预付，应急采购'
  },
  {
    id: 'q020',
    rfqId: 'rfq009',
    partnerId: 'p014',
    quotedAt: dateOffset(-1),
    lines: [{ itemId: 'rfq009i1', price: 44.1 }],
    taxRate: 0.13,
    leadDays: 14,
    paymentTerm: '月结30',
    validUntil: dateOffset(29),
    status: 'quoted',
    score: 83.4,
    note: '账期更优'
  },
  // rfq010 已取消（仍有报价记录）
  {
    id: 'q021',
    rfqId: 'rfq010',
    partnerId: 'p006',
    quotedAt: dateOffset(-26),
    lines: [{ itemId: 'rfq010i1', price: 15.8 }],
    taxRate: 0.13,
    leadDays: 20,
    paymentTerm: '月结30',
    validUntil: dateOffset(4),
    status: 'rejected',
    score: 80.2,
    note: '询价单已取消'
  },
  {
    id: 'q022',
    rfqId: 'rfq010',
    partnerId: 'p018',
    quotedAt: dateOffset(-25),
    lines: [{ itemId: 'rfq010i1', price: 16.05 }],
    taxRate: 0.13,
    leadDays: 22,
    paymentTerm: '月结45',
    validUntil: dateOffset(5),
    status: 'rejected',
    score: 78.9,
    note: '询价单已取消'
  },
  // rfq008 草稿（尚无报价）
  {
    id: 'q023',
    rfqId: 'rfq008',
    partnerId: 'p007',
    quotedAt: dateOffset(0),
    lines: [{ itemId: 'rfq008i1', price: 5.12 }],
    taxRate: 0.13,
    leadDays: 15,
    paymentTerm: '月结30',
    validUntil: dateOffset(30),
    status: 'quoted',
    score: 87.1,
    note: '试报价，尚未正式邀请'
  },
  {
    id: 'q024',
    rfqId: 'rfq002',
    partnerId: 'p011',
    quotedAt: dateOffset(-39),
    lines: [{ itemId: 'rfq002i1', price: 2.59 }],
    taxRate: 0.13,
    leadDays: 20,
    paymentTerm: '月结60',
    validUntil: dateOffset(-9),
    status: 'awarded',
    score: 93.6,
    note: '补充报价（同伙伴多条记录，用于展示同伙伴去重校验）'
  }
];

export const awardSeed: Award[] = [
  {
    id: 'aw001',
    rfqId: 'rfq001',
    partnerId: 'p001',
    share: 0.7,
    amount: 36.29,
    reason: '价格与交期综合最优，产能可承接 70% 份额',
    awardedBy: '采购总监·何静',
    awardedAt: dateOffset(-46)
  },
  {
    id: 'aw002',
    rfqId: 'rfq001',
    partnerId: 'p003',
    share: 0.3,
    amount: 15.88,
    reason: '作为备供锁定 30%，保障断供风险',
    awardedBy: '采购总监·何静',
    awardedAt: dateOffset(-46)
  },
  {
    id: 'aw003',
    rfqId: 'rfq002',
    partnerId: 'p003',
    share: 0.5,
    amount: 11.14,
    reason: '材料自产成本最优，主力供应',
    awardedBy: '采购总监·何静',
    awardedAt: dateOffset(-34)
  },
  {
    id: 'aw004',
    rfqId: 'rfq002',
    partnerId: 'p011',
    share: 0.3,
    amount: 6.81,
    reason: '产能充足，承接 30%',
    awardedBy: '采购总监·何静',
    awardedAt: dateOffset(-34)
  },
  {
    id: 'aw005',
    rfqId: 'rfq002',
    partnerId: 'p010',
    share: 0.2,
    amount: 4.68,
    reason: '保交付，承接剩余份额',
    awardedBy: '采购总监·何静',
    awardedAt: dateOffset(-34)
  },
  {
    id: 'aw006',
    rfqId: 'rfq006',
    partnerId: 'p004',
    share: 0.6,
    amount: 53.7,
    reason: '干线网络覆盖最优，主力承运',
    awardedBy: '行政总监·钱进',
    awardedAt: dateOffset(-70)
  },
  {
    id: 'aw007',
    rfqId: 'rfq006',
    partnerId: 'p016',
    share: 0.4,
    amount: 34.48,
    reason: '仓配一体，承接 40%',
    awardedBy: '行政总监·钱进',
    awardedAt: dateOffset(-70)
  }
];

// ============================================================
// 状态与动作
// ============================================================

export const sdb = reactive({
  rfqs: rfqSeed.map(r => ({ ...r, items: r.items.map(i => ({ ...i })) })) as Rfq[],
  quotes: quoteSeed.map(q => ({ ...q, lines: q.lines.map(l => ({ ...l })) })) as RfqQuote[],
  awards: awardSeed.map(a => ({ ...a })) as Award[]
});

const sourcingSeedSnapshot = {
  rfqs: rfqSeed,
  quotes: quoteSeed,
  awards: awardSeed
};

export function resetSourcing(): void {
  sdb.rfqs = sourcingSeedSnapshot.rfqs.map(r => ({ ...r, items: r.items.map(i => ({ ...i })) }));
  sdb.quotes = sourcingSeedSnapshot.quotes.map(q => ({ ...q, lines: q.lines.map(l => ({ ...l })) }));
  sdb.awards = sourcingSeedSnapshot.awards.map(a => ({ ...a }));
}

let seq = 9000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

// ============================================================
// 派生口径（比价矩阵与指标卡统一用这里的函数，页面不得自算）
// ============================================================

/** 某条报价的总价（万元，未税） */
export function quoteTotalAmount(quote: RfqQuote): number {
  const rfq = sdb.rfqs.find(r => r.id === quote.rfqId);
  if (!rfq) return 0;
  const sum = rfq.items.reduce((s, item) => {
    const line = quote.lines.find(l => l.itemId === item.id);
    return s + (line ? line.price * item.qty : 0);
  }, 0);
  return Number((sum / 10000).toFixed(2));
}

/** 某条报价相对目标价的节约额（万元，正数=节约） */
export function quoteSavingAmount(quote: RfqQuote): number {
  const rfq = sdb.rfqs.find(r => r.id === quote.rfqId);
  if (!rfq) return 0;
  const target = rfq.items.reduce((s, item) => s + item.targetPrice * item.qty, 0) / 10000;
  return Number((target - quoteTotalAmount(quote)).toFixed(2));
}

/** 综合评分：价格 60% + 交期 25% + 账期 15%，同 RFQ 内相对最优者为 100 分 */
export function scoreQuotes(rfqId: string): void {
  const quotes = sdb.quotes.filter(q => q.rfqId === rfqId && q.status !== 'rejected' && q.status !== 'expired');
  if (!quotes.length) return;
  const amounts = quotes.map(q => quoteTotalAmount(q));
  const leads = quotes.map(q => q.leadDays);
  const minAmount = Math.min(...amounts);
  const minLead = Math.min(...leads);
  const maxTerm = Math.max(...quotes.map(q => termDays(q.paymentTerm)));
  quotes.forEach(q => {
    const amount = quoteTotalAmount(q);
    let priceScore = 100;
    if (minAmount > 0 && amount > 0) {
      priceScore = amount === minAmount ? 100 : (minAmount / amount) * 100;
    }
    const leadScore = minLead > 0 ? (minLead / q.leadDays) * 100 : 100;
    const termScore = maxTerm > 0 ? (termDays(q.paymentTerm) / maxTerm) * 100 : 100;
    q.score = Number(
      (priceScore * SCORE_WEIGHT.price + leadScore * SCORE_WEIGHT.lead + termScore * SCORE_WEIGHT.term).toFixed(1)
    );
  });
}

/** 账期天数解析：月结60 / 预付30 / 预付100 / 货到付款 */
export function termDays(term: string): number {
  const num = Number(term.match(/\d+/)?.[0] ?? 0);
  if (term.includes('预付')) return num;
  if (term.includes('货到')) return 0;
  return num;
}

/** 某 RFQ 的报价统计：已报价 / 邀请数 / 响应率 */
export function quoteResponseRate(rfqId: string): number {
  const rfq = sdb.rfqs.find(r => r.id === rfqId);
  if (!rfq || rfq.invitedCount <= 0) return 0;
  const quotedPartners = new Set(sdb.quotes.filter(q => q.rfqId === rfqId).map(q => q.partnerId));
  return Number((quotedPartners.size / rfq.invitedCount).toFixed(4));
}

/** 某 RFQ 的定标份额合计（用于校验） */
export function awardedShare(rfqId: string): number {
  return Number(
    sdb.awards
      .filter(a => a.rfqId === rfqId)
      .reduce((s, a) => s + a.share, 0)
      .toFixed(4)
  );
}

/** 寻源域指标：询价数 / 平均响应率 / 已定标节约额 / 平均定标周期（天） */
export function sourcingMetrics(): {
  rfqCount: number;
  avgResponse: number;
  savedAmount: number;
  avgAwardDays: number;
  awardedCount: number;
} {
  const rfqCount = sdb.rfqs.length;
  const responded = sdb.rfqs.filter(r => r.invitedCount > 0).map(r => quoteResponseRate(r.id));
  const avgResponse = responded.length
    ? Number((responded.reduce((s, v) => s + v, 0) / responded.length).toFixed(4))
    : 0;
  const savedAmount = Number(
    sdb.awards
      .reduce((s, a) => {
        const quote = sdb.quotes.find(q => q.rfqId === a.rfqId && q.partnerId === a.partnerId);
        const save = quote ? quoteSavingAmount(quote) : 0;
        return s + save * a.share;
      }, 0)
      .toFixed(2)
  );
  const cycles = sdb.awards
    .map(a => {
      const rfq = sdb.rfqs.find(r => r.id === a.rfqId);
      if (!rfq) return 0;
      return Math.round((new Date(a.awardedAt).getTime() - new Date(rfq.createdAt).getTime()) / 86400000);
    })
    .filter(v => v > 0);
  const avgAwardDays = cycles.length ? Math.round(cycles.reduce((s, v) => s + v, 0) / cycles.length) : 0;
  return {
    rfqCount,
    avgResponse,
    savedAmount,
    avgAwardDays,
    awardedCount: sdb.awards.length
  };
}

// ============================================================
// 动作
// ============================================================

/** 新建询价单：草稿态，金额按目标价估算 */
export async function createRfq(input: {
  title: string;
  category: string;
  qty: number;
  targetPrice: number;
  strategy: RfqStrategy;
  deadline: string;
  buyer: string;
  remark: string;
}): Promise<void> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  if (!input.title.trim()) {
    pushToast('warning', '请填写询价单标题');
    return;
  }
  if (!input.deadline.trim()) {
    pushToast('warning', '请填写报价截止日期');
    return;
  }
  if (input.qty <= 0 || input.targetPrice <= 0) {
    pushToast('warning', '需求量与目标单价必须大于 0');
    return;
  }
  const id = nextId('rfq');
  sdb.rfqs.unshift({
    id,
    rfqNo: `RFQ2026${id.slice(-3)}`,
    title: input.title.trim(),
    category: input.category,
    items: [
      {
        id: `${id}i1`,
        product: input.title.trim(),
        sku: `SKU-${id.slice(-3)}`,
        qty: input.qty,
        unit: input.qty > 1000 ? '件' : '项',
        targetPrice: input.targetPrice
      }
    ],
    status: 'draft',
    strategy: input.strategy,
    invitedCount: 0,
    deadline: input.deadline,
    createdAt: new Date().toISOString().slice(0, 10),
    buyer: input.buyer.trim() || '采购部·周敏',
    estAmount: Number(((input.qty * input.targetPrice) / 10000).toFixed(2)),
    remark: input.remark.trim()
  });
  pushToast('success', '询价单已创建（草稿），邀请供应商后进入报价中');
}

/** 邀请供应商：RFQ 进入报价中 */
export async function inviteSuppliers(rfqId: string, partnerIds: string[]): Promise<void> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const rfq = sdb.rfqs.find(r => r.id === rfqId);
  if (!rfq) return;
  if (!partnerIds.length) {
    pushToast('warning', '请至少选择一家供应商');
    return;
  }
  rfq.invitedCount = partnerIds.length;
  rfq.status = 'quoting';
  pushToast('success', `已向 ${partnerIds.length} 家供应商发出询价（${partnerIds.map(partnerName).join('、')}）`);
}

/** 提交报价：同 RFQ 同一伙伴只能有一条有效报价，重复提交覆盖原报价 */
export async function submitQuote(
  rfqId: string,
  input: { partnerId: string; price: number; taxRate: number; leadDays: number; paymentTerm: string; note: string }
): Promise<void> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const rfq = sdb.rfqs.find(r => r.id === rfqId);
  if (!rfq) return;
  if (!input.partnerId) {
    pushToast('warning', '请选择报价供应商');
    return;
  }
  if (input.price <= 0) {
    pushToast('warning', '报价单价必须大于 0');
    return;
  }
  if (input.leadDays <= 0) {
    pushToast('warning', '交期必须大于 0 天');
    return;
  }
  const exist = sdb.quotes.find(q => q.rfqId === rfqId && q.partnerId === input.partnerId && q.status !== 'rejected');
  if (exist) {
    exist.lines = rfq.items.map(i => ({ itemId: i.id, price: input.price }));
    exist.taxRate = input.taxRate;
    exist.leadDays = input.leadDays;
    exist.paymentTerm = input.paymentTerm;
    exist.quotedAt = new Date().toISOString().slice(0, 10);
    exist.validUntil = new Date(Date.now() + QUOTE_VALID_DAYS * 86400000).toISOString().slice(0, 10);
    exist.status = 'quoted';
    exist.note = input.note;
  } else {
    sdb.quotes.unshift({
      id: nextId('q'),
      rfqId,
      partnerId: input.partnerId,
      quotedAt: new Date().toISOString().slice(0, 10),
      lines: rfq.items.map(i => ({ itemId: i.id, price: input.price })),
      taxRate: input.taxRate,
      leadDays: input.leadDays,
      paymentTerm: input.paymentTerm,
      validUntil: new Date(Date.now() + QUOTE_VALID_DAYS * 86400000).toISOString().slice(0, 10),
      status: 'quoted',
      score: 0,
      note: input.note
    });
  }
  scoreQuotes(rfqId);
  pushToast('success', '报价已提交，比价矩阵已刷新');
}

/** 入围 / 淘汰 */
export async function setQuoteShortlist(quoteId: string, shortlisted: boolean): Promise<void> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const q = sdb.quotes.find(x => x.id === quoteId);
  if (!q) return;
  q.status = shortlisted ? 'shortlisted' : 'rejected';
  pushToast(shortlisted ? 'success' : 'warning', shortlisted ? '已入围比价' : '已淘汰该报价');
}

/**
 * 定标：份额合计必须为 100%，否则拒绝（多源/双源要一次定完）。
 * 校验下沉数据层，页面绕过也一样拦得住。
 */
export async function awardRfq(
  rfqId: string,
  inputs: { partnerId: string; share: number; reason: string }[]
): Promise<void> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const rfq = sdb.rfqs.find(r => r.id === rfqId);
  if (!rfq) return;
  if (!inputs.length) {
    pushToast('warning', '请选择授标对象');
    return;
  }
  const total = Number(inputs.reduce((s, i) => s + i.share, 0).toFixed(4));
  if (Math.abs(total - 1) > 0.0001) {
    pushToast('error', `授标份额合计为 ${(total * 100).toFixed(1)}%，必须等于 100%`);
    return;
  }
  if (inputs.some(i => !i.reason.trim())) {
    pushToast('warning', '每个授标对象都必须填写定标理由');
    return;
  }
  const now = new Date().toISOString().slice(0, 10);
  for (let i = sdb.awards.length - 1; i >= 0; i -= 1) {
    if (sdb.awards[i].rfqId === rfqId) sdb.awards.splice(i, 1);
  }
  inputs.forEach(i => {
    const quote = sdb.quotes.find(q => q.rfqId === rfqId && q.partnerId === i.partnerId);
    const amount = quote ? Number((quoteTotalAmount(quote) * i.share).toFixed(2)) : 0;
    sdb.awards.push({
      id: nextId('aw'),
      rfqId,
      partnerId: i.partnerId,
      share: i.share,
      amount,
      reason: i.reason.trim(),
      awardedBy: '采购总监·何静',
      awardedAt: now
    });
    if (quote) quote.status = 'awarded';
  });
  sdb.quotes
    .filter(q => q.rfqId === rfqId && q.status !== 'awarded')
    .forEach(q => {
      q.status = 'rejected';
    });
  rfq.status = 'awarded';
  pushToast('success', `「${rfq.title}」定标完成，共 ${inputs.length} 家授标`);
}

/** 取消询价单 */
export async function cancelRfq(rfqId: string, reason: string): Promise<void> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const rfq = sdb.rfqs.find(r => r.id === rfqId);
  if (!rfq) return;
  if (rfq.status === 'awarded') {
    pushToast('warning', '已定标的询价单不能直接取消，请先撤标');
    return;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写取消原因');
    return;
  }
  rfq.status = 'cancelled';
  rfq.remark = `${rfq.remark}｜取消原因：${reason.trim()}`;
  pushToast('warning', '询价单已取消');
}
