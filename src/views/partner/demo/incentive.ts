// 20261114-chenweihua：伙伴激励与渠道数据层（统一激励台账 / 计提基准 sell-in·sell-out / SPIF·Ship&Debit / 价格保护 / 渠道库存与 POS 导入 / 联合营销 TCMA / 免登录报备与归因）。
// 依赖：vue、demo/store(pushToast)、demo/mode(demoMode)、demo/source(resourceOf)、service/api/partner。被依赖：incentive/price-protection/channel-stock/marketing 四个演示页。
// 约束：所有激励项目共用同一批交易（incentiveTxns）一次计提，禁止各项目自带交易口径；演示态本地可撤销，后台态走 /partner/<resource>。
import { reactive } from 'vue';
import { pushToast } from './store';
import { backendWrite } from './source';
import { gdb } from './governance';

// ============================================================
// 类型
// ============================================================

/** 激励项目类型：返利 / 营销基金 / 单笔激励 / 发货扣款 / 价格保护 */
export type IncentiveType = 'rebate' | 'mdf' | 'spif' | 'ship_debit' | 'price_protection';
/** 计提基准：sell_in=按进货 / sell_out=按终端动销 */
export type BaseType = 'sell_in' | 'sell_out';
/** 计算方式：按额 / 按量 / 阶梯 / 达成率 */
export type CalcType = 'amount' | 'qty' | 'tier' | 'achievement';

export interface IncentivePolicy {
  id: string;
  type: IncentiveType;
  name: string;
  /** 适用伙伴范围：all / 指定层级（tierCode 逗号分隔） */
  partnerScope: string;
  /** 计提基准 */
  baseType: BaseType;
  calcType: CalcType;
  /** 门槛值：金额（万元）或数量 */
  threshold: number;
  /** 比例（0-1） */
  rate: number;
  /** 阶梯分层加成比例（0-1），按全基数计提；0 表示无加成 */
  tierBonusRate: number;
  /** 加成适用分层码（逗号分隔），空表示全员不加成 */
  bonusTierScope: string;
  /** 周期：2026-Q3 / 2026-08 等 */
  period: string;
  status: 'draft' | 'active' | 'paused' | 'expired';
  /** 预算（万元） */
  budget: number;
  desc: string;
}

export interface IncentiveTxn {
  id: string;
  partnerId: string;
  /** 交易类型：sell_in / sell_out / invoice */
  txnType: BaseType | 'invoice';
  period: string;
  product: string;
  qty: number;
  /** 交易金额（万元） */
  amount: number;
  sourceDoc: string;
  txnDate: string;
}

export interface IncentiveAccrual {
  id: string;
  policyId: string;
  partnerId: string;
  period: string;
  /** 计提基数（万元） */
  baseAmount: number;
  /** 计提金额（万元） */
  accrualAmount: number;
  payoutStatus: 'accrued' | 'confirmed' | 'paid' | 'deducted';
  payoutType: 'deduct' | 'cash';
  calcTime: string;
  /** 命中说明（可解释：哪笔交易命中哪条政策） */
  hitNote: string;
}

export interface PriceProtection {
  id: string;
  partnerId: string;
  period: string;
  sku: string;
  product: string;
  origPrice: number;
  newPrice: number;
  stockQty: number;
  /** 差额金额（万元） */
  diffAmount: number;
  protectFrom: string;
  protectTo: string;
  /** 适用库存范围：batch / sku / channel */
  stockScope: string;
  /** 申请原因：价格补偿必须有书面理由，便于审计追溯 */
  reason: string;
  status: 'draft' | 'submitted' | 'approved' | 'settled' | 'rejected';
  settleType: 'deduct' | 'cash';
  applicant: string;
  applyTime: string;
}

export interface StockSnapshot {
  id: string;
  partnerId: string;
  period: string;
  sku: string;
  product: string;
  qty: number;
  /** 库龄（天） */
  agedDays: number;
  /** 库存金额（万元） */
  value: number;
  channelLevel: string;
}

export interface PosImport {
  id: string;
  partnerId: string;
  period: string;
  fileName: string;
  totalRows: number;
  successRows: number;
  errorRows: number;
  status: 'pending' | 'parsed' | 'failed';
  importTime: string;
  parseNote: string;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  partnerId: string;
  type: 'tcma' | 'mdf_coop';
  budget: number;
  usedAmount: number;
  status: 'draft' | 'running' | 'settled' | 'closed';
  startDate: string;
  endDate: string;
  leads: number;
  conversion: number;
  owner: string;
}

export interface OffPortalDeal {
  id: string;
  partnerName: string;
  partnerId: string;
  contact: string;
  /** 客户名称：仅作展示，不参与归因额度分桶（改名不能重置归因额度） */
  customer: string;
  /** 不可变机会号（CRM 商机号）：归因额度按此分桶 */
  opportunityId: string;
  amount: number;
  source: 'email' | 'link' | 'im';
  submittedAt: string;
  status: 'submitted' | 'accepted' | 'rejected';
  /** 归因：sourced=伙伴带来 / influenced=伙伴协助 */
  attributionType: 'sourced' | 'influenced';
  attributionPercent: number;
  token: string;
}

/** 当前演示周期（页面统计口径统一取此周期，避免跨周期混算） */
export const CURRENT_PERIOD = '2026-Q3';

