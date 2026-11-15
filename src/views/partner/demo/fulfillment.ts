// 20261114-chenweihua：采购订单履约协同数据层（订单 → 里程碑 → ASN 到货 → 质检 → 变更审批的闭环）。
// 依赖：vue、demo/store(db/pushToast)。被依赖：采购订单履约协同演示页与三个子组件。
// 约束：OTIF、逾期、一次合格率、平均交付周期等判定口径只允许出现在本文件，
//       页面不得自算；让步接收必须留理由；变更必须走审批后才回写订单。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型
// ============================================================

/** 采购订单状态：草稿 → 已确认 → 生产中 → 已发运 → 部分收货 → 已收货 → 已关闭（可取消） */
export type OrderStatus =
  'draft' | 'confirmed' | 'producing' | 'shipped' | 'partial_received' | 'received' | 'closed' | 'cancelled';

export interface OrderItem {
  product: string;
  sku: string;
  qty: number;
  /** 单价（元/件） */
  unitPrice: number;
  /** 行金额（万元），由数量与单价折算 */
  amount: number;
}

export interface PurchaseOrder {
  id: string;
  poNo: string;
  partnerId: string;
  /** 关联寻源单号；无来源单的订单留空 */
  rfqId?: string;
  items: OrderItem[];
  status: OrderStatus;
  /** 下单日期 */
  orderDate: string;
  /** 承诺交期 */
  promisedDate: string;
  /** 实际收货日期 */
  receivedDate?: string;
  buyer: string;
  /** 订单总额（万元） */
  totalAmount: number;
  deliveryAddress: string;
  remark: string;
  /** 变更申请次数 */
  changeCount: number;
}

export interface DeliveryMilestone {
  id: string;
  poId: string;
  name: string;
  planDate: string;
  actualDate?: string;
  status: 'pending' | 'doing' | 'done' | 'delayed';
  owner: string;
}

export interface Asn {
  id: string;
  asnNo: string;
  poId: string;
  partnerId: string;
  /** 发运日期 */
  shipDate: string;
  /** 预计到货日期 */
  eta: string;
  items: { sku: string; qty: number; batch: string }[];
  status: 'in_transit' | 'arrived' | 'received' | 'rejected';
  /** 实际收货数量 */
  receivedQty: number;
}

export interface QualityCheck {
  id: string;
  asnId: string;
  poId: string;
  partnerId: string;
  /** 检验类型：如 外观 / 尺寸 / 性能 */
  checkType: string;
  result: 'pass' | 'conditional' | 'fail';
  inspectedQty: number;
  defectQty: number;
  conclusion: string;
  inspector: string;
  checkedAt: string;
  /** 让步接收：不合格但仍收货，必须记录理由 */
  concession: boolean;
  concessionReason?: string;
}

export interface OrderChange {
  id: string;
  poId: string;
  type: 'qty' | 'price' | 'delivery';
  before: string;
  after: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  applicant: string;
  appliedAt: string;
  approver?: string;
}

/** 质检登记入参（表单与动作共用同一份结构，页面不重复定义） */
export interface QcInput {
  asnId: string;
  checkType: string;
  result: QualityCheck['result'];
  inspectedQty: number;
  defectQty: number;
  conclusion: string;
  inspector: string;
  concession: boolean;
  concessionReason: string;
}

/**
 * 表单字段口径：订单要填哪些字段、每个字段什么控件，属于订单域知识，
 * 放数据层让页面只负责渲染，避免两处各写一份字段清单而走样。
 */
export interface OrderFormField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select' | 'date';
  /** 下拉项来源键：partner=伙伴、changeType=变更类型、asn=到货单 */
  optionsFrom?: 'partner' | 'changeType' | 'asn';
  placeholder?: string;
}

/** 三类表单的字段清单（质检登记表在 PvQcPanel 内，自带字段） */
export const ORDER_FORM_FIELDS: Record<'create' | 'receive' | 'change', OrderFormField[]> = {
  create: [
    { key: 'partnerId', label: '供应商伙伴', type: 'select', optionsFrom: 'partner' },
    { key: 'rfqId', label: '关联询价单', type: 'text', placeholder: '选填，如 rfq001；直接下单留空' },
    { key: 'product', label: '物料名称', type: 'text', placeholder: '如：精密轴承组件' },
    { key: 'sku', label: 'SKU', type: 'text', placeholder: '如：SKU-BRG-01' },
    { key: 'qty', label: '数量', type: 'number' },
    { key: 'unitPrice', label: '单价(元)', type: 'number' },
    { key: 'promisedDate', label: '承诺交期', type: 'date' },
    { key: 'buyer', label: '采购员', type: 'text' },
    { key: 'remark', label: '备注', type: 'textarea', placeholder: '如：按 rfq001 授标份额 70% 下单' }
  ],
  receive: [
    { key: 'asnId', label: '到货单', type: 'select', optionsFrom: 'asn' },
    { key: 'qty', label: '收货数量', type: 'number' }
  ],
  change: [
    { key: 'type', label: '变更类型', type: 'select', optionsFrom: 'changeType' },
    { key: 'before', label: '变更前', type: 'text' },
    { key: 'after', label: '变更后', type: 'text', placeholder: '数量 / 单价填数字，交期填 yyyy-MM-dd' },
    { key: 'reason', label: '变更原因', type: 'textarea', placeholder: '如：上游原料停产，交期顺延 10 天' }
  ]
};

/** 表单可能用到的全部键：切换弹窗时统一清空，避免上一模式的残留值被提交 */
export const ORDER_FORM_KEYS =
  'partnerId rfqId product sku qty unitPrice promisedDate buyer remark asnId type before after reason poId'.split(' ');

// ============================================================
// 字典（页面文案一律从这里取，不在页面自造）
// ============================================================

export const orderStatusLabel: Record<OrderStatus, string> = {
  draft: '草稿',
  confirmed: '已确认',
  producing: '生产中',
  shipped: '已发运',
  partial_received: '部分收货',
  received: '已收货',
  closed: '已关闭',
  cancelled: '已取消'
};

/** 状态标签色（与 Naive NTag 的 type 对齐，页面不另写映射） */
export const orderStatusTagType: Record<OrderStatus, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  draft: 'default',
  confirmed: 'info',
  producing: 'warning',
  shipped: 'info',
  partial_received: 'warning',
  received: 'success',
  closed: 'default',
  cancelled: 'error'
};

export const milestoneStatusLabel: Record<DeliveryMilestone['status'], string> = {
  pending: '未开始',
  doing: '进行中',
  done: '已完成',
  delayed: '已延期'
};

/** 里程碑标签色 */
export const milestoneStatusTagType: Record<
  DeliveryMilestone['status'],
  'default' | 'info' | 'warning' | 'success' | 'error'
> = {
  pending: 'default',
  doing: 'info',
  delayed: 'error',
  done: 'success'
};

