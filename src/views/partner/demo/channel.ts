// 20261114-chenweihua：渠道订单与终端动销数据层（终端门店铺货率 + sell-out 订单 + POS 月度序列 + 同比环比 + 渠道结构）。
// 依赖：vue、demo/store（db / pushToast）、demo/authorization（区域/产品线词汇）、demo/pricebook（SKU 词汇）。
// 被依赖：channel-orders.vue、PvChannel* / PvStore* / PvSellout* 组件。
// 约束：铺货率/动销率/同比环比口径只在本文件；sell-out 下单必须落在门店已铺产品线内；
//       同比按「两期都有数据的伙伴」同口径比较，缺数伙伴不混入；金额万元、比率 0–1、日期 YYYY-MM-DD。
import { reactive } from 'vue';
import { PRODUCT_LINES, REGIONS, partnerName } from './authorization';
import { pdb } from './pricebook';
import { pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与状态字典
// ============================================================

export type StoreType = 'flagship' | 'specialty' | 'hardware' | 'convenience';
export type StoreStatus = 'active' | 'closed' | 'renovating';
export type SelloutStatus = 'pending' | 'shipped' | 'received' | 'returned';

export interface TerminalStore {
  id: string;
  storeNo: string;
  name: string;
  partnerId: string;
  region: string;
  city: string;
  type: StoreType;
  status: StoreStatus;
  /** 已铺 SKU 数 */
  coveredSkus: number;
  /** 目标 SKU 数 */
  targetSkus: number;
  /** 已铺产品线（sell-out 下单校验依据） */
  lines: string[];
  openedAt: string;
  lastOrderAt: string;
  closeReason?: string;
}

export interface SelloutOrder {
  id: string;
  orderNo: string;
  partnerId: string;
  storeId: string;
  sku: string;
  line: string;
  qty: number;
  /** 金额（万元） */
  amount: number;
  orderDate: string;
  status: SelloutStatus;
  returnReason?: string;
}

export interface PosMonthly {
  id: string;
  partnerId: string;
  /** YYYY-MM */
  month: string;
  /** 进货额（万元） */
  sellIn: number;
  /** 动销额（万元） */
  sellOut: number;
  /** 退货额（万元） */
  returns: number;
}

export const storeTypeLabel: Record<StoreType, string> = {
  flagship: '旗舰店',
  specialty: '专卖店',
  hardware: '五金超市',
  convenience: '便利店'
};
export const storeStatusLabel: Record<StoreStatus, string> = {
  active: '营业中',
  closed: '已闭店',
  renovating: '装修中'
};
export const storeStatusTagType: Record<StoreStatus, 'success' | 'default' | 'warning'> = {
  active: 'success',
  closed: 'default',
  renovating: 'warning'
};
export const selloutStatusLabel: Record<SelloutStatus, string> = {
  pending: '待发货',
  shipped: '已发货',
  received: '已签收',
  returned: '已退货'
};
export const selloutStatusTagType: Record<SelloutStatus, 'warning' | 'info' | 'success' | 'error'> = {
  pending: 'warning',
  shipped: 'info',
  received: 'success',
  returned: 'error'
};

/** 静默门店：连续 N 天无 sell-out 订单 */
export const SILENT_DAYS = 30;
/** 铺货率预警线：低于该值视为铺货不足 */
export const COVERAGE_WARN = 0.6;
/** 退货率预警线：退货额 / 动销额 超过该值预警 */
export const RETURN_WARN_RATIO = 0.1;
/** 待发货超时：待发货状态超过 N 天 */
export const PENDING_SHIP_DAYS = 7;
/** POS 趋势展示的月份窗口（近 6 个月） */
export const TREND_MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];

// ============================================================
// 种子（20 家终端门店：正常 / 零铺货 / 静默 / 闭店 / 装修）
// ============================================================

