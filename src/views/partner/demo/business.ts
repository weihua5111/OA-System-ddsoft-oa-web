// 20261113-chenweihua：业务协同（SRM/DRM/PRM/驾驶舱）演示数据层（决策 D4 临时演示层，后端落地后移除）。
// 依赖：vue。被依赖：srm/drm/prm/cockpit 四个演示页。
// 约束：虚构种子数据；字段口径对齐《20261113-伙伴管理模块-规划方案.md》M5/M6/M7/M12；审批仅预留不实现。
import { reactive } from 'vue';
// 20261115-mavis：协同动作接后台路由所需（审计 F2）
import { partnerCreate } from '@/service/api/partner';
import { demoMode } from './mode';
import { backendWrite, reloadDataset, resourceOf } from './source';
import { pushToast } from './store';

export interface RfqQuote {
  supplier: string;
  price: number;
  lead: number;
  score: number;
}
export interface Rfq {
  id: string;
  rfqNo: string;
  title: string;
  category: string;
  deadline: string;
  status: 'quoting' | 'comparing' | 'awarded' | 'closed';
  quotes: RfqQuote[];
  awardedTo?: string;
}
export interface PriceAgreement {
  id: string;
  material: string;
  supplier: string;
  price: number;
  taxRate: number;
  currency: string;
  tier: string;
  validFrom: string;
  validTo: string;
}
export interface PurchaseOrder {
  id: string;
  poNo: string;
  supplier: string;
  amount: number;
  status: 'pending' | 'confirmed' | 'partial' | 'completed' | 'closed';
  orderDate: string;
  deliveryDate: string;
  items: number;
}
export interface Delivery {
  id: string;
  asnNo: string;
  poNo: string;
  supplier: string;
  shipDate: string;
  eta: string;
  status: 'shipped' | 'received' | 'inspecting' | 'accepted' | 'rejected';
  qty: number;
  batch: string;
}
export interface QualityCheck {
  id: string;
  qcNo: string;
  asnNo: string;
  material: string;
  sampleSize: number;
  passRate: number;
  result: 'pass' | 'concession' | 'reject';
  inspector: string;
  date: string;
}
export interface Reconciliation {
  id: string;
  recNo: string;
  supplier: string;
  period: string;
  amount: number;
  status: 'draft' | 'sent' | 'confirmed' | 'disputed';
}
export interface Invoice {
  id: string;
  invNo: string;
  recNo: string;
  supplier: string;
  amount: number;
  taxRate: number;
  status: 'registered' | 'matched' | 'mismatched';
  poOk: boolean;
  receiptOk: boolean;
  invoiceOk: boolean;
}
export interface Payment {
  id: string;
  payNo: string;
  supplier: string;
  amount: number;
  dueDate: string;
  status: 'planned' | 'applied' | 'approved' | 'paid';
  terms: string;
}
export interface Performance {
  id: string;
  supplier: string;
  q: number;
  c: number;
  d: number;
  s: number;
  total: number;
  grade: string;
  trend: number;
}
export interface Authorization {
  id: string;
  dealer: string;
  region: string;
  products: string;
  level: string;
  start: string;
  end: string;
  exclusive: boolean;
  status: 'active' | 'expiring' | 'expired';
}
export interface ChannelNode {
  name: string;
  level: string;
  region: string;
  amount: number;
  children?: ChannelNode[];
}
export interface Target {
  id: string;
  dealer: string;
  period: string;
  target: number;
  achieved: number;
}
export interface Credit {
  id: string;
  dealer: string;
  limit: number;
  used: number;
  terms: string;
  status: 'normal' | 'warning' | 'blocked';
}
export interface PricePolicy {
  id: string;
  product: string;
  factory: number;
  wholesale: number;
  distribution: number;
  retail: number;
  minPrice: number;
}
export interface RebatePolicy {
  id: string;
  name: string;
  type: string;
  tiers: string;
  period: string;
  status: 'active' | 'draft';
}
export interface RebateSettlement {
  id: string;
  dealer: string;
  policy: string;
  period: string;
  base: number;
  rate: number;
  amount: number;
  status: 'calc' | 'confirmed' | 'paid';
}
export interface SellOrder {
  id: string;
  orderNo: string;
  dealer: string;
  amount: number;
  date: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'received';
}
export interface StockReport {
  id: string;
  dealer: string;
  period: string;
  stock: number;
  slowMoving: number;
  health: number;
}
export interface Violation {
  id: string;
  dealer: string;
  type: string;
  batch: string;
  region: string;
  status: 'open' | 'appeal' | 'penalized';
  penalty: string;
}
export interface Mdf {
  id: string;
  dealer: string;
  activity: string;
  amount: number;
  status: 'apply' | 'approved' | 'executed' | 'reimbursed';
}
export interface Certification {
  id: string;
  partner: string;
  level: string;
  validTo: string;
  status: 'active' | 'expiring' | 'expired';
}
export interface DealReg {
  id: string;
  partner: string;
  customer: string;
  project: string;
  amount: number;
  expectedDate: string;
  protectUntil: string;
  status: 'protected' | 'expired' | 'conflict' | 'won';
}
export interface Commission {
  id: string;
  partner: string;
  deal: string;
  amount: number;
  rate: number;
  status: 'calc' | 'approved' | 'paid';
}
export interface Ticket {
  id: string;
  partner: string;
  type: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  status: 'open' | 'assigned' | 'resolved';
  assignee: string;
}
export interface Training {
  id: string;
  partner: string;
  course: string;
  score: number;
  certified: boolean;
  date: string;
}
export interface Requisition {
  id: string;
  reqNo: string;
  dept: string;
  material: string;
  qty: number;
  budget: number;
  needDate: string;
  status: 'draft' | 'approved' | 'sourced';
  requester: string;
}
export interface ReturnOrder {
  id: string;
  retNo: string;
  poNo: string;
  supplier: string;
  reason: string;
  amount: number;
  type: string;
  status: 'apply' | 'approved' | 'refunded';
}
export interface SellOut {
  id: string;
  dealer: string;
  period: string;
  sku: string;
  sold: number;
  amount: number;
}
export interface Store {
  id: string;
  dealer: string;
  name: string;
  city: string;
  area: number;
  status: 'open' | 'closed' | 'renovating';
}
export interface JointOpp {
  id: string;
  partner: string;
  name: string;
  stage: 'lead' | 'proposal' | 'negotiation' | 'won' | 'lost';
  amount: number;
  owner: string;
  crmOpp: string;
}