export const asnStatusLabel: Record<Asn['status'], string> = {
  in_transit: '在途',
  arrived: '已到货',
  received: '已收货',
  rejected: '已拒收'
};

export const qcResultLabel: Record<QualityCheck['result'], string> = {
  pass: '合格',
  conditional: '有条件合格',
  fail: '不合格'
};

export const changeTypeLabel: Record<OrderChange['type'], string> = {
  qty: '数量变更',
  price: '价格变更',
  delivery: '交期变更'
};

export const changeStatusLabel: Record<OrderChange['status'], string> = {
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回'
};

/** 在执行订单（未完成、未取消）的状态集合 */
export const ACTIVE_ORDER_STATUS: OrderStatus[] = ['confirmed', 'producing', 'shipped', 'partial_received'];

/** 判定为「已完成交付判定」的状态（用于 OTIF 分母） */
export const SETTLED_ORDER_STATUS: OrderStatus[] = ['received', 'closed'];

/** 订单金额低于该值（万元）视为极小额订单，不纳入金额类考核 */
export const TINY_ORDER_AMOUNT = 0.05;

// ============================================================
// 种子数据
// ============================================================

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 伙伴收货地址（与主档伙伴一一对应，缺地址时按伙伴主档兜底） */
const ADDRESS_MAP: Record<string, string> = {
  p001: '苏州工业园区星湖街 107 号',
  p003: '常州新北区长江路 88 号',
  p007: '北京海淀区中关村南大街 5 号',
  p008: '深圳南山区科技园科苑路 19 号',
  p011: '苏州生物医药产业园桑田路 31 号',
  p012: '合肥高新区望江西路 800 号',
  p016: '广州天河区天河北路 233 号',
  p018: '武汉东湖高新科技二路 66 号',
  p019: '杭州萧山区市心北路 288 号',
  p024: '成都武侯区天府大道 966 号'
};

interface RawOrder {
  id: string;
  partnerId: string;
  rfqId?: string;
  items: { product: string; sku: string; qty: number; unitPrice: number }[];
  status: OrderStatus;
  /** 下单日期偏移（天） */
  orderDate: number;
  /** 承诺交期偏移（天） */
  promisedDate: number;
  /** 实际收货日期偏移（天） */
  receivedDate?: number;
  buyer: string;
  remark: string;
  changeCount: number;
}

const rawOrders: RawOrder[] = [
  {
    id: 'po001',
    partnerId: 'p001',
    rfqId: 'rfq001',
    items: [{ product: '精密轴承组件', sku: 'SKU-BRG-01', qty: 5000, unitPrice: 86.4 }],
    status: 'received',
    orderDate: -45,
    promisedDate: -30,
    receivedDate: -28,
    buyer: '采购部·周敏',
    remark: '按 rfq001 授标份额 70% 下单',
    changeCount: 1
  },
  {
    id: 'po002',
    partnerId: 'p001',
    items: [
      { product: '轴承座', sku: 'SKU-BRG-02', qty: 1200, unitPrice: 120 },
      { product: '密封圈', sku: 'SKU-SEAL-01', qty: 8000, unitPrice: 3.2 }
    ],
    status: 'partial_received',
    orderDate: -40,
    promisedDate: -10,
    buyer: '采购部·周敏',
    remark: '密封圈供应商缺料，分批发运',
    changeCount: 1
  },
  {
    id: 'po003',
    partnerId: 'p003',
    rfqId: 'rfq001',
    items: [{ product: '精密轴承组件', sku: 'SKU-BRG-01', qty: 2100, unitPrice: 90.48 }],
    status: 'producing',
    orderDate: -30,
    promisedDate: 15,
    buyer: '采购部·周敏',
    remark: '备供份额 30%',
    changeCount: 1
  },
  {
    id: 'po004',
    partnerId: 'p003',
    items: [{ product: '复合材料板', sku: 'SKU-CMP-01', qty: 900, unitPrice: 168 }],
    status: 'shipped',
    orderDate: -25,
    promisedDate: -5,
    buyer: '采购部·林川',
    remark: '承运商爆仓，发运延误',
    changeCount: 1
  },
  {
    id: 'po005',
    partnerId: 'p007',
    rfqId: 'rfq006',
    items: [{ product: '渠道促销物料', sku: 'SKU-MKT-01', qty: 500, unitPrice: 26 }],
    status: 'draft',
    orderDate: -2,
    promisedDate: 30,
    buyer: '渠道管理部·孙涛',
    remark: '待询价确认后下达',
    changeCount: 0
  },
  {
    id: 'po006',
    partnerId: 'p007',
    items: [{ product: '门店陈列货架', sku: 'SKU-MKT-02', qty: 200, unitPrice: 25 }],
    status: 'confirmed',
    orderDate: -10,
    promisedDate: 20,
    buyer: '渠道管理部·孙涛',
    remark: '广联达渠道年度陈列补货',
    changeCount: 0
  },
  {
    id: 'po007',
    partnerId: 'p008',
    rfqId: 'rfq002',
    items: [{ product: '复合材料板', sku: 'SKU-CMP-01', qty: 3000, unitPrice: 88 }],
    status: 'received',
    orderDate: -60,
    promisedDate: -50,
    receivedDate: -52,
    buyer: '采购部·周敏',
    remark: '来料检验一次通过，但到货晚于承诺',
    changeCount: 1
  },
  {
    id: 'po008',
    partnerId: 'p008',
    items: [{ product: '结构连接件', sku: 'SKU-CNN-01', qty: 1200, unitPrice: 45 }],
    status: 'closed',
    orderDate: -120,
    promisedDate: -100,
    receivedDate: -98,
    buyer: '采购部·林川',
    remark: '结算完毕归档',
    changeCount: 0
  },
  {
    id: 'po009',
    partnerId: 'p011',
    rfqId: 'rfq009',
    items: [{ product: '生物制剂原料', sku: 'SKU-BIO-01', qty: 900, unitPrice: 430 }],
    status: 'cancelled',
    orderDate: -35,
    promisedDate: -5,
    buyer: '采购部·周敏',
    remark: '到货检验不合格整批拒收，订单取消',
    changeCount: 0
  },
  {
    id: 'po010',
    partnerId: 'p011',
    items: [{ product: '无菌灌装瓶', sku: 'SKU-PKG-03', qty: 1000, unitPrice: 150 }],
    status: 'received',
    orderDate: -20,
    promisedDate: -12,
    receivedDate: -14,
    buyer: '采购部·林川',
    remark: '供应商缺料，延迟交付两天',
    changeCount: 1
  },
  {
    id: 'po011',
    partnerId: 'p012',
    rfqId: 'rfq004',
    items: [{ product: '储能电芯', sku: 'SKU-CELL-01', qty: 6000, unitPrice: 890 }],
    status: 'producing',
    orderDate: -18,
    promisedDate: 22,
    buyer: '采购部·林川',
    remark: '2027 年度框架首批',
    changeCount: 0
  },
  {
    id: 'po012',
    partnerId: 'p012',
    items: [{ product: '储能模组外壳', sku: 'SKU-CELL-02', qty: 1200, unitPrice: 620 }],
    status: 'closed',
    orderDate: -90,
    promisedDate: -75,
    receivedDate: -76,
    buyer: '采购部·林川',
    remark: '项目制订单，已结案',
    changeCount: 0
  },
  {
    id: 'po013',
    partnerId: 'p016',
    rfqId: 'rfq006',
    items: [{ product: '干线运输服务', sku: 'SKU-LOG-01', qty: 1500, unitPrice: 20 }],
    status: 'partial_received',
    orderDate: -50,
    promisedDate: -20,
    buyer: '行政部·钱进',
    remark: '物流服务按批次结算，先结一部分',
    changeCount: 0
  },
  {
    id: 'po014',
    partnerId: 'p016',
    items: [{ product: '仓储外包服务', sku: 'SKU-LOG-02', qty: 1, unitPrice: 680000 }],
    status: 'confirmed',
    orderDate: -5,
    promisedDate: 25,
    buyer: '行政部·钱进',
    remark: '年度仓储外包',
    changeCount: 0
  },
  {
    id: 'po015',
    partnerId: 'p018',
    items: [{ product: '现场安装调试', sku: 'SKU-SVC-01', qty: 1, unitPrice: 120 }],
    status: 'received',
    orderDate: -25,
    promisedDate: -18,
    receivedDate: -19,
    buyer: '工程部·赵宇',
    remark: '极小额安装服务单',
    changeCount: 0
  },
  {
    id: 'po016',
    partnerId: 'p019',
    rfqId: 'rfq003',
    items: [{ product: '瓦楞纸箱', sku: 'SKU-PKG-04', qty: 8000, unitPrice: 12.5 }],
    status: 'producing',
    orderDate: -15,
    promisedDate: 12,
    buyer: '采购部·周敏',
    remark: '包装耗材季度补充',
    changeCount: 0
  },
  {
    id: 'po017',
    partnerId: 'p019',
    items: [{ product: '气泡膜', sku: 'SKU-PKG-05', qty: 3000, unitPrice: 18 }],
    status: 'cancelled',
    orderDate: -60,
    promisedDate: -40,
    buyer: '采购部·周敏',
    remark: '改用伙伴自备包装，订单取消',
    changeCount: 0
  },
  {
    id: 'po018',
    partnerId: 'p024',
    items: [{ product: '分销周转箱', sku: 'SKU-CH-01', qty: 2500, unitPrice: 66 }],
    status: 'received',
    orderDate: -30,
    promisedDate: -22,
    receivedDate: -21,
    buyer: '渠道管理部·孙涛',
    remark: '星驰分销区域周转物资',
    changeCount: 0
  },
  {
    id: 'po019',
    partnerId: 'p024',
    items: [{ product: '样机试用件', sku: 'SKU-SMP-01', qty: 100, unitPrice: 0 }],
    status: 'draft',
    orderDate: -1,
    promisedDate: 40,
    buyer: '渠道管理部·孙涛',
    remark: '零金额样机试用单',
    changeCount: 1
  }
];