export const storeSeed: TerminalStore[] = [
  {
    id: 'st01',
    storeNo: 'ST-0001',
    name: '上海旗舰店',
    partnerId: 'p007',
    region: '华东',
    city: '上海',
    type: 'flagship',
    status: 'active',
    coveredSkus: 18,
    targetSkus: 20,
    lines: ['机械件', '电气件', '设备'],
    openedAt: '2024-03-10',
    lastOrderAt: '2026-11-10'
  },
  {
    id: 'st02',
    storeNo: 'ST-0002',
    name: '杭州专卖店',
    partnerId: 'p007',
    region: '华东',
    city: '杭州',
    type: 'specialty',
    status: 'active',
    coveredSkus: 14,
    targetSkus: 18,
    lines: ['机械件', '电气件', '设备'],
    openedAt: '2024-06-18',
    lastOrderAt: '2026-11-08'
  },
  {
    id: 'st03',
    storeNo: 'ST-0003',
    name: '南京五金超市',
    partnerId: 'p007',
    region: '华东',
    city: '南京',
    type: 'hardware',
    status: 'active',
    coveredSkus: 9,
    targetSkus: 16,
    lines: ['机械件'],
    openedAt: '2025-01-05',
    lastOrderAt: '2026-11-05'
  },
  // 20261114-chenweihua：静默样本——43 天无订单，铺货率也低于预警线
  {
    id: 'st04',
    storeNo: 'ST-0004',
    name: '广州便利店',
    partnerId: 'p007',
    region: '华南',
    city: '广州',
    type: 'convenience',
    status: 'active',
    coveredSkus: 5,
    targetSkus: 12,
    lines: ['电气件'],
    openedAt: '2025-04-22',
    lastOrderAt: '2026-10-02'
  },
  {
    id: 'st05',
    storeNo: 'ST-0005',
    name: '深圳旗舰店',
    partnerId: 'p008',
    region: '华南',
    city: '深圳',
    type: 'flagship',
    status: 'active',
    coveredSkus: 16,
    targetSkus: 20,
    lines: ['机械件', '化工'],
    openedAt: '2024-05-16',
    lastOrderAt: '2026-11-12'
  },
  {
    id: 'st06',
    storeNo: 'ST-0006',
    name: '武汉专卖店',
    partnerId: 'p008',
    region: '华中',
    city: '武汉',
    type: 'specialty',
    status: 'active',
    coveredSkus: 12,
    targetSkus: 18,
    lines: ['机械件', '化工'],
    openedAt: '2024-09-02',
    lastOrderAt: '2026-11-09'
  },
  {
    id: 'st07',
    storeNo: 'ST-0007',
    name: '长沙五金超市',
    partnerId: 'p008',
    region: '华中',
    city: '长沙',
    type: 'hardware',
    status: 'active',
    coveredSkus: 8,
    targetSkus: 15,
    lines: ['化工'],
    openedAt: '2025-03-11',
    lastOrderAt: '2026-11-01'
  },
  {
    id: 'st08',
    storeNo: 'ST-0008',
    name: '成都专卖店',
    partnerId: 'p008',
    region: '西南',
    city: '成都',
    type: 'specialty',
    status: 'renovating',
    coveredSkus: 6,
    targetSkus: 14,
    lines: ['包材'],
    openedAt: '2025-07-08',
    lastOrderAt: '2026-09-20'
  },
  {
    id: 'st09',
    storeNo: 'ST-0009',
    name: '北京旗舰店',
    partnerId: 'p009',
    region: '华北',
    city: '北京',
    type: 'flagship',
    status: 'active',
    coveredSkus: 15,
    targetSkus: 20,
    lines: ['机械件'],
    openedAt: '2024-04-25',
    lastOrderAt: '2026-11-11'
  },
  {
    id: 'st10',
    storeNo: 'ST-0010',
    name: '沈阳专卖店',
    partnerId: 'p009',
    region: '东北',
    city: '沈阳',
    type: 'specialty',
    status: 'active',
    coveredSkus: 10,
    targetSkus: 16,
    lines: ['机械件'],
    openedAt: '2025-02-14',
    lastOrderAt: '2026-11-06'
  },
  // 20261114-chenweihua：零铺货 + 静默样本——目标 12 个 SKU 一个没铺，91 天无订单
  {
    id: 'st11',
    storeNo: 'ST-0011',
    name: '天津五金超市',
    partnerId: 'p009',
    region: '华北',
    city: '天津',
    type: 'hardware',
    status: 'active',
    coveredSkus: 0,
    targetSkus: 12,
    lines: [],
    openedAt: '2025-09-30',
    lastOrderAt: '2026-08-15'
  },
  {
    id: 'st12',
    storeNo: 'ST-0012',
    name: '郑州专卖店',
    partnerId: 'p014',
    region: '华中',
    city: '郑州',
    type: 'specialty',
    status: 'active',
    coveredSkus: 7,
    targetSkus: 14,
    lines: ['包材'],
    openedAt: '2025-05-19',
    lastOrderAt: '2026-11-07'
  },
  {
    id: 'st13',
    storeNo: 'ST-0013',
    name: '佛山便利店',
    partnerId: 'p014',
    region: '华南',
    city: '佛山',
    type: 'convenience',
    status: 'active',
    coveredSkus: 4,
    targetSkus: 10,
    lines: ['包材'],
    openedAt: '2025-08-23',
    lastOrderAt: '2026-10-10'
  },
  {
    id: 'st14',
    storeNo: 'ST-0014',
    name: '上海跨境旗舰店',
    partnerId: 'p020',
    region: '华东',
    city: '上海',
    type: 'flagship',
    status: 'active',
    coveredSkus: 13,
    targetSkus: 18,
    lines: ['电子', '电气件'],
    openedAt: '2024-11-06',
    lastOrderAt: '2026-11-13'
  },
  {
    id: 'st15',
    storeNo: 'ST-0015',
    name: '宁波专卖店',
    partnerId: 'p020',
    region: '华东',
    city: '宁波',
    type: 'specialty',
    status: 'active',
    coveredSkus: 9,
    targetSkus: 15,
    lines: ['电子'],
    openedAt: '2025-06-12',
    lastOrderAt: '2026-11-04'
  },
  {
    id: 'st16',
    storeNo: 'ST-0016',
    name: '南京旗舰店',
    partnerId: 'p024',
    region: '华东',
    city: '南京',
    type: 'flagship',
    status: 'active',
    coveredSkus: 17,
    targetSkus: 20,
    lines: ['机械件', '电气件', '电子'],
    openedAt: '2024-08-28',
    lastOrderAt: '2026-11-12'
  },
  {
    id: 'st17',
    storeNo: 'ST-0017',
    name: '北京专卖店',
    partnerId: 'p024',
    region: '华北',
    city: '北京',
    type: 'specialty',
    status: 'active',
    coveredSkus: 11,
    targetSkus: 16,
    lines: ['机械件', '电气件'],
    openedAt: '2025-01-26',
    lastOrderAt: '2026-11-09'
  },
  {
    id: 'st18',
    storeNo: 'ST-0018',
    name: '广州五金超市',
    partnerId: 'p024',
    region: '华南',
    city: '广州',
    type: 'hardware',
    status: 'closed',
    coveredSkus: 8,
    targetSkus: 14,
    lines: ['化工'],
    openedAt: '2024-12-15',
    lastOrderAt: '2026-09-30',
    closeReason: '租约到期闭店'
  },
  {
    id: 'st19',
    storeNo: 'ST-0019',
    name: '上海专卖店',
    partnerId: 'p003',
    region: '华东',
    city: '上海',
    type: 'specialty',
    status: 'active',
    coveredSkus: 10,
    targetSkus: 16,
    lines: ['化工', '包材'],
    openedAt: '2025-04-07',
    lastOrderAt: '2026-11-08'
  },
  {
    id: 'st20',
    storeNo: 'ST-0020',
    name: '青岛便利店',
    partnerId: 'p003',
    region: '华北',
    city: '青岛',
    type: 'convenience',
    status: 'active',
    coveredSkus: 3,
    targetSkus: 10,
    lines: ['包材'],
    openedAt: '2025-10-18',
    lastOrderAt: '2026-10-05'
  }
];