// ============================================================
// 字典
// ============================================================

export const incentiveTypeLabel: Record<IncentiveType, string> = {
  rebate: '阶梯返利',
  mdf: '市场发展基金',
  spif: '单笔激励 SPIF',
  ship_debit: '发货扣款 Ship&Debit',
  price_protection: '价格保护'
};

export const baseTypeLabel: Record<BaseType, string> = {
  sell_in: '按进货 sell-in',
  sell_out: '按动销 sell-through'
};

export const calcTypeLabel: Record<CalcType, string> = {
  amount: '按金额',
  qty: '按数量',
  tier: '按阶梯',
  achievement: '按达成率'
};

export const payoutStatusLabel: Record<IncentiveAccrual['payoutStatus'], string> = {
  accrued: '已计提',
  confirmed: '伙伴已确认',
  paid: '已付款',
  deducted: '已抵扣'
};

export const protectionStatusLabel: Record<PriceProtection['status'], string> = {
  draft: '草稿',
  submitted: '待审批',
  approved: '已批准',
  settled: '已兑付',
  rejected: '已驳回'
};

export const attributionLabel: Record<OffPortalDeal['attributionType'], string> = {
  sourced: '伙伴带来',
  influenced: '伙伴协助'
};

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

export const policySeed: IncentivePolicy[] = [
  {
    id: 'pol001',
    type: 'rebate',
    name: '2026 Q3 采购额阶梯返利',
    partnerScope: 'T1,T2',
    baseType: 'sell_in',
    calcType: 'tier',
    threshold: 200,
    rate: 0.02,
    tierBonusRate: 0.005,
    bonusTierScope: 'T1',
    period: '2026-Q3',
    status: 'active',
    budget: 320,
    desc: '季度采购额 ≥ 200 万的部分按 2% 计提；T1 战略伙伴额外按全基数追加 0.5% 战略加成'
  },
  {
    id: 'pol002',
    type: 'rebate',
    name: '动销返利（按终端出货）',
    partnerScope: 'T2,T3',
    baseType: 'sell_out',
    calcType: 'amount',
    threshold: 100,
    rate: 0.015,
    tierBonusRate: 0,
    bonusTierScope: '',
    period: '2026-Q3',
    status: 'active',
    budget: 180,
    desc: '基于经销商 POS 动销数据计提，防止压货；未导入动销数据不计提'
  },
  {
    id: 'pol003',
    type: 'mdf',
    name: '渠道市场发展基金',
    partnerScope: 'all',
    baseType: 'sell_in',
    calcType: 'amount',
    threshold: 0,
    rate: 0.03,
    tierBonusRate: 0,
    bonusTierScope: '',
    period: '2026-Q3',
    status: 'active',
    budget: 500,
    desc: '按进货额 3% 划拨渠道市场基金，用于联合营销活动与物料核销'
  },
  {
    id: 'pol004',
    type: 'spif',
    name: '新品推广单笔激励',
    partnerScope: 'all',
    baseType: 'sell_in',
    calcType: 'amount',
    threshold: 0,
    rate: 0.05,
    tierBonusRate: 0,
    bonusTierScope: '',
    period: '2026-Q3',
    status: 'active',
    budget: 90,
    desc: '活动期内单笔销售按 5% 即时返现，用于新品冲量，单笔上限 2 万'
  },
  {
    id: 'pol005',
    type: 'ship_debit',
    name: '大促备货发货扣款',
    partnerScope: 'T1,T2',
    baseType: 'sell_in',
    calcType: 'amount',
    threshold: 50,
    rate: 0.04,
    tierBonusRate: 0,
    bonusTierScope: '',
    period: '2026-Q3',
    status: 'active',
    budget: 120,
    desc: '发货即按授权价扣减 4%，期末清算补差'
  },
  {
    id: 'pol006',
    type: 'price_protection',
    name: '2026 Q3 官方降价价格保护',
    partnerScope: 'all',
    baseType: 'sell_in',
    calcType: 'amount',
    threshold: 0,
    rate: 1,
    tierBonusRate: 0,
    bonusTierScope: '',
    period: '2026-Q3',
    status: 'active',
    budget: 260,
    desc: '官方价下调 6%，保护期 2026-07-01 至 2026-09-30，按渠道库存差额补偿'
  }
];