/** 行金额按数量×单价折算为万元，订单总额由行金额汇总，避免页面各处重复口径 */
function toAmount(qty: number, unitPrice: number): number {
  return Number(((qty * unitPrice) / 10000).toFixed(4));
}

export const orderSeed: PurchaseOrder[] = rawOrders.map(r => {
  const items: OrderItem[] = r.items.map(i => ({
    product: i.product,
    sku: i.sku,
    qty: i.qty,
    unitPrice: i.unitPrice,
    amount: toAmount(i.qty, i.unitPrice)
  }));
  return {
    id: r.id,
    poNo: `PO2026${r.id.slice(2)}`,
    partnerId: r.partnerId,
    rfqId: r.rfqId,
    items,
    status: r.status,
    orderDate: dateOffset(r.orderDate),
    promisedDate: dateOffset(r.promisedDate),
    receivedDate: r.receivedDate === undefined ? undefined : dateOffset(r.receivedDate),
    buyer: r.buyer,
    totalAmount: Number(items.reduce((s, i) => s + i.amount, 0).toFixed(4)),
    deliveryAddress: ADDRESS_MAP[r.partnerId] ?? '未登记收货地址',
    remark: r.remark,
    changeCount: r.changeCount
  };
});

/**
 * 20261115-chenweihua：里程碑种子里的日期先写成「相对今天的天数」，落库前再经 dateOffset 转成日期字符串；
 * 因此种子类型与最终类型不同，这里显式声明中间类型，避免把数字日期直接塞进 DeliveryMilestone[]。
 */
type MilestoneSeed = Omit<DeliveryMilestone, 'planDate' | 'actualDate'> & { planDate: number; actualDate?: number };