export const bdb = reactive({
  rfqs: [
    {
      id: 'rf1',
      rfqNo: 'RFQ20261101',
      title: '精密轴承季度采购',
      category: '金属原料',
      deadline: '2026-11-20',
      status: 'comparing',
      quotes: [
        { supplier: '华鼎精密', price: 128, lead: 15, score: 92 },
        { supplier: '天工智能', price: 135, lead: 12, score: 85 },
        { supplier: '蓝鲸电子', price: 122, lead: 22, score: 78 }
      ]
    },
    {
      id: 'rf2',
      rfqNo: 'RFQ20261102',
      title: '电子元器件补货',
      category: '电子元器件',
      deadline: '2026-11-18',
      status: 'quoting',
      quotes: [
        { supplier: '蓝鲸电子', price: 46, lead: 10, score: 88 },
        { supplier: '晶科新能源', price: 49, lead: 8, score: 84 }
      ]
    },
    {
      id: 'rf3',
      rfqNo: 'RFQ20261095',
      title: '化工原料年度框架',
      category: '化工原料',
      deadline: '2026-11-05',
      status: 'awarded',
      awardedTo: '恒通新材',
      quotes: [
        { supplier: '恒通新材', price: 210, lead: 20, score: 90 },
        { supplier: '东方宏业', price: 198, lead: 30, score: 70 }
      ]
    },
    {
      id: 'rf4',
      rfqNo: 'RFQ20261088',
      title: '物流仓储服务招标',
      category: '物流仓储',
      deadline: '2026-10-28',
      status: 'closed',
      awardedTo: '中远联合',
      quotes: [
        { supplier: '中远联合', price: 88, lead: 5, score: 91 },
        { supplier: '捷顺供应链', price: 82, lead: 7, score: 83 }
      ]
    }
  ] as Rfq[],
  priceAgreements: [
    {
      id: 'pa1',
      material: '精密轴承 6204',
      supplier: '华鼎精密',
      price: 128,
      taxRate: 13,
      currency: 'CNY',
      tier: '1000+ 阶梯',
      validFrom: '2026-01-01',
      validTo: '2026-12-31'
    },
    {
      id: 'pa2',
      material: '控制芯片 MCU-X',
      supplier: '蓝鲸电子',
      price: 46,
      taxRate: 13,
      currency: 'CNY',
      tier: '5000+ 阶梯',
      validFrom: '2026-03-01',
      validTo: '2027-02-28'
    },
    {
      id: 'pa3',
      material: '环氧树脂 EP-200',
      supplier: '恒通新材',
      price: 210,
      taxRate: 13,
      currency: 'CNY',
      tier: '吨级阶梯',
      validFrom: '2026-01-01',
      validTo: '2026-12-31'
    },
    {
      id: 'pa4',
      material: '光伏组件 PV-550',
      supplier: '晶科新能源',
      price: 980,
      taxRate: 13,
      currency: 'CNY',
      tier: 'MW 阶梯',
      validFrom: '2026-06-01',
      validTo: '2027-05-31'
    }
  ] as PriceAgreement[],
  purchaseOrders: [
    {
      id: 'po1',
      poNo: 'PO20261101',
      supplier: '华鼎精密',
      amount: 1280000,
      status: 'confirmed',
      orderDate: '2026-11-02',
      deliveryDate: '2026-11-25',
      items: 3
    },
    {
      id: 'po2',
      poNo: 'PO20261102',
      supplier: '蓝鲸电子',
      amount: 460000,
      status: 'pending',
      orderDate: '2026-11-08',
      deliveryDate: '2026-11-30',
      items: 2
    },
    {
      id: 'po3',
      poNo: 'PO20261096',
      supplier: '恒通新材',
      amount: 2100000,
      status: 'partial',
      orderDate: '2026-10-20',
      deliveryDate: '2026-11-15',
      items: 4
    },
    {
      id: 'po4',
      poNo: 'PO20261090',
      supplier: '晶科新能源',
      amount: 980000,
      status: 'completed',
      orderDate: '2026-10-05',
      deliveryDate: '2026-10-28',
      items: 1
    },
    {
      id: 'po5',
      poNo: 'PO20261085',
      supplier: '中远联合',
      amount: 88000,
      status: 'closed',
      orderDate: '2026-09-28',
      deliveryDate: '2026-10-10',
      items: 1
    }
  ] as PurchaseOrder[],
  deliveries: [
    {
      id: 'dl1',
      asnNo: 'ASN20261101',
      poNo: 'PO20261096',
      supplier: '恒通新材',
      shipDate: '2026-11-06',
      eta: '2026-11-12',
      status: 'inspecting',
      qty: 120,
      batch: 'B20261106'
    },
    {
      id: 'dl2',
      asnNo: 'ASN20261102',
      poNo: 'PO20261101',
      supplier: '华鼎精密',
      shipDate: '2026-11-09',
      eta: '2026-11-16',
      status: 'shipped',
      qty: 10000,
      batch: 'B20261109'
    },
    {
      id: 'dl3',
      asnNo: 'ASN20261098',
      poNo: 'PO20261090',
      supplier: '晶科新能源',
      shipDate: '2026-10-24',
      eta: '2026-10-27',
      status: 'accepted',
      qty: 1000,
      batch: 'B20261024'
    },
    {
      id: 'dl4',
      asnNo: 'ASN20261095',
      poNo: 'PO20261096',
      supplier: '恒通新材',
      shipDate: '2026-10-28',
      eta: '2026-11-02',
      status: 'rejected',
      qty: 60,
      batch: 'B20261028'
    }
  ] as Delivery[],
  qualityChecks: [
    {
      id: 'qc1',
      qcNo: 'IQC20261101',
      asnNo: 'ASN20261101',
      material: '环氧树脂 EP-200',
      sampleSize: 20,
      passRate: 95,
      result: 'pass',
      inspector: '质检·赵',
      date: '2026-11-12'
    },
    {
      id: 'qc2',
      qcNo: 'IQC20261098',
      asnNo: 'ASN20261098',
      material: '光伏组件 PV-550',
      sampleSize: 30,
      passRate: 99,
      result: 'pass',
      inspector: '质检·钱',
      date: '2026-10-27'
    },
    {
      id: 'qc3',
      qcNo: 'IQC20261095',
      asnNo: 'ASN20261095',
      material: '环氧树脂 EP-200',
      sampleSize: 15,
      passRate: 72,
      result: 'reject',
      inspector: '质检·赵',
      date: '2026-11-02'
    },
    {
      id: 'qc4',
      qcNo: 'IQC20261092',
      asnNo: 'ASN20261090',
      material: '精密轴承 6204',
      sampleSize: 50,
      passRate: 88,
      result: 'concession',
      inspector: '质检·孙',
      date: '2026-10-25'
    }
  ] as QualityCheck[],
  reconciliations: [
    { id: 'rc1', recNo: 'REC20261101', supplier: '华鼎精密', period: '2026-10', amount: 1280000, status: 'confirmed' },
    { id: 'rc2', recNo: 'REC20261102', supplier: '恒通新材', period: '2026-10', amount: 2100000, status: 'sent' },
    { id: 'rc3', recNo: 'REC20261103', supplier: '蓝鲸电子', period: '2026-10', amount: 460000, status: 'disputed' },
    { id: 'rc4', recNo: 'REC20261104', supplier: '晶科新能源', period: '2026-10', amount: 980000, status: 'draft' }
  ] as Reconciliation[],
  invoices: [
    {
      id: 'iv1',
      invNo: 'INV20261101',
      recNo: 'REC20261101',
      supplier: '华鼎精密',
      amount: 1280000,
      taxRate: 13,
      status: 'matched',
      poOk: true,
      receiptOk: true,
      invoiceOk: true
    },
    {
      id: 'iv2',
      invNo: 'INV20261102',
      recNo: 'REC20261102',
      supplier: '恒通新材',
      amount: 2100000,
      taxRate: 13,
      status: 'matched',
      poOk: true,
      receiptOk: true,
      invoiceOk: true
    },
    {
      id: 'iv3',
      invNo: 'INV20261103',
      recNo: 'REC20261103',
      supplier: '蓝鲸电子',
      amount: 452000,
      taxRate: 13,
      status: 'mismatched',
      poOk: true,
      receiptOk: false,
      invoiceOk: true
    },
    {
      id: 'iv4',
      invNo: 'INV20261104',
      recNo: 'REC20261104',
      supplier: '晶科新能源',
      amount: 980000,
      taxRate: 13,
      status: 'registered',
      poOk: true,
      receiptOk: true,
      invoiceOk: false
    }
  ] as Invoice[],
  payments: [
    {
      id: 'py1',
      payNo: 'PAY20261101',
      supplier: '华鼎精密',
      amount: 1280000,
      dueDate: '2026-12-10',
      status: 'approved',
      terms: '月结60'
    },
    {
      id: 'py2',
      payNo: 'PAY20261102',
      supplier: '恒通新材',
      amount: 2100000,
      dueDate: '2026-12-15',
      status: 'applied',
      terms: '月结60'
    },
    {
      id: 'py3',
      payNo: 'PAY20261095',
      supplier: '晶科新能源',
      amount: 980000,
      dueDate: '2026-11-30',
      status: 'paid',
      terms: '月结30'
    },
    {
      id: 'py4',
      payNo: 'PAY20261103',
      supplier: '中远联合',
      amount: 88000,
      dueDate: '2026-12-01',
      status: 'planned',
      terms: '月结30'
    }
  ] as Payment[],
  performance: [
    { id: 'pf1', supplier: '华鼎精密', q: 95, c: 88, d: 96, s: 92, total: 93, grade: 'A', trend: 2 },
    { id: 'pf2', supplier: '晶科新能源', q: 92, c: 85, d: 90, s: 90, total: 90, grade: 'A', trend: 1 },
    { id: 'pf3', supplier: '蓝鲸电子', q: 88, c: 82, d: 85, s: 86, total: 85, grade: 'B', trend: 0 },
    { id: 'pf4', supplier: '恒通新材', q: 80, c: 78, d: 76, s: 82, total: 79, grade: 'B', trend: -2 },
    { id: 'pf5', supplier: '东方宏业', q: 66, c: 72, d: 60, s: 68, total: 66, grade: 'D', trend: -4 },
    { id: 'pf6', supplier: '盛达包装', q: 55, c: 60, d: 52, s: 58, total: 56, grade: 'E', trend: -6 }
  ] as Performance[],
  authorizations: [
    {
      id: 'au1',
      dealer: '广联达渠道',
      region: '江浙沪',
      products: '全线产品',
      level: '总代',
      start: '2026-01-01',
      end: '2026-12-31',
      exclusive: true,
      status: 'active'
    },
    {
      id: 'au2',
      dealer: '南方联合',
      region: '华南',
      products: '智能装备线',
      level: '一级代理',
      start: '2026-03-01',
      end: '2027-02-28',
      exclusive: false,
      status: 'active'
    },
    {
      id: 'au3',
      dealer: '星驰分销',
      region: '皖闽赣',
      products: '新能源线',
      level: '二级分销',
      start: '2026-01-01',
      end: '2026-12-10',
      exclusive: false,
      status: 'expiring'
    },
    {
      id: 'au4',
      dealer: '北辰代理',
      region: '华北',
      products: '全线产品',
      level: '一级代理',
      start: '2025-01-01',
      end: '2026-09-30',
      exclusive: false,
      status: 'expired'
    }
  ] as Authorization[],
  channelTree: [
    {
      name: '厂家（本部）',
      level: '厂商',
      region: '全国',
      amount: 0,
      children: [
        {
          name: '广联达渠道',
          level: '总代',
          region: '华东',
          amount: 5320,
          children: [
            {
              name: '星驰分销',
              level: '二级',
              region: '皖闽赣',
              amount: 2860,
              children: [{ name: '终端门店·合肥', level: '终端', region: '合肥', amount: 620 }]
            },
            { name: '终端门店·苏州', level: '终端', region: '苏州', amount: 940 }
          ]
        },
        {
          name: '南方联合',
          level: '一级',
          region: '华南',
          amount: 4110,
          children: [{ name: '终端门店·深圳', level: '终端', region: '深圳', amount: 1180 }]
        },
        { name: '北辰代理', level: '一级', region: '华北', amount: 1890 }
      ]
    }
  ] as ChannelNode[],
  targets: [
    { id: 'tg1', dealer: '广联达渠道', period: '2026 Q4', target: 1800, achieved: 1420 },
    { id: 'tg2', dealer: '南方联合', period: '2026 Q4', target: 1400, achieved: 1010 },
    { id: 'tg3', dealer: '星驰分销', period: '2026 Q4', target: 900, achieved: 720 },
    { id: 'tg4', dealer: '北辰代理', period: '2026 Q4', target: 600, achieved: 280 }
  ] as Target[],
  credits: [
    { id: 'cr1', dealer: '广联达渠道', limit: 2000, used: 1240, terms: '月结60', status: 'normal' },
    { id: 'cr2', dealer: '南方联合', limit: 1500, used: 1320, terms: '月结45', status: 'warning' },
    { id: 'cr3', dealer: '星驰分销', limit: 800, used: 460, terms: '月结30', status: 'normal' },
    { id: 'cr4', dealer: '西部天成', limit: 300, used: 300, terms: '预付', status: 'blocked' }
  ] as Credit[],
  pricePolicies: [
    {
      id: 'pp1',
      product: '智能装备 X1',
      factory: 8000,
      wholesale: 8800,
      distribution: 9600,
      retail: 12800,
      minPrice: 9200
    },
    {
      id: 'pp2',
      product: '新能源组件 PV',
      factory: 900,
      wholesale: 980,
      distribution: 1080,
      retail: 1380,
      minPrice: 1020
    },
    { id: 'pp3', product: '控制模块 MCU', factory: 40, wholesale: 46, distribution: 52, retail: 68, minPrice: 48 }
  ] as PricePolicy[],
  rebatePolicies: [
    {
      id: 'rp1',
      name: '季度销量返点',
      type: '按额阶梯',
      tiers: '≥500万返2% / ≥1000万返3%',
      period: '季度',
      status: 'active'
    },
    { id: 'rp2', name: '年度达标奖', type: '达成率', tiers: '达成≥100% 额外1.5%', period: '年度', status: 'active' },
    { id: 'rp3', name: '新品推广奖', type: '单品', tiers: '新品进货返1%', period: '月度', status: 'draft' }
  ] as RebatePolicy[],
  rebateSettlements: [
    {
      id: 'rs1',
      dealer: '广联达渠道',
      policy: '季度销量返点',
      period: '2026 Q3',
      base: 5320,
      rate: 3,
      amount: 159.6,
      status: 'paid'
    },
    {
      id: 'rs2',
      dealer: '南方联合',
      policy: '季度销量返点',
      period: '2026 Q3',
      base: 4110,
      rate: 2,
      amount: 82.2,
      status: 'confirmed'
    },
    {
      id: 'rs3',
      dealer: '星驰分销',
      policy: '季度销量返点',
      period: '2026 Q4',
      base: 2860,
      rate: 2,
      amount: 57.2,
      status: 'calc'
    }
  ] as RebateSettlement[],
  sellOrders: [
    { id: 'so1', orderNo: 'SO20261101', dealer: '广联达渠道', amount: 320, date: '2026-11-08', status: 'confirmed' },
    { id: 'so2', orderNo: 'SO20261102', dealer: '南方联合', amount: 210, date: '2026-11-09', status: 'pending' },
    { id: 'so3', orderNo: 'SO20261103', dealer: '星驰分销', amount: 150, date: '2026-11-10', status: 'shipped' },
    { id: 'so4', orderNo: 'SO20261098', dealer: '广联达渠道', amount: 280, date: '2026-11-02', status: 'received' }
  ] as SellOrder[],
  stockReports: [
    { id: 'st1', dealer: '广联达渠道', period: '2026-11', stock: 1860, slowMoving: 120, health: 88 },
    { id: 'st2', dealer: '南方联合', period: '2026-11', stock: 1420, slowMoving: 260, health: 74 },
    { id: 'st3', dealer: '星驰分销', period: '2026-11', stock: 760, slowMoving: 90, health: 82 },
    { id: 'st4', dealer: '北辰代理', period: '2026-11', stock: 540, slowMoving: 210, health: 58 }
  ] as StockReport[],
  violations: [
    {
      id: 'vi1',
      dealer: '北辰代理',
      type: '跨区窜货',
      batch: 'B20261028',
      region: '华东（授权华北）',
      status: 'penalized',
      penalty: '扣返利 20% + 降级观察'
    },
    {
      id: 'vi2',
      dealer: '星驰分销',
      type: '低价倾销',
      batch: 'B20261105',
      region: '皖闽赣',
      status: 'appeal',
      penalty: '待申诉裁定'
    },
    {
      id: 'vi3',
      dealer: '南方联合',
      type: '跨区窜货',
      batch: 'B20261109',
      region: '华东（授权华南）',
      status: 'open',
      penalty: '稽查中'
    }
  ] as Violation[],
  mdf: [
    { id: 'md1', dealer: '广联达渠道', activity: '华东新品发布会', amount: 80, status: 'reimbursed' },
    { id: 'md2', dealer: '南方联合', activity: '华南渠道培训会', amount: 50, status: 'executed' },
    { id: 'md3', dealer: '星驰分销', activity: '区域促销物料', amount: 30, status: 'approved' },
    { id: 'md4', dealer: '北辰代理', activity: '门店形象升级', amount: 40, status: 'apply' }
  ] as Mdf[],
  certifications: [
    { id: 'ce1', partner: '云启信息', level: '金牌', validTo: '2027-06-30', status: 'active' },
    { id: 'ce2', partner: '数智云图', level: '银牌', validTo: '2027-03-31', status: 'active' },
    { id: 'ce3', partner: '海纳百川', level: '认证', validTo: '2026-12-20', status: 'expiring' },
    { id: 'ce4', partner: '捷顺供应链', level: '注册', validTo: '2026-10-31', status: 'expired' }
  ] as Certification[],
  dealRegs: [
    {
      id: 'dr1',
      partner: '云启信息',
      customer: '某制造集团',
      project: 'MES 系统建设',
      amount: 260,
      expectedDate: '2026-12-20',
      protectUntil: '2027-02-10',
      status: 'protected'
    },
    {
      id: 'dr2',
      partner: '数智云图',
      customer: '某零售连锁',
      project: '数据中台',
      amount: 180,
      expectedDate: '2027-01-15',
      protectUntil: '2027-03-01',
      status: 'protected'
    },
    {
      id: 'dr3',
      partner: '海纳百川',
      customer: '某制造集团',
      project: 'MES 系统建设',
      amount: 240,
      expectedDate: '2026-12-25',
      protectUntil: '2026-11-01',
      status: 'conflict'
    },
    {
      id: 'dr4',
      partner: '云启信息',
      customer: '某能源企业',
      project: 'IoT 平台',
      amount: 150,
      expectedDate: '2026-10-30',
      protectUntil: '2026-12-30',
      status: 'won'
    }
  ] as DealReg[],
  commissions: [
    { id: 'cm1', partner: '云启信息', deal: 'IoT 平台', amount: 150, rate: 12, status: 'paid' },
    { id: 'cm2', partner: '数智云图', deal: '数据中台', amount: 180, rate: 10, status: 'approved' },
    { id: 'cm3', partner: '云启信息', deal: 'MES 系统建设', amount: 260, rate: 12, status: 'calc' }
  ] as Commission[],
  tickets: [
    {
      id: 'tk1',
      partner: '云启信息',
      type: '技术支持',
      title: 'MES 接口联调报错',
      priority: 'high',
      status: 'assigned',
      assignee: '售前·李'
    },
    {
      id: 'tk2',
      partner: '数智云图',
      type: '售前支持',
      title: '数据中台方案评审',
      priority: 'medium',
      status: 'open',
      assignee: '—'
    },
    {
      id: 'tk3',
      partner: '海纳百川',
      type: '技术支持',
      title: '部署环境配置咨询',
      priority: 'low',
      status: 'resolved',
      assignee: '售后·王'
    }
  ] as Ticket[],
  trainings: [
    { id: 'tr1', partner: '云启信息', course: 'MES 实施认证', score: 92, certified: true, date: '2026-09-15' },
    { id: 'tr2', partner: '数智云图', course: '数据中台售前', score: 85, certified: true, date: '2026-10-02' },
    { id: 'tr3', partner: '海纳百川', course: '产品基础', score: 68, certified: false, date: '2026-10-20' },
    { id: 'tr4', partner: '捷顺供应链', course: '物流平台操作', score: 78, certified: true, date: '2026-11-01' }
  ] as Training[],
  requisitions: [
    {
      id: 'rq1',
      reqNo: 'REQ20261101',
      dept: '生产部',
      material: '精密轴承 6204',
      qty: 10000,
      budget: 130,
      needDate: '2026-11-25',
      status: 'approved',
      requester: '生产·刘'
    },
    {
      id: 'rq2',
      reqNo: 'REQ20261102',
      dept: '研发部',
      material: '控制芯片 MCU-X',
      qty: 5000,
      budget: 50,
      needDate: '2026-11-30',
      status: 'draft',
      requester: '研发·陈'
    },
    {
      id: 'rq3',
      reqNo: 'REQ20261103',
      dept: '生产部',
      material: '环氧树脂 EP-200',
      qty: 120,
      budget: 220,
      needDate: '2026-11-15',
      status: 'sourced',
      requester: '生产·刘'
    },
    {
      id: 'rq4',
      reqNo: 'REQ20261104',
      dept: '设备部',
      material: '光伏组件 PV-550',
      qty: 1000,
      budget: 100,
      needDate: '2026-12-10',
      status: 'approved',
      requester: '设备·周'
    }
  ] as Requisition[],
  returns: [
    {
      id: 'rt1',
      retNo: 'RET20261101',
      poNo: 'PO20261096',
      supplier: '恒通新材',
      reason: 'IQC 不合格（合格率72%）',
      amount: 126000,
      type: '退货+红字发票',
      status: 'approved'
    },
    {
      id: 'rt2',
      retNo: 'RET20261102',
      poNo: 'PO20261090',
      supplier: '晶科新能源',
      reason: '运输破损让步接收后索赔',
      amount: 19600,
      type: '索赔',
      status: 'apply'
    },
    {
      id: 'rt3',
      retNo: 'RET20261095',
      poNo: 'PO20261085',
      supplier: '中远联合',
      reason: '服务未达标退款',
      amount: 8800,
      type: '退款',
      status: 'refunded'
    }
  ] as ReturnOrder[],
  sellOut: [
    { id: 'so1', dealer: '广联达渠道', period: '2026-11', sku: '智能装备 X1', sold: 86, amount: 110 },
    { id: 'so2', dealer: '广联达渠道', period: '2026-11', sku: '新能源组件 PV', sold: 240, amount: 33 },
    { id: 'so3', dealer: '南方联合', period: '2026-11', sku: '智能装备 X1', sold: 52, amount: 66 },
    { id: 'so4', dealer: '星驰分销', period: '2026-11', sku: '控制模块 MCU', sold: 1200, amount: 8 }
  ] as SellOut[],
  stores: [
    { id: 'st1', dealer: '广联达渠道', name: '苏州旗舰门店', city: '苏州', area: 320, status: 'open' },
    { id: 'st2', dealer: '广联达渠道', name: '合肥体验店', city: '合肥', area: 180, status: 'open' },
    { id: 'st3', dealer: '南方联合', name: '深圳中心店', city: '深圳', area: 260, status: 'renovating' },
    { id: 'st4', dealer: '北辰代理', name: '北京门店', city: '北京', area: 150, status: 'closed' }
  ] as Store[],
  jointOpps: [
    {
      id: 'jo1',
      partner: '云启信息',
      name: '某制造集团 MES 联合跟进',
      stage: 'negotiation',
      amount: 260,
      owner: '直销·张',
      crmOpp: 'OPP20261101'
    },
    {
      id: 'jo2',
      partner: '数智云图',
      name: '某零售连锁数据中台',
      stage: 'proposal',
      amount: 180,
      owner: '直销·李',
      crmOpp: 'OPP20261102'
    },
    {
      id: 'jo3',
      partner: '云启信息',
      name: '某能源企业 IoT 平台',
      stage: 'won',
      amount: 150,
      owner: '直销·张',
      crmOpp: 'OPP20261090'
    },
    {
      id: 'jo4',
      partner: '海纳百川',
      name: '某园区智能化改造',
      stage: 'lead',
      amount: 90,
      owner: '直销·王',
      crmOpp: '—'
    }
  ] as JointOpp[]
});