const txnRaw: { pid: string; type: 'sell_in' | 'sell_out'; product: string; qty: number; amount: number }[] = [
  { pid: 'p001', type: 'sell_in', product: '精密轴承组件', qty: 12000, amount: 486 },
  { pid: 'p001', type: 'sell_out', product: '精密轴承组件', qty: 9400, amount: 372 },
  { pid: 'p003', type: 'sell_in', product: '复合材料板', qty: 8600, amount: 214 },
  { pid: 'p003', type: 'sell_out', product: '复合材料板', qty: 6100, amount: 158 },
  { pid: 'p011', type: 'sell_in', product: '生物制剂原料', qty: 4200, amount: 188 },
  { pid: 'p012', type: 'sell_in', product: '储能电芯', qty: 9800, amount: 152 },
  { pid: 'p013', type: 'sell_in', product: '车用结构件', qty: 5600, amount: 98 },
  { pid: 'p018', type: 'sell_in', product: '工程材料', qty: 3200, amount: 76 },
  { pid: 'p006', type: 'sell_in', product: '化工原料', qty: 2600, amount: 42 },
  { pid: 'p019', type: 'sell_in', product: '包装耗材', qty: 5100, amount: 26 },
  { pid: 'p007', type: 'sell_in', product: '终端整机', qty: 7400, amount: 132 },
  { pid: 'p008', type: 'sell_in', product: '终端整机', qty: 11200, amount: 245 },
  { pid: 'p008', type: 'sell_out', product: '终端整机', qty: 9600, amount: 208 },
  { pid: 'p010', type: 'sell_in', product: '配件包', qty: 5200, amount: 64 },
  { pid: 'p024', type: 'sell_in', product: '配件包', qty: 3100, amount: 38 },
  { pid: 'p009', type: 'sell_in', product: '行业解决方案', qty: 1200, amount: 52 },
  { pid: 'p004', type: 'sell_in', product: '干线运输服务', qty: 860, amount: 89 },
  { pid: 'p016', type: 'sell_in', product: '仓储外包服务', qty: 940, amount: 112 }
];

export const txnSeed: IncentiveTxn[] = txnRaw.map((r, i) => ({
  id: `txn${pad(i + 1, 4)}`,
  partnerId: r.pid,
  txnType: r.type,
  period: '2026-Q3',
  product: r.product,
  qty: r.qty,
  amount: r.amount,
  sourceDoc: `${r.type === 'sell_in' ? 'PO' : 'POS'}-2026Q3-${pad(i + 1, 4)}`,
  txnDate: dateOffset(-(i % 40) - 5)
}));

export const accrualSeed: IncentiveAccrual[] = [
  {
    id: 'acc001',
    policyId: 'pol001',
    partnerId: 'p001',
    period: '2026-Q3',
    baseAmount: 486,
    accrualAmount: 8.15,
    payoutStatus: 'confirmed',
    payoutType: 'deduct',
    calcTime: dateOffset(-6),
    hitNote: 'PO-2026Q3-0001 命中阶梯返利：门槛以上 286.00 万 × 2.00% + T1 全基数 486.00 万 × 0.50% 战略加成'
  },
  {
    id: 'acc002',
    policyId: 'pol001',
    partnerId: 'p003',
    period: '2026-Q3',
    baseAmount: 214,
    accrualAmount: 1.35,
    payoutStatus: 'accrued',
    payoutType: 'deduct',
    calcTime: dateOffset(-6),
    hitNote: 'PO-2026Q3-0003 命中阶梯返利：门槛以上 14.00 万 × 2.00% + T1 全基数 214.00 万 × 0.50% 战略加成'
  },
  {
    id: 'acc003',
    policyId: 'pol002',
    partnerId: 'p008',
    period: '2026-Q3',
    baseAmount: 208,
    accrualAmount: 3.12,
    payoutStatus: 'confirmed',
    payoutType: 'cash',
    calcTime: dateOffset(-4),
    hitNote: 'POS-2026Q3-0013 动销计提 1.5%，未使用进货额兜底'
  },
  {
    id: 'acc004',
    policyId: 'pol003',
    partnerId: 'p001',
    period: '2026-Q3',
    baseAmount: 486,
    accrualAmount: 14.58,
    payoutStatus: 'accrued',
    payoutType: 'cash',
    calcTime: dateOffset(-6),
    hitNote: 'MDF 按进货额 3% 划拨，专款专用'
  },
  {
    id: 'acc005',
    policyId: 'pol004',
    partnerId: 'p012',
    period: '2026-Q3',
    baseAmount: 152,
    accrualAmount: 7.6,
    payoutStatus: 'accrued',
    payoutType: 'cash',
    calcTime: dateOffset(-3),
    hitNote: '新品推广 SPIF 单笔 5%，单笔上限 2 万'
  },
  {
    id: 'acc006',
    policyId: 'pol005',
    partnerId: 'p008',
    period: '2026-Q3',
    baseAmount: 245,
    accrualAmount: 9.8,
    payoutStatus: 'accrued',
    payoutType: 'deduct',
    calcTime: dateOffset(-5),
    hitNote: '发货即扣 4%，期末清算补差'
  },
  // 20261114-chenweihua：p007 有 132 万进货交易却无计提行，门户默认身份查返利会空——按同一口径补齐 MDF 与 SPIF 命中
  {
    id: 'acc007',
    policyId: 'pol003',
    partnerId: 'p007',
    period: '2026-Q3',
    baseAmount: 132,
    accrualAmount: 3.96,
    payoutStatus: 'confirmed',
    payoutType: 'deduct',
    calcTime: dateOffset(-4),
    hitNote: 'PO-2026Q3-0011 MDF 按进货额 3% 划拨，专款专用联合营销'
  },
  {
    id: 'acc008',
    policyId: 'pol004',
    partnerId: 'p007',
    period: '2026-Q3',
    baseAmount: 132,
    accrualAmount: 6.6,
    payoutStatus: 'paid',
    payoutType: 'cash',
    calcTime: dateOffset(-3),
    hitNote: 'PO-2026Q3-0011 新品推广 SPIF 单笔 5%，已现金兑付'
  }
];