// ============================================================
// 种子（22 条 sell-out 订单：正常 / 闭店下单 / 未铺货下单 / 待发货超时 / 退货）
// ============================================================

export const selloutSeed: SelloutOrder[] = [
  {
    id: 'so01',
    orderNo: 'SO20261108001',
    partnerId: 'p007',
    storeId: 'st01',
    sku: 'JX-6205',
    line: '机械件',
    qty: 120,
    amount: 36,
    orderDate: '2026-11-08',
    status: 'received'
  },
  {
    id: 'so02',
    orderNo: 'SO20261110002',
    partnerId: 'p007',
    storeId: 'st01',
    sku: 'DQ-750W',
    line: '电气件',
    qty: 80,
    amount: 24,
    orderDate: '2026-11-10',
    status: 'shipped'
  },
  {
    id: 'so03',
    orderNo: 'SO20261109003',
    partnerId: 'p007',
    storeId: 'st02',
    sku: 'JX-6205',
    line: '机械件',
    qty: 60,
    amount: 18,
    orderDate: '2026-11-09',
    status: 'received'
  },
  // 20261114-chenweihua：待发货超时样本——9 天未发货
  {
    id: 'so04',
    orderNo: 'SO20261105004',
    partnerId: 'p007',
    storeId: 'st03',
    sku: 'JX-6205',
    line: '机械件',
    qty: 40,
    amount: 12,
    orderDate: '2026-11-05',
    status: 'pending'
  },
  {
    id: 'so05',
    orderNo: 'SO20261112005',
    partnerId: 'p008',
    storeId: 'st05',
    sku: 'HG-46',
    line: '化工',
    qty: 200,
    amount: 30,
    orderDate: '2026-11-12',
    status: 'received'
  },
  // 20261114-chenweihua：闭店后下单样本——门店 2026-09-30 已闭店，历史留痕供整改
  {
    id: 'so06',
    orderNo: 'SO20261005006',
    partnerId: 'p008',
    storeId: 'st18',
    sku: 'BC-5L',
    line: '包材',
    qty: 50,
    amount: 8,
    orderDate: '2026-10-05',
    status: 'received'
  },
  {
    id: 'so07',
    orderNo: 'SO20261109007',
    partnerId: 'p008',
    storeId: 'st06',
    sku: 'JX-6205',
    line: '机械件',
    qty: 90,
    amount: 27,
    orderDate: '2026-11-09',
    status: 'shipped'
  },
  {
    id: 'so08',
    orderNo: 'SO20261101008',
    partnerId: 'p008',
    storeId: 'st07',
    sku: 'HG-46',
    line: '化工',
    qty: 100,
    amount: 15,
    orderDate: '2026-11-01',
    status: 'received'
  },
  // 20261114-chenweihua：未铺货下单样本——南京五金超市只铺了机械件，电气件订单属越铺货
  {
    id: 'so09',
    orderNo: 'SO20261103009',
    partnerId: 'p007',
    storeId: 'st03',
    sku: 'DQ-750W',
    line: '电气件',
    qty: 30,
    amount: 9,
    orderDate: '2026-11-03',
    status: 'received'
  },
  {
    id: 'so10',
    orderNo: 'SO20261111010',
    partnerId: 'p009',
    storeId: 'st09',
    sku: 'JX-6205',
    line: '机械件',
    qty: 110,
    amount: 33,
    orderDate: '2026-11-11',
    status: 'received'
  },
  {
    id: 'so11',
    orderNo: 'SO20261106011',
    partnerId: 'p009',
    storeId: 'st10',
    sku: 'JX-6205',
    line: '机械件',
    qty: 70,
    amount: 21,
    orderDate: '2026-11-06',
    status: 'shipped'
  },
  // 20261114-chenweihua：多重异常样本——零铺货门店 + 未铺产品线 + 待发货 12 天
  {
    id: 'so12',
    orderNo: 'SO20261102012',
    partnerId: 'p009',
    storeId: 'st11',
    sku: 'JX-6205',
    line: '机械件',
    qty: 20,
    amount: 6,
    orderDate: '2026-11-02',
    status: 'pending'
  },
  {
    id: 'so13',
    orderNo: 'SO20261107013',
    partnerId: 'p014',
    storeId: 'st12',
    sku: 'BC-5L',
    line: '包材',
    qty: 90,
    amount: 13.5,
    orderDate: '2026-11-07',
    status: 'received'
  },
  {
    id: 'so14',
    orderNo: 'SO20261113014',
    partnerId: 'p020',
    storeId: 'st14',
    sku: 'DZ-48V',
    line: '电子',
    qty: 60,
    amount: 28,
    orderDate: '2026-11-13',
    status: 'shipped'
  },
  {
    id: 'so15',
    orderNo: 'SO20261028015',
    partnerId: 'p020',
    storeId: 'st15',
    sku: 'DZ-48V',
    line: '电子',
    qty: 40,
    amount: 18.6,
    orderDate: '2026-10-28',
    status: 'returned',
    returnReason: '批次外观缺陷，整批退回'
  },
  {
    id: 'so16',
    orderNo: 'SO20261112016',
    partnerId: 'p024',
    storeId: 'st16',
    sku: 'JX-6205',
    line: '机械件',
    qty: 150,
    amount: 45,
    orderDate: '2026-11-12',
    status: 'received'
  },
  {
    id: 'so17',
    orderNo: 'SO20261110017',
    partnerId: 'p024',
    storeId: 'st16',
    sku: 'DQ-750W',
    line: '电气件',
    qty: 100,
    amount: 30,
    orderDate: '2026-11-10',
    status: 'pending'
  },
  {
    id: 'so18',
    orderNo: 'SO20261109018',
    partnerId: 'p024',
    storeId: 'st17',
    sku: 'JX-6205',
    line: '机械件',
    qty: 80,
    amount: 24,
    orderDate: '2026-11-09',
    status: 'received'
  },
  {
    id: 'so19',
    orderNo: 'SO20261108019',
    partnerId: 'p003',
    storeId: 'st19',
    sku: 'HG-46',
    line: '化工',
    qty: 120,
    amount: 18,
    orderDate: '2026-11-08',
    status: 'received'
  },
  {
    id: 'so20',
    orderNo: 'SO20261104020',
    partnerId: 'p003',
    storeId: 'st19',
    sku: 'BC-5L',
    line: '包材',
    qty: 60,
    amount: 9,
    orderDate: '2026-11-04',
    status: 'shipped'
  },
  {
    id: 'so21',
    orderNo: 'SO20261106021',
    partnerId: 'p007',
    storeId: 'st02',
    sku: 'SB-Y385',
    line: '设备',
    qty: 5,
    amount: 25,
    orderDate: '2026-11-06',
    status: 'received'
  },
  {
    id: 'so22',
    orderNo: 'SO20261111022',
    partnerId: 'p020',
    storeId: 'st14',
    sku: 'DQ-BP55',
    line: '电气件',
    qty: 45,
    amount: 16,
    orderDate: '2026-11-11',
    status: 'pending'
  }
];