export const milestoneSeed: DeliveryMilestone[] = (
  [
    {
      id: 'ms001',
      poId: 'po001',
      name: '备料完成',
      planDate: -38,
      actualDate: -38,
      status: 'done',
      owner: '恒通新材·生产'
    },
    {
      id: 'ms002',
      poId: 'po001',
      name: '发运',
      planDate: -33,
      actualDate: -33,
      status: 'done',
      owner: '华鼎精密·物流'
    },
    {
      id: 'ms003',
      poId: 'po001',
      name: '到货签收',
      planDate: -30,
      actualDate: -28,
      status: 'done',
      owner: '采购部·周敏'
    },
    {
      id: 'ms004',
      poId: 'po002',
      name: '备料完成',
      planDate: -36,
      actualDate: -36,
      status: 'done',
      owner: '华鼎精密·生产'
    },
    {
      id: 'ms005',
      poId: 'po002',
      name: '首批发运',
      planDate: -20,
      actualDate: -20,
      status: 'done',
      owner: '华鼎精密·物流'
    },
    {
      id: 'ms006',
      poId: 'po002',
      name: '尾批到货签收',
      planDate: -10,
      actualDate: undefined,
      status: 'doing',
      owner: '采购部·周敏'
    },
    {
      id: 'ms007',
      poId: 'po003',
      name: '备料完成',
      planDate: -26,
      actualDate: -26,
      status: 'done',
      owner: '恒通新材·生产'
    },
    {
      id: 'ms008',
      poId: 'po003',
      name: '发运',
      planDate: 8,
      actualDate: undefined,
      status: 'pending',
      owner: '恒通新材·物流'
    },
    {
      id: 'ms009',
      poId: 'po004',
      name: '备料完成',
      planDate: -20,
      actualDate: -20,
      status: 'done',
      owner: '恒通新材·生产'
    },
    {
      id: 'ms010',
      poId: 'po004',
      name: '发运',
      planDate: -8,
      actualDate: undefined,
      status: 'delayed',
      owner: '恒通新材·物流'
    },
    {
      id: 'ms011',
      poId: 'po006',
      name: '订单确认',
      planDate: -10,
      actualDate: -10,
      status: 'done',
      owner: '广联达渠道·销售'
    },
    {
      id: 'ms012',
      poId: 'po007',
      name: '备料完成',
      planDate: -58,
      actualDate: -58,
      status: 'done',
      owner: '南方联合·生产'
    },
    {
      id: 'ms013',
      poId: 'po007',
      name: '发运',
      planDate: -55,
      actualDate: -55,
      status: 'done',
      owner: '南方联合·物流'
    },
    {
      id: 'ms014',
      poId: 'po007',
      name: '到货签收',
      planDate: -50,
      actualDate: -52,
      status: 'done',
      owner: '采购部·周敏'
    },
    {
      id: 'ms015',
      poId: 'po008',
      name: '发运',
      planDate: -100,
      actualDate: -100,
      status: 'done',
      owner: '南方联合·物流'
    },
    {
      id: 'ms016',
      poId: 'po008',
      name: '到货签收',
      planDate: -98,
      actualDate: -98,
      status: 'done',
      owner: '采购部·林川'
    },
    {
      id: 'ms017',
      poId: 'po009',
      name: '备料完成',
      planDate: -30,
      actualDate: -30,
      status: 'done',
      owner: '瑞泽生物·生产'
    },
    {
      id: 'ms018',
      poId: 'po009',
      name: '发运',
      planDate: -25,
      actualDate: -25,
      status: 'done',
      owner: '瑞泽生物·物流'
    },
    {
      id: 'ms019',
      poId: 'po010',
      name: '备料完成',
      planDate: -18,
      actualDate: -18,
      status: 'done',
      owner: '瑞泽生物·生产'
    },
    {
      id: 'ms020',
      poId: 'po010',
      name: '发运',
      planDate: -16,
      actualDate: -16,
      status: 'done',
      owner: '瑞泽生物·物流'
    },
    {
      id: 'ms021',
      poId: 'po011',
      name: '备料完成',
      planDate: -14,
      actualDate: -14,
      status: 'done',
      owner: '晶科新能源·生产'
    },
    {
      id: 'ms022',
      poId: 'po011',
      name: '发运',
      planDate: 12,
      actualDate: undefined,
      status: 'doing',
      owner: '晶科新能源·物流'
    },
    {
      id: 'ms023',
      poId: 'po013',
      name: '备料完成',
      planDate: -45,
      actualDate: -45,
      status: 'done',
      owner: '捷顺供应链·运营'
    },
    {
      id: 'ms024',
      poId: 'po013',
      name: '发运',
      planDate: -28,
      actualDate: -28,
      status: 'done',
      owner: '捷顺供应链·运营'
    },
    {
      id: 'ms025',
      poId: 'po013',
      name: '到货签收',
      planDate: -20,
      actualDate: undefined,
      status: 'delayed',
      owner: '行政部·钱进'
    },
    {
      id: 'ms026',
      poId: 'po014',
      name: '订单确认',
      planDate: -5,
      actualDate: -5,
      status: 'done',
      owner: '捷顺供应链·销售'
    },
    {
      id: 'ms027',
      poId: 'po015',
      name: '服务实施',
      planDate: -21,
      actualDate: -21,
      status: 'done',
      owner: '华信建设·实施'
    },
    {
      id: 'ms028',
      poId: 'po015',
      name: '到货签收',
      planDate: -18,
      actualDate: -19,
      status: 'done',
      owner: '工程部·赵宇'
    },
    {
      id: 'ms029',
      poId: 'po016',
      name: '备料完成',
      planDate: -10,
      actualDate: -10,
      status: 'done',
      owner: '盛达包装·生产'
    },
    {
      id: 'ms030',
      poId: 'po016',
      name: '发运',
      planDate: 5,
      actualDate: undefined,
      status: 'doing',
      owner: '盛达包装·物流'
    },
    {
      id: 'ms031',
      poId: 'po018',
      name: '备料完成',
      planDate: -27,
      actualDate: -27,
      status: 'done',
      owner: '星驰分销·仓储'
    },
    {
      id: 'ms032',
      poId: 'po018',
      name: '发运',
      planDate: -25,
      actualDate: -25,
      status: 'done',
      owner: '星驰分销·仓储'
    },
    {
      id: 'ms033',
      poId: 'po018',
      name: '到货签收',
      planDate: -22,
      actualDate: -21,
      status: 'done',
      owner: '渠道管理部·孙涛'
    },
    {
      id: 'ms034',
      poId: 'po019',
      name: '订单确认',
      planDate: 3,
      actualDate: undefined,
      status: 'pending',
      owner: '星驰分销·销售'
    }
  ] as MilestoneSeed[]
).map(m => ({
  ...m,
  planDate: dateOffset(m.planDate),
  actualDate: m.actualDate === undefined ? undefined : dateOffset(m.actualDate)
}));

/** 20261115-chenweihua：ASN 种子日期同样是相对天数，中间类型与最终类型分开声明。 */
type AsnSeed = Omit<Asn, 'shipDate' | 'eta'> & { shipDate: number; eta: number };