export const protectionSeed: PriceProtection[] = [
  {
    id: 'pp001',
    partnerId: 'p001',
    period: '2026-Q3',
    sku: 'SKU-BRG-2200',
    product: '精密轴承组件',
    origPrice: 0.042,
    newPrice: 0.0395,
    stockQty: 8600,
    diffAmount: 21.5,
    protectFrom: dateOffset(-60),
    protectTo: dateOffset(30),
    stockScope: 'batch',
    reason: '官方价下调 6%，伙伴渠道库存按原价进货，申请补差',
    status: 'approved',
    settleType: 'deduct',
    applicant: '采购部·周敏',
    applyTime: dateOffset(-8)
  },
  {
    id: 'pp002',
    partnerId: 'p008',
    period: '2026-Q3',
    sku: 'SKU-TERM-1000',
    product: '终端整机',
    origPrice: 0.028,
    newPrice: 0.0263,
    stockQty: 12400,
    diffAmount: 21.08,
    protectFrom: dateOffset(-60),
    protectTo: dateOffset(30),
    stockScope: 'sku',
    reason: '8 月官方促销价下调，按约定对经销商在库库存补差',
    status: 'submitted',
    settleType: 'cash',
    applicant: '渠道部·孙涛',
    applyTime: dateOffset(-3)
  },
  {
    id: 'pp003',
    partnerId: 'p003',
    period: '2026-Q3',
    sku: 'SKU-CMP-0500',
    product: '复合材料板',
    origPrice: 0.026,
    newPrice: 0.0244,
    stockQty: 5400,
    diffAmount: 8.64,
    protectFrom: dateOffset(-60),
    protectTo: dateOffset(30),
    stockScope: 'batch',
    reason: '批次降价补差，已核对入库批次与数量',
    status: 'settled',
    settleType: 'deduct',
    applicant: '采购部·周敏',
    applyTime: dateOffset(-20)
  },
  {
    id: 'pp004',
    partnerId: 'p010',
    period: '2026-Q3',
    sku: 'SKU-ACC-0080',
    product: '配件包',
    origPrice: 0.012,
    newPrice: 0.0113,
    stockQty: 2600,
    diffAmount: 1.82,
    protectFrom: dateOffset(-60),
    protectTo: dateOffset(30),
    stockScope: 'sku',
    reason: '超出保护期库存范围（申请早于官方调价日），不予受理',
    status: 'rejected',
    settleType: 'cash',
    applicant: '渠道部·吴迪',
    applyTime: dateOffset(-12)
  }
];

export const stockSeed: StockSnapshot[] = [
  {
    id: 'st001',
    partnerId: 'p008',
    period: '2026-Q3',
    sku: 'SKU-TERM-1000',
    product: '终端整机',
    qty: 12400,
    agedDays: 46,
    value: 347.2,
    channelLevel: '总代'
  },
  {
    id: 'st002',
    partnerId: 'p008',
    period: '2026-Q3',
    sku: 'SKU-ACC-0080',
    product: '配件包',
    qty: 8200,
    agedDays: 92,
    value: 98.4,
    channelLevel: '总代'
  },
  {
    id: 'st003',
    partnerId: 'p007',
    period: '2026-Q3',
    sku: 'SKU-TERM-1000',
    product: '终端整机',
    qty: 4300,
    agedDays: 28,
    value: 120.4,
    channelLevel: '一级经销商'
  },
  {
    id: 'st004',
    partnerId: 'p010',
    period: '2026-Q3',
    sku: 'SKU-ACC-0080',
    product: '配件包',
    qty: 6100,
    agedDays: 118,
    value: 73.2,
    channelLevel: '一级经销商'
  },
  {
    id: 'st005',
    partnerId: 'p024',
    period: '2026-Q3',
    sku: 'SKU-ACC-0080',
    product: '配件包',
    qty: 3800,
    agedDays: 64,
    value: 45.6,
    channelLevel: '二级经销商'
  },
  {
    id: 'st006',
    partnerId: 'p008',
    period: '2026-Q3',
    sku: 'SKU-SOL-0300',
    product: '行业解决方案',
    qty: 900,
    agedDays: 156,
    value: 25.2,
    channelLevel: '总代'
  }
];

export const posSeed: PosImport[] = [
  {
    id: 'pos001',
    partnerId: 'p008',
    period: '2026-Q3',
    fileName: 'POS_南方联合经销_2026Q3.csv',
    totalRows: 1842,
    successRows: 1842,
    errorRows: 0,
    status: 'parsed',
    importTime: dateOffset(-5),
    parseNote: '列映射：sku/date/qty/amount 全部匹配'
  },
  {
    id: 'pos002',
    partnerId: 'p007',
    period: '2026-Q3',
    fileName: 'POS_广联达渠道_2026Q3.csv',
    totalRows: 962,
    successRows: 948,
    errorRows: 14,
    status: 'parsed',
    importTime: dateOffset(-4),
    parseNote: '14 行金额为负数，已剔除并生成错误回执'
  },
  {
    id: 'pos003',
    partnerId: 'p010',
    period: '2026-Q3',
    fileName: 'POS_西部天成_2026Q3.xls',
    totalRows: 0,
    successRows: 0,
    errorRows: 0,
    status: 'failed',
    importTime: dateOffset(-2),
    parseNote: '文件格式不支持，需转 CSV 后重新导入'
  },
  {
    id: 'pos004',
    partnerId: 'p024',
    period: '2026-Q3',
    fileName: 'POS_星驰区域分销_2026Q3.csv',
    totalRows: 0,
    successRows: 0,
    errorRows: 0,
    status: 'pending',
    importTime: '',
    parseNote: '经销商尚未上传'
  }
];