// ============================================================
// 种子（POS 月度序列：近 6 个月 + 去年同月；p003 缺去年同月、p009 七月零动销、
//       p014 十一月动销>进货（消化库存）、p020 十月高退货）
// ============================================================

const posRaw: [string, string, number, number, number][] = [
  ['p007', '2025-11', 620, 560, 12],
  ['p007', '2026-06', 640, 580, 14],
  ['p007', '2026-07', 660, 600, 10],
  ['p007', '2026-08', 680, 610, 16],
  ['p007', '2026-09', 700, 640, 12],
  ['p007', '2026-10', 720, 660, 15],
  ['p007', '2026-11', 750, 690, 13],
  ['p008', '2025-11', 480, 430, 10],
  ['p008', '2026-06', 500, 450, 12],
  ['p008', '2026-07', 520, 470, 9],
  ['p008', '2026-08', 530, 480, 11],
  ['p008', '2026-09', 550, 500, 13],
  ['p008', '2026-10', 560, 510, 12],
  ['p008', '2026-11', 580, 530, 10],
  ['p009', '2025-11', 300, 270, 8],
  ['p009', '2026-06', 310, 280, 7],
  ['p009', '2026-07', 320, 0, 0],
  ['p009', '2026-08', 330, 290, 9],
  ['p009', '2026-09', 340, 300, 8],
  ['p009', '2026-10', 350, 310, 10],
  ['p009', '2026-11', 360, 320, 9],
  ['p014', '2025-11', 60, 55, 2],
  ['p014', '2026-06', 62, 56, 2],
  ['p014', '2026-07', 64, 58, 3],
  ['p014', '2026-08', 66, 60, 2],
  ['p014', '2026-09', 68, 62, 3],
  ['p014', '2026-10', 70, 64, 2],
  ['p014', '2026-11', 30, 45, 4],
  ['p020', '2025-11', 260, 230, 6],
  ['p020', '2026-06', 270, 240, 7],
  ['p020', '2026-07', 280, 250, 6],
  ['p020', '2026-08', 290, 260, 8],
  ['p020', '2026-09', 300, 270, 7],
  ['p020', '2026-10', 310, 52, 8],
  ['p020', '2026-11', 320, 280, 6],
  ['p024', '2025-11', 500, 450, 11],
  ['p024', '2026-06', 520, 470, 12],
  ['p024', '2026-07', 540, 490, 10],
  ['p024', '2026-08', 560, 510, 13],
  ['p024', '2026-09', 580, 530, 12],
  ['p024', '2026-10', 600, 550, 14],
  ['p024', '2026-11', 620, 570, 12],
  ['p003', '2026-06', 150, 135, 4],
  ['p003', '2026-07', 155, 140, 5],
  ['p003', '2026-08', 160, 145, 4],
  ['p003', '2026-09', 165, 150, 5],
  ['p003', '2026-10', 170, 155, 4],
  ['p003', '2026-11', 175, 160, 5]
];