export const asnSeed: Asn[] = (
  [
    {
      id: 'asn001',
      poId: 'po001',
      partnerId: 'p001',
      shipDate: -33,
      eta: -30,
      items: [{ sku: 'SKU-BRG-01', qty: 5000, batch: 'B2409A' }],
      status: 'received',
      receivedQty: 5000
    },
    {
      id: 'asn002',
      poId: 'po002',
      partnerId: 'p001',
      shipDate: -20,
      eta: -12,
      items: [{ sku: 'SKU-BRG-02', qty: 1200, batch: 'B2409B' }],
      status: 'received',
      receivedQty: 1200
    },
    {
      id: 'asn003',
      poId: 'po002',
      partnerId: 'p001',
      shipDate: -6,
      eta: 2,
      items: [{ sku: 'SKU-SEAL-01', qty: 8000, batch: 'B2411C' }],
      status: 'in_transit',
      receivedQty: 0
    },
    {
      id: 'asn004',
      poId: 'po003',
      partnerId: 'p003',
      shipDate: -12,
      eta: 8,
      items: [{ sku: 'SKU-BRG-01', qty: 2100, batch: 'B2410A' }],
      status: 'in_transit',
      receivedQty: 0
    },
    {
      id: 'asn005',
      poId: 'po004',
      partnerId: 'p003',
      shipDate: -18,
      eta: -6,
      items: [{ sku: 'SKU-CMP-01', qty: 900, batch: 'B2410D' }],
      status: 'arrived',
      receivedQty: 0
    },
    {
      id: 'asn006',
      poId: 'po006',
      partnerId: 'p007',
      shipDate: -3,
      eta: 12,
      items: [{ sku: 'SKU-MKT-02', qty: 200, batch: 'B2411E' }],
      status: 'in_transit',
      receivedQty: 0
    },
    {
      id: 'asn007',
      poId: 'po007',
      partnerId: 'p008',
      shipDate: -55,
      eta: -50,
      items: [{ sku: 'SKU-CMP-01', qty: 3000, batch: 'B2407A' }],
      status: 'received',
      receivedQty: 3000
    },
    {
      id: 'asn008',
      poId: 'po008',
      partnerId: 'p008',
      shipDate: -100,
      eta: -98,
      items: [{ sku: 'SKU-CNN-01', qty: 1200, batch: 'B2403A' }],
      status: 'received',
      receivedQty: 1200
    },
    {
      id: 'asn009',
      poId: 'po010',
      partnerId: 'p011',
      shipDate: -16,
      eta: -13,
      items: [{ sku: 'SKU-PKG-03', qty: 1000, batch: 'B2410E' }],
      status: 'received',
      receivedQty: 1000
    },
    {
      id: 'asn010',
      poId: 'po011',
      partnerId: 'p012',
      shipDate: -8,
      eta: 15,
      items: [{ sku: 'SKU-CELL-01', qty: 6000, batch: 'B2411F' }],
      status: 'in_transit',
      receivedQty: 0
    },
    {
      id: 'asn011',
      poId: 'po013',
      partnerId: 'p016',
      shipDate: -28,
      eta: -18,
      items: [{ sku: 'SKU-LOG-01', qty: 800, batch: 'L2408A' }],
      status: 'received',
      receivedQty: 800
    },
    {
      id: 'asn012',
      poId: 'po014',
      partnerId: 'p016',
      shipDate: -1,
      eta: 20,
      items: [{ sku: 'SKU-LOG-02', qty: 1, batch: 'L2411A' }],
      status: 'in_transit',
      receivedQty: 0
    },
    {
      id: 'asn013',
      poId: 'po015',
      partnerId: 'p018',
      shipDate: -22,
      eta: -19,
      items: [{ sku: 'SKU-SVC-01', qty: 1, batch: 'S2410A' }],
      status: 'received',
      receivedQty: 1
    },
    {
      id: 'asn014',
      poId: 'po016',
      partnerId: 'p019',
      shipDate: -10,
      eta: 6,
      items: [{ sku: 'SKU-PKG-04', qty: 8000, batch: 'B2411G' }],
      status: 'arrived',
      receivedQty: 0
    },
    {
      id: 'asn015',
      poId: 'po018',
      partnerId: 'p024',
      shipDate: -25,
      eta: -22,
      items: [{ sku: 'SKU-CH-01', qty: 2500, batch: 'D2410A' }],
      status: 'received',
      receivedQty: 2500
    },
    {
      id: 'asn016',
      poId: 'po009',
      partnerId: 'p011',
      shipDate: -30,
      eta: -22,
      items: [{ sku: 'SKU-BIO-01', qty: 900, batch: 'B2409H' }],
      status: 'rejected',
      receivedQty: 0
    }
  ] as AsnSeed[]
).map(a => ({
  ...a,
  shipDate: dateOffset(a.shipDate),
  eta: dateOffset(a.eta)
}));

/** 20261115-chenweihua：质检种子日期同为相对天数。 */
type QcSeed = Omit<QualityCheck, 'checkedAt'> & { checkedAt: number };

export const qcSeed: QualityCheck[] = (
  [
    {
      id: 'qc001',
      asnId: 'asn001',
      poId: 'po001',
      partnerId: 'p001',
      checkType: '尺寸',
      result: 'pass',
      inspectedQty: 5000,
      defectQty: 0,
      conclusion: '关键尺寸全检合格',
      inspector: '质量部·徐岚',
      checkedAt: -29,
      concession: false
    },
    {
      id: 'qc002',
      asnId: 'asn002',
      poId: 'po002',
      partnerId: 'p001',
      checkType: '外观',
      result: 'conditional',
      inspectedQty: 1200,
      defectQty: 60,
      conclusion: '外包装轻微压痕，不影响装配，限期整改',
      inspector: '质量部·徐岚',
      checkedAt: -13,
      concession: false
    },
    {
      id: 'qc003',
      asnId: 'asn007',
      poId: 'po007',
      partnerId: 'p008',
      checkType: '性能',
      result: 'pass',
      inspectedQty: 3000,
      defectQty: 0,
      conclusion: '抽样 10% 性能合格',
      inspector: '质量部·徐岚',
      checkedAt: -51,
      concession: false
    },
    {
      id: 'qc004',
      asnId: 'asn008',
      poId: 'po008',
      partnerId: 'p008',
      checkType: '尺寸',
      result: 'pass',
      inspectedQty: 1200,
      defectQty: 0,
      conclusion: '尺寸全数合格',
      inspector: '质量部·韩雪',
      checkedAt: -99,
      concession: false
    },
    {
      id: 'qc005',
      asnId: 'asn009',
      poId: 'po010',
      partnerId: 'p011',
      checkType: '外观',
      result: 'fail',
      inspectedQty: 1000,
      defectQty: 80,
      conclusion: '瓶口毛边超标，主体尺寸仍在公差内',
      inspector: '质量部·韩雪',
      checkedAt: -14,
      concession: true,
      concessionReason: '产线抢交期，主体尺寸公差在上限内，让步接收并按 2% 扣款'
    },
    {
      id: 'qc006',
      asnId: 'asn011',
      poId: 'po013',
      partnerId: 'p016',
      checkType: '时效',
      result: 'conditional',
      inspectedQty: 800,
      defectQty: 25,
      conclusion: '25 单时效超约定，按服务扣减处理',
      inspector: '行政部·钱进',
      checkedAt: -19,
      concession: false
    },
    {
      id: 'qc007',
      asnId: 'asn013',
      poId: 'po015',
      partnerId: 'p018',
      checkType: '功能',
      result: 'pass',
      inspectedQty: 1,
      defectQty: 0,
      conclusion: '安装调试完成，功能正常',
      inspector: '工程部·赵宇',
      checkedAt: -19,
      concession: false
    },
    {
      id: 'qc008',
      asnId: 'asn015',
      poId: 'po018',
      partnerId: 'p024',
      checkType: '外观',
      result: 'pass',
      inspectedQty: 2500,
      defectQty: 0,
      conclusion: '周转箱无破损，可直接上架',
      inspector: '渠道管理部·孙涛',
      checkedAt: -21,
      concession: false
    },
    {
      id: 'qc009',
      asnId: 'asn016',
      poId: 'po009',
      partnerId: 'p011',
      checkType: '性能',
      result: 'fail',
      inspectedQty: 900,
      defectQty: 210,
      conclusion: '纯度不达标，整批拒收',
      inspector: '质量部·韩雪',
      checkedAt: -23,
      concession: false
    },
    {
      id: 'qc010',
      asnId: 'asn005',
      poId: 'po004',
      partnerId: 'p003',
      checkType: '外观',
      result: 'conditional',
      inspectedQty: 900,
      defectQty: 45,
      conclusion: '表面划伤，涂层需复检',
      inspector: '质量部·徐岚',
      checkedAt: -6,
      concession: false
    },
    {
      id: 'qc011',
      asnId: 'asn014',
      poId: 'po016',
      partnerId: 'p019',
      checkType: '外观',
      result: 'conditional',
      inspectedQty: 8000,
      defectQty: 30,
      conclusion: '少量压痕，剔除后可用',
      inspector: '质量部·韩雪',
      checkedAt: 2,
      concession: false
    },
    {
      id: 'qc012',
      asnId: 'asn001',
      poId: 'po001',
      partnerId: 'p001',
      checkType: '复检',
      result: 'conditional',
      inspectedQty: 5000,
      defectQty: 0,
      conclusion: '首检尺寸临界，复检合格放行',
      inspector: '质量部·徐岚',
      checkedAt: -28,
      concession: false
    }
  ] as QcSeed[]
).map(q => ({ ...q, checkedAt: dateOffset(q.checkedAt) }));