/*
  20261115-mavis：五个协同动作接后台路由（审计 F2）。对应集合均已登记 datasets，
  后台态走 backendWrite / 直连，绝不静默改本地假数据。
  返回值语义＝「是否发生了本地演示写入」：页面的成功提示只在演示态弹，
  后台态的成功/失败由 backendWrite 与全局请求层提示，避免假成功。
*/
export async function awardRfq(id: string, supplier: string): Promise<boolean> {
  const r = bdb.rfqs.find(x => x.id === id);
  if (!r) return false;
  if (await backendWrite(bdb.rfqs, 'update', { ...r, status: 'awarded', awardedTo: supplier })) return false;
  r.status = 'awarded';
  r.awardedTo = supplier;
  return true;
}
export async function confirmPo(id: string): Promise<boolean> {
  const p = bdb.purchaseOrders.find(x => x.id === id);
  if (!p || p.status !== 'pending') return false;
  if (await backendWrite(bdb.purchaseOrders, 'update', { ...p, status: 'confirmed' })) return false;
  p.status = 'confirmed';
  return true;
}
export async function confirmReconciliation(id: string): Promise<boolean> {
  const r = bdb.reconciliations.find(x => x.id === id);
  if (!r) return false;
  if (await backendWrite(bdb.reconciliations, 'update', { ...r, status: 'confirmed' })) return false;
  r.status = 'confirmed';
  return true;
}
export async function confirmRebate(id: string): Promise<boolean> {
  const r = bdb.rebateSettlements.find(x => x.id === id);
  if (!r || r.status !== 'calc') return false;
  if (await backendWrite(bdb.rebateSettlements, 'update', { ...r, status: 'confirmed' })) return false;
  r.status = 'confirmed';
  return true;
}
// 商机报备撞单检测：同客户+同项目已有保护期内报备 → 冲突
// 20261115-mavis：后台态直连创建以区分成功/失败——失败时返回 ok:false 且不带 conflict，
// 页面保留弹窗可重试（失败原因由全局请求层原样弹出）。
export async function registerDeal(
  input: Omit<DealReg, 'id' | 'status'>
): Promise<{ ok: boolean; conflict?: DealReg }> {
  const conflict = bdb.dealRegs.find(
    d => d.customer === input.customer && d.project === input.project && d.status === 'protected'
  );
  if (conflict) return { ok: false, conflict };
  const entity = { ...input, id: `dr${Date.now()}`, status: 'protected' as const };
  if (!demoMode.value) {
    const res = resourceOf(bdb.dealRegs);
    if (!res) {
      pushToast('error', '后台资源映射缺失，本次操作已阻止');
      return { ok: false };
    }
    try {
      await partnerCreate(res, entity);
      await reloadDataset(res);
      pushToast('success', '已同步到后台');
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
  bdb.dealRegs.unshift(entity);
  return { ok: true };
}