export const campaignSeed: MarketingCampaign[] = [
  {
    id: 'cmp001',
    name: '2026 秋季新品联合上市',
    partnerId: 'p008',
    type: 'tcma',
    budget: 120,
    usedAmount: 68.4,
    status: 'running',
    startDate: dateOffset(-25),
    endDate: dateOffset(35),
    leads: 486,
    conversion: 0.142,
    owner: '渠道部·孙涛'
  },
  {
    id: 'cmp002',
    name: '区域门店焕新补贴',
    partnerId: 'p007',
    type: 'mdf_coop',
    budget: 45,
    usedAmount: 45,
    status: 'settled',
    startDate: dateOffset(-70),
    endDate: dateOffset(-10),
    leads: 212,
    conversion: 0.096,
    owner: '渠道部·吴迪'
  },
  {
    id: 'cmp003',
    name: '行业解决方案联合方案推广',
    partnerId: 'p009',
    type: 'tcma',
    budget: 60,
    usedAmount: 12.6,
    status: 'running',
    startDate: dateOffset(-12),
    endDate: dateOffset(48),
    leads: 74,
    conversion: 0.081,
    owner: '渠道部·吴迪'
  }
];

export const dealSeed: OffPortalDeal[] = [
  {
    id: 'dp001',
    partnerName: '南方联合经销集团有限公司',
    partnerId: 'p008',
    contact: '渠道经理·郑伟',
    customer: '恒通新材料集团有限公司',
    opportunityId: 'OPP-2026-0031',
    amount: 86,
    source: 'email',
    submittedAt: dateOffset(-2),
    status: 'accepted',
    attributionType: 'sourced',
    attributionPercent: 100,
    token: 'tk_dp_8f21'
  },
  {
    id: 'dp002',
    partnerName: '广联达渠道销售有限公司',
    partnerId: 'p007',
    contact: '销售·周颖',
    customer: '海纳百川科技有限公司',
    opportunityId: 'OPP-2026-0042',
    amount: 42,
    source: 'link',
    submittedAt: dateOffset(-1),
    status: 'submitted',
    attributionType: 'influenced',
    attributionPercent: 40,
    token: 'tk_dp_7c40'
  },
  {
    id: 'dp003',
    partnerName: '北辰区域代理有限公司',
    partnerId: 'p009',
    contact: '代理商·孙杨',
    customer: '中原失信贸易有限公司',
    opportunityId: 'OPP-2026-0055',
    amount: 15,
    source: 'im',
    submittedAt: dateOffset(-1),
    status: 'rejected',
    attributionType: 'sourced',
    attributionPercent: 100,
    token: 'tk_dp_5d13'
  },
  {
    id: 'dp004',
    partnerName: '广联达渠道销售有限公司',
    partnerId: 'p007',
    contact: '销售·周颖',
    customer: '恒通新材料集团有限公司',
    opportunityId: 'OPP-2026-0031',
    amount: 28,
    source: 'im',
    submittedAt: dateOffset(-1),
    status: 'submitted',
    attributionType: 'influenced',
    attributionPercent: 30,
    token: 'tk_dp_9b74'
  }
];

// ============================================================
// 状态与动作
// ============================================================

export const idb = reactive({
  policies: policySeed.map(p => ({ ...p })) as IncentivePolicy[],
  txns: txnSeed.map(t => ({ ...t })) as IncentiveTxn[],
  accruals: accrualSeed.map(a => ({ ...a })) as IncentiveAccrual[],
  protections: protectionSeed.map(p => ({ ...p })) as PriceProtection[],
  stocks: stockSeed.map(s => ({ ...s })) as StockSnapshot[],
  posImports: posSeed.map(p => ({ ...p })) as PosImport[],
  campaigns: campaignSeed.map(c => ({ ...c })) as MarketingCampaign[],
  deals: dealSeed.map(d => ({ ...d })) as OffPortalDeal[]
});

const incentiveSeedSnapshot = {
  policies: policySeed,
  txns: txnSeed,
  accruals: accrualSeed,
  protections: protectionSeed,
  stocks: stockSeed,
  posImports: posSeed,
  campaigns: campaignSeed,
  deals: dealSeed
};

export function resetIncentive(): void {
  idb.policies = incentiveSeedSnapshot.policies.map(p => ({ ...p }));
  idb.txns = incentiveSeedSnapshot.txns.map(t => ({ ...t }));
  idb.accruals = incentiveSeedSnapshot.accruals.map(a => ({ ...a }));
  idb.protections = incentiveSeedSnapshot.protections.map(p => ({ ...p }));
  idb.stocks = incentiveSeedSnapshot.stocks.map(s => ({ ...s }));
  idb.posImports = incentiveSeedSnapshot.posImports.map(p => ({ ...p }));
  idb.campaigns = incentiveSeedSnapshot.campaigns.map(c => ({ ...c }));
  idb.deals = incentiveSeedSnapshot.deals.map(d => ({ ...d }));
}

let seq = 8000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