/** 20261115-chenweihua：订单变更种子的申请日期同为相对天数。 */
type ChangeSeed = Omit<OrderChange, 'appliedAt'> & { appliedAt: number };

export const changeSeed: OrderChange[] = (
  [
    {
      id: 'chg001',
      poId: 'po002',
      type: 'qty',
      before: '1200',
      after: '1400',
      reason: '产线追加 200 套轴承座',
      status: 'pending',
      applicant: '采购部·周敏',
      appliedAt: -5
    },
    {
      id: 'chg002',
      poId: 'po004',
      type: 'delivery',
      before: dateOffset(-5),
      after: dateOffset(5),
      reason: '上游原料停产，交期顺延 10 天',
      status: 'pending',
      applicant: '采购部·林川',
      appliedAt: -3
    },
    {
      id: 'chg003',
      poId: 'po007',
      type: 'price',
      before: '88',
      after: '94',
      reason: '上游树脂涨价，申请同步调价',
      status: 'rejected',
      applicant: '采购部·周敏',
      appliedAt: -30,
      approver: '采购总监·何静'
    },
    {
      id: 'chg004',
      poId: 'po001',
      type: 'delivery',
      before: dateOffset(-32),
      after: dateOffset(-30),
      reason: '分批发运，首批先到',
      status: 'approved',
      applicant: '采购部·周敏',
      appliedAt: -40,
      approver: '采购总监·何静'
    },
    {
      id: 'chg005',
      poId: 'po010',
      type: 'qty',
      before: '1200',
      after: '1000',
      reason: '供应商缺料，数量下调',
      status: 'approved',
      applicant: '采购部·林川',
      appliedAt: -14,
      approver: '采购总监·何静'
    },
    {
      id: 'chg006',
      poId: 'po003',
      type: 'qty',
      before: '2100',
      after: '2600',
      reason: '产线扩产，申请追加数量',
      status: 'rejected',
      applicant: '采购部·周敏',
      appliedAt: -8,
      approver: '采购总监·何静'
    },
    {
      id: 'chg007',
      poId: 'po019',
      type: 'qty',
      before: '100',
      after: '150',
      reason: '样机试用追加',
      status: 'pending',
      applicant: '渠道管理部·孙涛',
      appliedAt: -1
    }
  ] as ChangeSeed[]
).map(c => ({ ...c, appliedAt: dateOffset(c.appliedAt) }));

// ============================================================
// 状态与动作
// ============================================================

export const fdb = reactive({
  orders: orderSeed.map(o => ({ ...o, items: o.items.map(i => ({ ...i })) })) as PurchaseOrder[],
  milestones: milestoneSeed.map(m => ({ ...m })) as DeliveryMilestone[],
  asns: asnSeed.map(a => ({ ...a, items: a.items.map(i => ({ ...i })) })) as Asn[],
  checks: qcSeed.map(q => ({ ...q })) as QualityCheck[],
  changes: changeSeed.map(c => ({ ...c })) as OrderChange[]
});

export function resetFulfillment(): void {
  fdb.orders = orderSeed.map(o => ({ ...o, items: o.items.map(i => ({ ...i })) }));
  fdb.milestones = milestoneSeed.map(m => ({ ...m }));
  fdb.asns = asnSeed.map(a => ({ ...a, items: a.items.map(i => ({ ...i })) }));
  fdb.checks = qcSeed.map(q => ({ ...q }));
  fdb.changes = changeSeed.map(c => ({ ...c }));
}

let seq = 7000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

/** 伙伴简称（主档口径统一在此取，页面不另建映射） */
export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

// ============================================================
// 派生口径（页面不得自算，一律调用这里的函数）
// ============================================================

/** 订单总数量 */
export function orderTotalQty(po: PurchaseOrder): number {
  return po.items.reduce((s, i) => s + i.qty, 0);
}

/** 订单累计收货数量（按已收货 ASN 汇总） */
export function orderReceivedQty(poId: string): number {
  return fdb.asns.filter(a => a.poId === poId && a.status === 'received').reduce((s, a) => s + a.receivedQty, 0);
}

/** 收货进度（0-1），用于表格进度条 */
export function orderProgress(po: PurchaseOrder): number {
  const total = orderTotalQty(po);
  if (!total) return 0;
  return Number(Math.min(orderReceivedQty(po.id) / total, 1).toFixed(4));
}

/** 逾期天数：已收货按「实际收货 - 承诺交期」，在途按「今天 - 承诺交期」，准时或提前为 0 */
export function orderDelayDays(po: PurchaseOrder): number {
  const promised = new Date(po.promisedDate).getTime();
  const end = po.receivedDate ? new Date(po.receivedDate).getTime() : Date.now();
  return Math.max(0, Math.round((end - promised) / 86400000));
}

/** 是否逾期：在途超承诺交期未完成，或收货晚于承诺交期 */
export function isDelayedOrder(po: PurchaseOrder): boolean {
  if (po.status === 'cancelled' || po.status === 'draft') return false;
  if (po.status === 'received' || po.status === 'closed') {
    return Boolean(po.receivedDate) && new Date(po.receivedDate!).getTime() > new Date(po.promisedDate).getTime();
  }
  return new Date(po.promisedDate).getTime() < Date.now();
}

/**
 * OTIF 准时足量交付率：分母为已完成交付判定（已收货 / 已关闭）的订单，
 * 分子为「实际收货不晚于承诺交期」且「累计收货数量达到订单总量」的订单。
 * 部分收货订单还没走完交付判定，不进分母（否则尚未到期就判失败）。
 */