export const posSeed: PosMonthly[] = posRaw.map(([partnerId, month, sellIn, sellOut, returns], i) => ({
  id: `pm${String(i + 1).padStart(2, '0')}`,
  partnerId,
  month,
  sellIn,
  sellOut,
  returns
}));

export const cdb = reactive({
  stores: storeSeed.map(s => ({ ...s, lines: [...s.lines] })),
  orders: selloutSeed.map(o => ({ ...o })),
  pos: posSeed.map(p => ({ ...p }))
});

export function resetChannel(): void {
  cdb.stores = storeSeed.map(s => ({ ...s, lines: [...s.lines] }));
  cdb.orders = selloutSeed.map(o => ({ ...o }));
  cdb.pos = posSeed.map(p => ({ ...p }));
}

// ============================================================
// 派生口径（阈值与判定只在这里）
// ============================================================

let seq = 8000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentMonth(): string {
  return today().slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function storeOf(id: string): TerminalStore | undefined {
  return cdb.stores.find(s => s.id === id);
}

export { partnerName };

/** 门店铺货率：已铺 SKU / 目标 SKU（目标为 0 返回 0，异常另行校验） */
export function coverageOf(s: TerminalStore): number {
  return s.targetSkus > 0 ? s.coveredSkus / s.targetSkus : 0;
}

/** 伙伴铺货率：营业中门店的 已铺合计 / 目标合计（加权，避免小店拉偏） */
export function partnerCoverage(partnerId: string): number {
  const stores = cdb.stores.filter(s => s.partnerId === partnerId && s.status === 'active');
  const covered = stores.reduce((t, s) => t + s.coveredSkus, 0);
  const target = stores.reduce((t, s) => t + s.targetSkus, 0);
  return target > 0 ? covered / target : 0;
}

function daysSince(date: string): number {
  return Math.round((new Date(today()).getTime() - new Date(date).getTime()) / 86400000);
}

/** 静默门店：营业中且超过 SILENT_DAYS 天无订单 */
export function isSilent(s: TerminalStore): boolean {
  return s.status === 'active' && daysSince(s.lastOrderAt) > SILENT_DAYS;
}

/** 距最近一次动销的天数（展示用，判定仍走 isSilent） */
export function silentDaysOf(s: TerminalStore): number {
  return daysSince(s.lastOrderAt);
}

export function silentStores(): TerminalStore[] {
  return cdb.stores.filter(isSilent);
}

/** 铺货不足门店：营业中且铺货率低于预警线（含零铺货） */
export function lowCoverageStores(): TerminalStore[] {
  return cdb.stores.filter(s => s.status === 'active' && coverageOf(s) < COVERAGE_WARN);
}

export function posOf(partnerId: string, month: string): PosMonthly | undefined {
  return cdb.pos.find(p => p.partnerId === partnerId && p.month === month);
}

export interface MonthTotal {
  sellIn: number;
  sellOut: number;
  returns: number;
}

/** 月度合计；partnerId 为空时汇总全部伙伴 */
export function monthTotal(month: string, partnerId?: string | null): MonthTotal {
  const rows = cdb.pos.filter(p => p.month === month && (!partnerId || p.partnerId === partnerId));
  return {
    sellIn: rows.reduce((t, p) => t + p.sellIn, 0),
    sellOut: rows.reduce((t, p) => t + p.sellOut, 0),
    returns: rows.reduce((t, p) => t + p.returns, 0)
  };
}

/**
 * 同口径环比/同比：只比较「两期都有数据」的伙伴，缺数伙伴不混入，
 * 否则「今年新增伙伴」会被误算成增长。基期为 0 或缺失返回 null。
 */
export function compareRatio(baseMonth: string, partnerId?: string | null): number | null {
  const cur = currentMonth();
  const curPartners = new Set(
    cdb.pos.filter(p => p.month === cur && (!partnerId || p.partnerId === partnerId)).map(p => p.partnerId)
  );
  const basePartners = new Set(
    cdb.pos.filter(p => p.month === baseMonth && (!partnerId || p.partnerId === partnerId)).map(p => p.partnerId)
  );
  const common = [...curPartners].filter(id => basePartners.has(id));
  if (!common.length) return null;
  const sum = (month: string) =>
    cdb.pos.filter(p => p.month === month && common.includes(p.partnerId)).reduce((t, p) => t + p.sellOut, 0);
  const base = sum(baseMonth);
  if (base <= 0) return null;
  return Number(((sum(cur) - base) / base).toFixed(4));
}

export function momRatio(partnerId?: string | null): number | null {
  return compareRatio(shiftMonth(currentMonth(), -1), partnerId);
}

export function yoyRatio(partnerId?: string | null): number | null {
  return compareRatio(shiftMonth(currentMonth(), -12), partnerId);
}

/** 动销率：动销 / 进货（进货为 0 返回 null） */
export function sellThroughRate(month: string, partnerId?: string | null): number | null {
  const t = monthTotal(month, partnerId);
  return t.sellIn > 0 ? Number((t.sellOut / t.sellIn).toFixed(4)) : null;
}

/** 退货率：退货 / 动销（动销为 0 返回 null） */
export function returnRate(month: string, partnerId?: string | null): number | null {
  const t = monthTotal(month, partnerId);
  return t.sellOut > 0 ? Number((t.returns / t.sellOut).toFixed(4)) : null;
}

/** POS 趋势：近 6 个月逐月合计 */
export function posTrend(partnerId?: string | null): { month: string; total: MonthTotal }[] {
  return TREND_MONTHS.map(month => ({ month, total: monthTotal(month, partnerId) }));
}

/** 渠道结构：按伙伴的本月动销份额 */
export function structureByPartner(): { label: string; value: number }[] {
  const cur = currentMonth();
  const ids = [...new Set(cdb.pos.filter(p => p.month === cur).map(p => p.partnerId))];
  return ids
    .map(id => ({ label: partnerName(id), value: monthTotal(cur, id).sellOut }))
    .sort((a, b) => b.value - a.value);
}

/** 渠道结构：sell-out 订单按门店区域分布（金额） */
export function structureByRegion(): { label: string; value: number }[] {
  return REGIONS.map(region => ({
    label: region,
    value: cdb.orders
      .filter(o => storeOf(o.storeId)?.region === region && o.status !== 'returned')
      .reduce((t, o) => t + o.amount, 0)
  })).filter(x => x.value > 0);
}

/** 渠道结构：门店类型分布（门店数） */
export function structureByStoreType(): { label: string; value: number }[] {
  return (Object.keys(storeTypeLabel) as StoreType[])
    .map(type => ({ label: storeTypeLabel[type], value: cdb.stores.filter(s => s.type === type).length }))
    .filter(x => x.value > 0);
}

/**
 * sell-out 下单校验（单一口径）：门店必须属于该伙伴且营业中，产品线必须已铺货。
 * 历史异常订单允许存在于种子作整改对象，新单在入口一律拦截。
 */
export function checkSellout(input: {
  partnerId: string;
  storeId: string;
  line: string;
  sku?: string;
  qty?: number;
  amount?: number;
}): string[] {
  const issues: string[] = [];
  const store = storeOf(input.storeId);
  if (!store) return ['门店不存在'];
  if (store.partnerId !== input.partnerId) issues.push(`门店「${store.name}」不属于该伙伴`);
  if (store.status === 'closed') issues.push(`门店已闭店：${store.closeReason ?? '原因未记录'}`);
  if (store.status === 'renovating') issues.push('门店装修中，暂停下单');
  if (!store.lines.includes(input.line)) {
    issues.push(`产品线「${input.line}」未在该门店铺货（已铺：${store.lines.join(' / ') || '无'}）`);
  }
  if (!input.sku) issues.push('未选择 SKU');
  else if (!pdb.prices.some(p => p.sku === input.sku)) issues.push(`SKU「${input.sku}」不在价盘内`);
  if (input.qty !== undefined && input.qty <= 0) issues.push('数量必须大于 0');
  if (input.amount !== undefined && input.amount <= 0) issues.push('金额必须大于 0');
  return issues;
}

export function selloutIssuesOf(o: SelloutOrder): string[] {
  return checkSellout({ partnerId: o.partnerId, storeId: o.storeId, line: o.line, sku: o.sku });
}

/** 待发货超时 */
export function isPendingOverdue(o: SelloutOrder): boolean {
  return o.status === 'pending' && daysSince(o.orderDate) > PENDING_SHIP_DAYS;
}

/** 待发货已等待天数（展示用，判定仍走 isPendingOverdue） */
export function pendingDaysOf(o: SelloutOrder): number {
  return daysSince(o.orderDate);
}

export function channelMetrics(): {
  monthSellOut: number;
  mom: number | null;
  yoy: number | null;
  avgCoverage: number;
  activeStores: number;
  silentCount: number;
  returnRate: number | null;
  throughRate: number | null;
  orderCount: number;
  violationOrders: number;
  pendingOverdue: number;
} {
  const cur = currentMonth();
  const active = cdb.stores.filter(s => s.status === 'active');
  const avg = active.length ? active.reduce((t, s) => t + coverageOf(s), 0) / active.length : 0;
  return {
    monthSellOut: monthTotal(cur).sellOut,
    mom: momRatio(),
    yoy: yoyRatio(),
    avgCoverage: Number(avg.toFixed(4)),
    activeStores: active.length,
    silentCount: silentStores().length,
    returnRate: returnRate(cur),
    throughRate: sellThroughRate(cur),
    orderCount: cdb.orders.length,
    violationOrders: cdb.orders.filter(o => selloutIssuesOf(o).length > 0).length,
    pendingOverdue: cdb.orders.filter(isPendingOverdue).length
  };
}

// ============================================================
// 动作（校验失败 pushToast 点名原因并返回 false，弹窗不关）
// ============================================================

export async function createSelloutOrder(input: {
  partnerId: string;
  storeId: string;
  sku: string;
  line: string;
  qty: number;
  amount: number;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  if (!input.partnerId || !input.storeId) {
    pushToast('warning', '请先选择伙伴与终端门店');
    return false;
  }
  const issues = checkSellout({ ...input });
  if (issues.length) {
    pushToast('warning', `下单被拦截：${issues.join('；')}`);
    return false;
  }
  cdb.orders.unshift({
    id: nextId('so'),
    orderNo: `SO${today().replace(/-/g, '')}${String(seq).slice(-3)}`,
    partnerId: input.partnerId,
    storeId: input.storeId,
    sku: input.sku,
    line: input.line,
    qty: input.qty,
    amount: input.amount,
    orderDate: today(),
    status: 'pending'
  });
  const store = storeOf(input.storeId);
  if (store) store.lastOrderAt = today();
  pushToast('success', '终端订单已创建，待发货');
  return true;
}

export async function shipOrder(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = cdb.orders.find(x => x.id === id);
  if (!o || o.status !== 'pending') {
    pushToast('warning', '只有待发货的订单可以发货');
    return false;
  }
  o.status = 'shipped';
  pushToast('success', `订单 ${o.orderNo} 已发货`);
  return true;
}

export async function receiveOrder(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = cdb.orders.find(x => x.id === id);
  if (!o || o.status !== 'shipped') {
    pushToast('warning', '只有已发货的订单可以签收');
    return false;
  }
  o.status = 'received';
  pushToast('success', `订单 ${o.orderNo} 已签收`);
  return true;
}

export async function returnOrder(id: string, reason: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = cdb.orders.find(x => x.id === id);
  if (!o || o.status !== 'received') {
    pushToast('warning', '只有已签收的订单可以退货');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写退货原因，动销口径要能追溯');
    return false;
  }
  o.status = 'returned';
  o.returnReason = reason.trim();
  // 20261114-chenweihua：退货额计入伙伴当月 POS 退货，退货率与订单台账同源，避免「退了货但退货率不动」
  const cur = currentMonth();
  const pos = cdb.pos.find(p => p.partnerId === o.partnerId && p.month === cur);
  if (pos) pos.returns = Number((pos.returns + o.amount).toFixed(2));
  else
    cdb.pos.push({ id: nextId('pos'), partnerId: o.partnerId, month: cur, sellIn: 0, sellOut: 0, returns: o.amount });
  pushToast('success', `订单 ${o.orderNo} 已退货，动销与退货率将同步更新`);
  return true;
}

/** 扩铺：给门店新增一条产品线，已铺 SKU 按每线 4 个递增（不超过目标） */
export async function expandCoverage(storeId: string, line: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = storeOf(storeId);
  if (!s) {
    pushToast('warning', '门店不存在');
    return false;
  }
  if (s.status === 'closed') {
    pushToast('warning', '已闭店门店不能扩铺，请先重新开店');
    return false;
  }
  if (!line) {
    pushToast('warning', '请选择要铺货的产品线');
    return false;
  }
  if (s.lines.includes(line)) {
    pushToast('warning', `产品线「${line}」已铺货，无需重复扩铺`);
    return false;
  }
  s.lines.push(line);
  s.coveredSkus = Math.min(s.targetSkus, s.coveredSkus + 4);
  pushToast('success', `「${s.name}」已铺货「${line}」，铺货率提升至 ${(coverageOf(s) * 100).toFixed(0)}%`);
  return true;
}

export async function closeStore(id: string, reason: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = storeOf(id);
  if (!s || s.status === 'closed') {
    pushToast('warning', '该门店已闭店或不存在');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写闭店原因，渠道结构要能追溯');
    return false;
  }
  s.status = 'closed';
  s.closeReason = reason.trim();
  pushToast('success', `门店「${s.name}」已闭店，新订单将被拦截`);
  return true;
}

export async function reopenStore(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = storeOf(id);
  if (!s || s.status === 'active') {
    pushToast('warning', '只有闭店或装修中的门店可以恢复营业');
    return false;
  }
  const was = s.status;
  s.status = 'active';
  s.closeReason = undefined;
  pushToast('success', was === 'closed' ? `门店「${s.name}」已重新营业` : `门店「${s.name}」装修完成，恢复营业`);
  return true;
}

/** SKU 选项：复用价盘 SKU，跨域同词汇；附带品类供下单联动 */
export function skuOptions(): { label: string; value: string; line: string }[] {
  return pdb.prices.map(p => ({ label: `${p.sku} ${p.product}`, value: p.sku, line: p.category }));
}

export { PRODUCT_LINES };