async function bw(rows: any[], op: 'create' | 'update' | 'remove', payload?: any): Promise<boolean> {
  return backendWrite(rows, op, payload);
}

/**
 * 政策适用伙伴范围解析：'all' 表示全量；其余为分层码逗号分隔（如 T1,T2）。
 * 分层数据由治理域持有（Kraljic 分层），激励域只读引用，避免两处各存一份口径。
 */
export function scopePartnerIds(policy: IncentivePolicy): string[] | null {
  if (!policy.partnerScope || policy.partnerScope === 'all') return null;
  const tierCodes = policy.partnerScope
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  if (!tierCodes.length) return null;
  const ids = new Set<string>();
  gdb.tiers.forEach(t => {
    if (tierCodes.includes(t.tierCode)) ids.add(t.partnerId);
  });
  return [...ids];
}

/**
 * 单次计提试算：同一批交易按不同政策分别命中，产出计提明细。
 * 卖方口径统一在此函数，页面不得各自实现计算逻辑（避免返利重复计提）。
 * 20261114-chenweihua：按 calcType 分支实现阶梯分段计提与分层加成，
 * 避免「按阶梯」与「按金额」算法完全相同导致计提金额与政策文案不一致。
 */
export function simulateAccrual(
  policy: IncentivePolicy,
  txns: IncentiveTxn[] = idb.txns
): { partnerId: string; baseAmount: number; accrualAmount: number; hitNote: string }[] {
  const scoped = txns.filter(t => t.txnType === policy.baseType && t.period === policy.period);
  const scopeIds = scopePartnerIds(policy);
  const grouped = new Map<string, { base: number; count: number; qty: number; docs: string[] }>();
  scoped.forEach(t => {
    if (scopeIds && !scopeIds.includes(t.partnerId)) return;
    const cur = grouped.get(t.partnerId) ?? { base: 0, count: 0, qty: 0, docs: [] };
    cur.base += t.amount;
    cur.count += 1;
    cur.qty += t.qty;
    cur.docs.push(t.sourceDoc);
    grouped.set(t.partnerId, cur);
  });
  const bonusIds = scopePartnerIds({ ...policy, partnerScope: policy.bonusTierScope });
  const result: { partnerId: string; baseAmount: number; accrualAmount: number; hitNote: string }[] = [];
  grouped.forEach((v, partnerId) => {
    const docText = `${v.count} 笔交易 ${v.docs.slice(0, 2).join('、')}`;
    // 达成率口径：未达门槛不计提
    if (policy.calcType === 'achievement') {
      const rate = v.base >= policy.threshold ? policy.rate : 0;
      if (rate <= 0) return;
      result.push({
        partnerId,
        baseAmount: v.base,
        accrualAmount: Number((v.base * rate).toFixed(4)),
        hitNote: `达成率口径：基数 ${v.base.toFixed(2)} 万，门槛 ${policy.threshold} 万，计提比例 ${(rate * 100).toFixed(2)}%`
      });
      return;
    }
    // 阶梯口径：门槛以上部分按主比例计提 + 分层加成按全基数计提
    if (policy.calcType === 'tier') {
      if (v.base < policy.threshold) return;
      const over = v.base - policy.threshold;
      const bonusRate = bonusIds && bonusIds.includes(partnerId) ? policy.tierBonusRate : 0;
      const main = over * policy.rate;
      const bonus = v.base * bonusRate;
      const accrual = Number((main + bonus).toFixed(4));
      if (accrual <= 0) return;
      result.push({
        partnerId,
        baseAmount: v.base,
        accrualAmount: accrual,
        hitNote: `${policy.name}：门槛以上 ${over.toFixed(2)} 万 × ${(policy.rate * 100).toFixed(2)}%${bonus > 0 ? ` + 全基数 ${v.base.toFixed(2)} 万 × ${(bonusRate * 100).toFixed(2)}% 分层加成` : ''}（${docText}）`
      });
      return;
    }
    // 按数量口径：门槛以上数量 × 单件计提额
    if (policy.calcType === 'qty') {
      if (v.qty < policy.threshold) return;
      const over = v.qty - policy.threshold;
      const accrual = Number((over * policy.rate).toFixed(4));
      if (accrual <= 0) return;
      result.push({
        partnerId,
        baseAmount: v.qty,
        accrualAmount: accrual,
        hitNote: `${policy.name}：门槛以上 ${over} 件 × ${policy.rate} 万/件（${docText}）`
      });
      return;
    }
    // 按金额口径：达门槛后按基数计提
    if (v.base < policy.threshold) return;
    const accrual = Number((v.base * policy.rate).toFixed(4));
    if (accrual <= 0) return;
    result.push({
      partnerId,
      baseAmount: v.base,
      accrualAmount: accrual,
      hitNote: `${policy.name}：基数 ${v.base.toFixed(2)} 万 × ${(policy.rate * 100).toFixed(2)}%（${docText}）`
    });
  });
  return result;
}

/**
 * 执行计提：写入计提台账（同一政策重复计提会覆盖同伙伴同周期记录）。
 * 20261114-chenweihua：后台态必须落库并回填台账，不能只改本地假数据。
 */