export function otifRate(partnerId?: string): number {
  const settled = fdb.orders.filter(
    o => SETTLED_ORDER_STATUS.includes(o.status) && (!partnerId || o.partnerId === partnerId)
  );
  if (!settled.length) return 0;
  const hit = settled.filter(o => {
    const onTime = Boolean(o.receivedDate) && new Date(o.receivedDate!).getTime() <= new Date(o.promisedDate).getTime();
    const full = orderReceivedQty(o.id) >= orderTotalQty(o);
    return onTime && full;
  });
  return Number((hit.length / settled.length).toFixed(4));
}

/** 质检一次合格率：分母为全部质检记录，分子为结论为「合格」的记录 */
export function qualityPassRate(partnerId?: string): number {
  const list = fdb.checks.filter(q => !partnerId || q.partnerId === partnerId);
  if (!list.length) return 0;
  const pass = list.filter(q => q.result === 'pass').length;
  return Number((pass / list.length).toFixed(4));
}

/** 平均交付周期（天）：已收货订单的「实际收货 - 下单」平均值 */
export function avgDeliveryDays(): number {
  const cycles = fdb.orders
    .filter(o => o.receivedDate)
    .map(o => Math.round((new Date(o.receivedDate!).getTime() - new Date(o.orderDate).getTime()) / 86400000))
    .filter(v => v > 0);
  if (!cycles.length) return 0;
  return Math.round(cycles.reduce((s, v) => s + v, 0) / cycles.length);
}

/** 履约域指标：在执行订单数 / 逾期订单数 / 平均交付周期 / 待审批变更数 */
export function fulfillmentMetrics(): {
  activeOrderCount: number;
  delayedOrderCount: number;
  avgDeliveryDays: number;
  pendingChangeCount: number;
  otif: number;
  qcPassRate: number;
} {
  return {
    activeOrderCount: fdb.orders.filter(o => ACTIVE_ORDER_STATUS.includes(o.status)).length,
    delayedOrderCount: fdb.orders.filter(isDelayedOrder).length,
    avgDeliveryDays: avgDeliveryDays(),
    pendingChangeCount: fdb.changes.filter(c => c.status === 'pending').length,
    otif: otifRate(),
    qcPassRate: qualityPassRate()
  };
}

/** 里程碑延期天数：已完成按「实际 - 计划」，未完成按「今天 - 计划」，未超期为 0 */
export function milestoneDelayDays(m: DeliveryMilestone): number {
  const plan = new Date(m.planDate).getTime();
  const end = m.actualDate ? new Date(m.actualDate).getTime() : Date.now();
  return Math.max(0, Math.round((end - plan) / 86400000));
}

/** 订单的里程碑 / ASN / 质检 / 变更明细 */
export function milestonesOfOrder(poId: string): DeliveryMilestone[] {
  return fdb.milestones.filter(m => m.poId === poId);
}
export function asnsOfOrder(poId: string): Asn[] {
  return fdb.asns.filter(a => a.poId === poId);
}
export function checksOfOrder(poId: string): QualityCheck[] {
  return fdb.checks.filter(q => q.poId === poId);
}
export function changesOfOrder(poId: string): OrderChange[] {
  return fdb.changes.filter(c => c.poId === poId);
}

// ============================================================
// 动作
// ============================================================

/** 新建采购订单（草稿态；行金额由数量与单价折算，页面不重复算） */
export async function createOrder(input: {
  partnerId: string;
  rfqId?: string;
  product: string;
  sku: string;
  qty: number;
  unitPrice: number;
  promisedDate: string;
  buyer: string;
  remark: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  if (!input.partnerId) {
    pushToast('warning', '请选择供应商伙伴');
    return false;
  }
  if (!input.product.trim()) {
    pushToast('warning', '请填写物料名称');
    return false;
  }
  if (!input.sku.trim()) {
    pushToast('warning', '请填写物料 SKU');
    return false;
  }
  if (!input.qty || input.qty <= 0) {
    pushToast('warning', '采购数量必须大于 0');
    return false;
  }
  if (input.unitPrice < 0) {
    pushToast('warning', '单价不能为负数');
    return false;
  }
  if (!input.promisedDate.trim()) {
    pushToast('warning', '请填写承诺交期');
    return false;
  }
  const id = nextId('po');
  const amount = toAmount(input.qty, input.unitPrice);
  fdb.orders.unshift({
    id,
    poNo: `PO2026${id.slice(-4)}`,
    partnerId: input.partnerId,
    rfqId: input.rfqId?.trim() || undefined,
    items: [
      { product: input.product.trim(), sku: input.sku.trim(), qty: input.qty, unitPrice: input.unitPrice, amount }
    ],
    status: 'draft',
    orderDate: dateOffset(0),
    promisedDate: input.promisedDate.trim(),
    buyer: input.buyer.trim() || '采购部·周敏',
    totalAmount: amount,
    deliveryAddress: ADDRESS_MAP[input.partnerId] ?? '未登记收货地址',
    remark: input.remark.trim(),
    changeCount: 0
  });
  pushToast('success', `采购订单 ${`PO2026${id.slice(-4)}`} 已创建（草稿），确认后进入生产排程`);
  return true;
}

/** 确认订单：草稿 → 已确认，并落下第一个里程碑 */
export async function confirmOrder(poId: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const po = fdb.orders.find(o => o.id === poId);
  if (!po) return false;
  if (po.status !== 'draft') {
    pushToast('warning', `订单 ${po.poNo} 当前状态为「${orderStatusLabel[po.status]}」，不能重复确认`);
    return false;
  }
  if (!po.items.length) {
    pushToast('warning', `订单 ${po.poNo} 没有订单行，无法确认`);
    return false;
  }
  po.status = 'confirmed';
  fdb.milestones.push({
    id: nextId('ms'),
    poId: po.id,
    name: '订单确认',
    planDate: dateOffset(0),
    actualDate: dateOffset(0),
    status: 'done',
    owner: po.buyer
  });
  pushToast('success', `订单 ${po.poNo} 已确认，已生成「订单确认」里程碑`);
  return true;
}

/** 新增交付里程碑 */
export async function addMilestone(input: {
  poId: string;
  name: string;
  planDate: string;
  owner: string;
  status?: DeliveryMilestone['status'];
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const po = fdb.orders.find(o => o.id === input.poId);
  if (!po) return false;
  if (!input.name.trim()) {
    pushToast('warning', '请填写里程碑名称');
    return false;
  }
  if (!input.planDate.trim()) {
    pushToast('warning', '请填写计划完成日期');
    return false;
  }
  fdb.milestones.push({
    id: nextId('ms'),
    poId: po.id,
    name: input.name.trim(),
    planDate: input.planDate.trim(),
    actualDate: undefined,
    status: input.status ?? 'pending',
    owner: input.owner.trim() || po.buyer
  });
  pushToast('success', `已为订单 ${po.poNo} 添加里程碑「${input.name.trim()}」`);
  return true;
}

/** ASN 可收数量合计 */
export function asnTotalQty(asn: Asn): number {
  return asn.items.reduce((s, i) => s + i.qty, 0);
}

/**
 * 收货确认：回写 ASN 收货数量与订单累计收货量。
 * 全量收齐 → 订单置「已收货」；只收一部分 → 订单置「部分收货」。
 */
export async function receiveAsn(asnId: string, receivedQty: number): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const asn = fdb.asns.find(a => a.id === asnId);
  if (!asn) return false;
  if (asn.status === 'rejected') {
    pushToast('warning', `ASN ${asn.asnNo} 已拒收，不能再收货`);
    return false;
  }
  if (receivedQty <= 0) {
    pushToast('warning', '收货数量必须大于 0');
    return false;
  }
  const limit = asnTotalQty(asn);
  if (receivedQty > limit) {
    pushToast('warning', `收货数量 ${receivedQty} 超过 ASN ${asn.asnNo} 的发运数量 ${limit}`);
    return false;
  }
  const po = fdb.orders.find(o => o.id === asn.poId);
  if (!po) return false;
  if (po.status === 'draft' || po.status === 'cancelled') {
    pushToast('warning', `订单 ${po.poNo} 未生效，不能收货`);
    return false;
  }
  asn.status = 'received';
  asn.receivedQty = receivedQty;
  const received = orderReceivedQty(po.id);
  const total = orderTotalQty(po);
  if (received >= total) {
    po.status = 'received';
    po.receivedDate = dateOffset(0);
    pushToast('success', `订单 ${po.poNo} 已全部收货（${received}/${total}）`);
  } else {
    po.status = 'partial_received';
    pushToast('success', `订单 ${po.poNo} 部分收货，累计 ${received}/${total}`);
  }
  return true;
}

/**
 * 质检登记：不合格且让步接收必须写理由；
 * 不合格且不让步 → ASN 置「已拒收」（实物退回，走订单取消/换货流程）。
 */
export async function finishQc(input: {
  asnId: string;
  checkType: string;
  result: QualityCheck['result'];
  inspectedQty: number;
  defectQty: number;
  conclusion: string;
  inspector: string;
  concession: boolean;
  concessionReason?: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const asn = fdb.asns.find(a => a.id === input.asnId);
  if (!asn) return false;
  if (!input.checkType.trim()) {
    pushToast('warning', '请填写检验类型');
    return false;
  }
  if (!input.inspectedQty || input.inspectedQty <= 0) {
    pushToast('warning', '检验数量必须大于 0');
    return false;
  }
  if (input.defectQty < 0 || input.defectQty > input.inspectedQty) {
    pushToast('warning', '不合格数量必须在 0 与检验数量之间');
    return false;
  }
  if (!input.conclusion.trim()) {
    pushToast('warning', '请填写检验结论');
    return false;
  }
  if (!input.inspector.trim()) {
    pushToast('warning', '请填写检验员');
    return false;
  }
  if (input.concession && !input.concessionReason?.trim()) {
    pushToast('warning', '让步接收必须填写让步理由，否则无法留痕');
    return false;
  }
  fdb.checks.unshift({
    id: nextId('qc'),
    asnId: asn.id,
    poId: asn.poId,
    partnerId: asn.partnerId,
    checkType: input.checkType.trim(),
    result: input.result,
    inspectedQty: input.inspectedQty,
    defectQty: input.defectQty,
    conclusion: input.conclusion.trim(),
    inspector: input.inspector.trim(),
    checkedAt: dateOffset(0),
    concession: input.concession,
    concessionReason: input.concession ? input.concessionReason?.trim() : undefined
  });
  if (input.result === 'fail' && !input.concession) {
    asn.status = 'rejected';
    pushToast('warning', `ASN ${asn.asnNo} 检验不合格，已拒收`);
  } else {
    pushToast('success', input.concession ? `ASN ${asn.asnNo} 让步接收已留痕` : `ASN ${asn.asnNo} 质检结论已登记`);
  }
  return true;
}

/** 申请订单变更（数量 / 价格 / 交期），变更次数 +1，等待审批 */
export async function applyOrderChange(input: {
  poId: string;
  type: OrderChange['type'];
  before: string;
  after: string;
  reason: string;
  applicant: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const po = fdb.orders.find(o => o.id === input.poId);
  if (!po) return false;
  if (po.status === 'closed' || po.status === 'cancelled') {
    pushToast('warning', `订单 ${po.poNo} 已${orderStatusLabel[po.status]}，不能再申请变更`);
    return false;
  }
  if (!input.after.trim()) {
    pushToast('warning', '请填写变更后的值');
    return false;
  }
  if (!input.reason.trim()) {
    pushToast('warning', '请填写变更原因');
    return false;
  }
  fdb.changes.unshift({
    id: nextId('chg'),
    poId: po.id,
    type: input.type,
    before: input.before.trim(),
    after: input.after.trim(),
    reason: input.reason.trim(),
    status: 'pending',
    applicant: input.applicant.trim() || '当前用户',
    appliedAt: dateOffset(0)
  });
  po.changeCount += 1;
  pushToast('success', `订单 ${po.poNo} 的${changeTypeLabel[input.type]}申请已提交，等待审批`);
  return true;
}

/** 审批变更：通过后按类型回写订单（数量 / 价格 / 交期） */
export async function approveOrderChange(changeId: string, approved: boolean, approver: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const change = fdb.changes.find(c => c.id === changeId);
  if (!change) return false;
  if (change.status !== 'pending') {
    pushToast('warning', `该变更已是「${changeStatusLabel[change.status]}」，不能重复审批`);
    return false;
  }
  const po = fdb.orders.find(o => o.id === change.poId);
  if (!po) return false;
  change.status = approved ? 'approved' : 'rejected';
  change.approver = approver.trim() || '采购总监·何静';
  if (!approved) {
    pushToast('info', `变更申请已驳回，订单 ${po.poNo} 保持原状`);
    return true;
  }
  if (change.type === 'delivery') {
    po.promisedDate = change.after;
  } else {
    const first = po.items[0];
    if (!first) {
      pushToast('warning', `订单 ${po.poNo} 没有订单行，无法回写变更`);
      change.status = 'pending';
      return false;
    }
    const value = Number(change.after);
    if (!Number.isFinite(value) || value < 0) {
      pushToast('warning', '变更后的数值无效，变更未回写订单');
      change.status = 'pending';
      return false;
    }
    if (change.type === 'qty') first.qty = value;
    else first.unitPrice = value;
    first.amount = toAmount(first.qty, first.unitPrice);
    po.totalAmount = Number(po.items.reduce((s, i) => s + i.amount, 0).toFixed(4));
  }
  pushToast('success', `变更已通过，订单 ${po.poNo} 的${changeTypeLabel[change.type]}已回写`);
  return true;
}