export async function runAccrual(policyId: string): Promise<number> {
  const policy = idb.policies.find(p => p.id === policyId);
  if (!policy) return 0;
  const lines = simulateAccrual(policy);
  const existing = idb.accruals.filter(a => a.policyId === policyId);
  if (existing.length) {
    pushToast('warning', `「${policy.name}」本期已计提 ${existing.length} 条，重新计提将覆盖`);
  }
  const calcTime = new Date().toISOString().slice(0, 10);
  const entities: IncentiveAccrual[] = lines.map(l => ({
    id: nextId('acc'),
    policyId: policy.id,
    partnerId: l.partnerId,
    period: policy.period,
    baseAmount: l.baseAmount,
    accrualAmount: l.accrualAmount,
    payoutStatus: 'accrued' as const,
    payoutType: policy.type === 'mdf' ? ('cash' as const) : ('deduct' as const),
    calcTime,
    hitNote: l.hitNote
  }));
  // 先移除旧记录（后台态同步删除接口），再写入新记录
  await Promise.all(existing.map(old => bw(idb.accruals, 'remove', { ids: [old.id] })));
  for (let i = idb.accruals.length - 1; i >= 0; i -= 1) {
    if (idb.accruals[i].policyId === policyId) idb.accruals.splice(i, 1);
  }
  const writeResults = await Promise.all(entities.map(entity => bw(idb.accruals, 'create', entity)));
  if (!writeResults.some(Boolean)) {
    for (const entity of entities) idb.accruals.unshift(entity);
  }
  pushToast('success', `「${policy.name}」计提完成，共 ${lines.length} 条`);
  return lines.length;
}

export async function confirmAccrual(id: string): Promise<void> {
  const a = idb.accruals.find(x => x.id === id);
  if (!a) return;
  if (await bw(idb.accruals, 'update', { ...a, payoutStatus: 'confirmed' })) return;
  a.payoutStatus = 'confirmed';
  pushToast('success', '已确认，伙伴门户可见');
}

export async function settleAccrual(id: string, payoutType: 'deduct' | 'cash'): Promise<void> {
  const a = idb.accruals.find(x => x.id === id);
  if (!a) return;
  if (
    await bw(idb.accruals, 'update', { ...a, payoutStatus: payoutType === 'deduct' ? 'deducted' : 'paid', payoutType })
  )
    return;
  a.payoutType = payoutType;
  a.payoutStatus = payoutType === 'deduct' ? 'deducted' : 'paid';
  pushToast('success', payoutType === 'deduct' ? '已生成抵扣单' : '已生成付款单');
}

/** 伙伴激励总成本（返利 + MDF + SPIF + 发货扣款 + 价格保护），供成本视图使用 */
export function partnerIncentiveCost(partnerId: string): number {
  const accrualSum = idb.accruals.filter(a => a.partnerId === partnerId).reduce((s, a) => s + a.accrualAmount, 0);
  const protectionSum = idb.protections
    .filter(p => p.partnerId === partnerId && (p.status === 'approved' || p.status === 'settled'))
    .reduce((s, p) => s + p.diffAmount, 0);
  return Number((accrualSum + protectionSum).toFixed(4));
}

/**
 * 伙伴激励成本按类型拆分（计提按政策类型归集，价格保护单独一列）。
 * 20261114-chenweihua：明细列必须能加总等于总计，否则成本面板自相矛盾。
 */
export function partnerIncentiveCostByType(partnerId: string): Record<IncentiveType, number> {
  const out: Record<IncentiveType, number> = {
    rebate: 0,
    mdf: 0,
    spif: 0,
    ship_debit: 0,
    price_protection: 0
  };
  idb.accruals
    .filter(a => a.partnerId === partnerId)
    .forEach(a => {
      const type = idb.policies.find(p => p.id === a.policyId)?.type;
      if (type) out[type] = Number((out[type] + a.accrualAmount).toFixed(4));
    });
  const protectionSum = idb.protections
    .filter(p => p.partnerId === partnerId && (p.status === 'approved' || p.status === 'settled'))
    .reduce((s, p) => s + p.diffAmount, 0);
  out.price_protection = Number((out.price_protection + protectionSum).toFixed(4));
  return out;
}

/**
 * 某笔报备所在机会的归因合计（按不可变机会号分桶，客户改名不能重置额度）。
 * 20261114-chenweihua：已驳回的报备释放额度，不占用该机会的归因上限。
 */
export function dealAttributionTotal(opportunityId: string, excludeId?: string): number {
  return idb.deals
    .filter(d => d.opportunityId === opportunityId && d.id !== excludeId && d.status !== 'rejected')
    .reduce((s, d) => s + d.attributionPercent, 0);
}

/** 同客户（按伙伴 + 客户名）在保护期内是否已有生效报备 */
export function hasActiveDealForCustomer(partnerId: string, customer: string, excludeId?: string): boolean {
  return idb.deals.some(
    d => d.partnerId === partnerId && d.customer === customer && d.id !== excludeId && d.status === 'accepted'
  );
}

export async function addPolicy(input: Omit<IncentivePolicy, 'id'>): Promise<void> {
  const entity: IncentivePolicy = { ...input, id: nextId('pol') };
  if (await bw(idb.policies, 'create', entity)) return;
  idb.policies.unshift(entity);
  pushToast('success', '激励政策已新增');
}

export async function savePolicy(id: string, patch: Partial<IncentivePolicy>): Promise<void> {
  const p = idb.policies.find(x => x.id === id);
  if (!p) return;
  if (await bw(idb.policies, 'update', { ...p, ...patch })) return;
  Object.assign(p, patch);
  pushToast('success', '政策已保存');
}

export async function removePolicy(id: string): Promise<void> {
  const p = idb.policies.find(x => x.id === id);
  if (!p) return;
  if (await bw(idb.policies, 'remove', { ids: [id] })) return;
  const idx = idb.policies.findIndex(x => x.id === id);
  if (idx < 0) return;
  const snapshot = idb.policies[idx];
  idb.policies.splice(idx, 1);
  pushToast('warning', `已删除政策「${p.name}」`, () => {
    idb.policies.splice(idx, 0, snapshot);
    pushToast('info', '已恢复删除的政策');
  });
}

export async function addProtection(input: Omit<PriceProtection, 'id' | 'status' | 'applyTime'>): Promise<void> {
  const entity: PriceProtection = {
    ...input,
    id: nextId('pp'),
    status: 'submitted',
    applyTime: new Date().toISOString().slice(0, 10)
  };
  if (await bw(idb.protections, 'create', entity)) return;
  idb.protections.unshift(entity);
  pushToast('success', '价格保护申请已提交');
}

export async function settleProtection(id: string, status: 'approved' | 'rejected' | 'settled'): Promise<void> {
  const p = idb.protections.find(x => x.id === id);
  if (!p) return;
  if (await bw(idb.protections, 'update', { ...p, status })) return;
  p.status = status;
  pushToast('success', protectionStatusLabel[status]);
}

export async function importPos(id: string): Promise<void> {
  const p = idb.posImports.find(x => x.id === id);
  if (!p) return;
  // 20261114-chenweihua：格式不支持的文件保持失败态并保留失败原因，不能被「解析成功」覆盖
  if (!/\.csv$/i.test(p.fileName)) {
    pushToast('warning', '文件格式不支持（仅支持 CSV），需转 CSV 后重新导入');
    return;
  }
  if (await bw(idb.posImports, 'update', { ...p, status: 'parsed' })) return;
  p.status = 'parsed';
  p.importTime = new Date().toISOString().slice(0, 10);
  p.parseNote = '按标准模板完成列映射与校验';
  p.totalRows = 640;
  p.successRows = 628;
  p.errorRows = 12;
  pushToast('success', 'POS 文件解析完成');
}

export async function addCampaign(
  input: Omit<MarketingCampaign, 'id' | 'usedAmount' | 'leads' | 'conversion'>
): Promise<void> {
  const entity: MarketingCampaign = { ...input, id: nextId('cmp'), usedAmount: 0, leads: 0, conversion: 0 };
  if (await bw(idb.campaigns, 'create', entity)) return;
  idb.campaigns.unshift(entity);
  pushToast('success', '联合营销活动已创建');
}

export async function settleCampaign(id: string): Promise<void> {
  const c = idb.campaigns.find(x => x.id === id);
  if (!c) return;
  if (await bw(idb.campaigns, 'update', { ...c, status: 'settled' })) return;
  c.status = 'settled';
  pushToast('success', '活动已核销结算');
}

/**
 * 受理 / 驳回报备。
 * 20261114-chenweihua：归因合计 ≤100% 与同客户保护期唯一性下沉到数据层，
 * 绕过页面直接调用同样拦得住。
 */
export async function acceptDeal(id: string, accepted: boolean): Promise<void> {
  const d = idb.deals.find(x => x.id === id);
  if (!d) return;
  if (accepted) {
    const others = dealAttributionTotal(d.opportunityId, d.id);
    if (others + d.attributionPercent > 100) {
      pushToast('error', `机会 ${d.opportunityId} 归因合计将达 ${others + d.attributionPercent}%，超过 100%，不能受理`);
      return;
    }
    if (hasActiveDealForCustomer(d.partnerId, d.customer, d.id)) {
      pushToast('error', `客户「${d.customer}」在保护期内已有生效报备，不能重复受理`);
      return;
    }
  }
  if (await bw(idb.deals, 'update', { ...d, status: accepted ? 'accepted' : 'rejected' })) return;
  d.status = accepted ? 'accepted' : 'rejected';
  pushToast(accepted ? 'success' : 'warning', accepted ? '报备已受理，进入保护期' : '报备已驳回');
}

/** 调整报备归因（归因类型 / 归因比例）——页面不得直改状态，统一走动作 */
export async function updateDeal(
  id: string,
  patch: Partial<Pick<OffPortalDeal, 'attributionType' | 'attributionPercent'>>
): Promise<void> {
  const d = idb.deals.find(x => x.id === id);
  if (!d) return;
  const nextPercent = patch.attributionPercent ?? d.attributionPercent;
  if (nextPercent < 0 || nextPercent > 100) {
    pushToast('warning', '归因比例需在 0% ~ 100% 之间');
    return;
  }
  const others = dealAttributionTotal(d.opportunityId, d.id);
  if (others + nextPercent > 100) {
    pushToast('error', `机会 ${d.opportunityId} 归因合计将达 ${others + nextPercent}%，超过 100%`);
    return;
  }
  if (await bw(idb.deals, 'update', { ...d, ...patch })) return;
  Object.assign(d, patch);
  pushToast('success', '归因已更新');
}
