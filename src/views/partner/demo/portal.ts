// 20261114-chenweihua：伙伴自助门户数据层（门户工作台 + 产品目录与询价 + 伙伴下单与订单跟踪 + 对账单与返利查询 + 资质提交 + 培训与证书 + 公告与消息）。
// 依赖：vue、demo/store（db / pushToast）、demo/pricebook（目录与价盘）、demo/incentive（返利计提）、demo/channel（POS 进销存）、demo/opportunity（生态认证）。
// 被依赖：partner-portal.vue、PvPortal* 组件。
// 约束：门户是伙伴视角——目录价/提货价/返利/进销存一律复用既有域口径，不在门户另建价格与返利口径；
//       写操作只走动作函数，校验失败 pushToast 点名原因；金额万元、比率 0–1、日期 YYYY-MM-DD、目录单价元。
import { reactive } from 'vue';
import { partnerName } from './authorization';
import { cdb } from './channel';
import { idb, incentiveTypeLabel, payoutStatusLabel } from './incentive';
import { odb } from './opportunity';
import { pdb } from './pricebook';
import type { PriceItem } from './pricebook';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与状态字典
// ============================================================

export type InquiryStatus = 'submitted' | 'quoted' | 'closed' | 'expired';
export type PortalOrderStatus = 'draft' | 'submitted' | 'confirmed' | 'shipped' | 'received' | 'cancelled';
export type QualStatus = 'pending' | 'approved' | 'rejected' | 'expired';
export type EnrollmentStatus = 'enrolled' | 'completed' | 'expired';

export interface PortalInquiry {
  id: string;
  inqNo: string;
  partnerId: string;
  sku: string;
  product: string;
  qty: number;
  /** 目标价（元/件） */
  targetPrice: number;
  note?: string;
  status: InquiryStatus;
  createdAt: string;
  /** 报价（元/件） */
  quotedPrice?: number;
  quotedAt?: string;
  /** 报价有效期 */
  quoteValidTo?: string;
  quoteNote?: string;
}

export interface PortalOrder {
  id: string;
  orderNo: string;
  partnerId: string;
  sku: string;
  product: string;
  qty: number;
  /** 成交单价（元/件） */
  price: number;
  status: PortalOrderStatus;
  createdAt: string;
  submittedAt?: string;
  confirmedAt?: string;
  shippedAt?: string;
  receivedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  trackingNo?: string;
  inquiryId?: string;
  note?: string;
}

export interface PortalQual {
  id: string;
  partnerId: string;
  name: string;
  qualNo: string;
  validTo: string;
  status: QualStatus;
  submittedAt: string;
  fileName: string;
  reviewedBy?: string;
  reviewNote?: string;
}

export interface PortalCourse {
  id: string;
  code: string;
  title: string;
  category: '产品' | '销售' | '实施' | '合规';
  hours: number;
  required: boolean;
}

export interface PortalEnrollment {
  id: string;
  partnerId: string;
  courseId: string;
  status: EnrollmentStatus;
  /** 学习进度 0–100 */
  progress: number;
  enrolledAt: string;
  completedAt?: string;
  certNo?: string;
  certValidTo?: string;
}

export interface PortalNotice {
  id: string;
  title: string;
  category: '政策' | '产品' | '活动' | '系统';
  publishedAt: string;
  pinned: boolean;
  body: string;
}

export interface PortalMessage {
  id: string;
  partnerId: string;
  type: '订单' | '询价' | '资质' | '返利' | '培训' | '系统';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export const inquiryStatusLabel: Record<InquiryStatus, string> = {
  submitted: '待报价',
  quoted: '已报价',
  closed: '已成交',
  expired: '已过期'
};
export const inquiryStatusTagType: Record<InquiryStatus, 'default' | 'info' | 'success' | 'error'> = {
  submitted: 'default',
  quoted: 'info',
  closed: 'success',
  expired: 'error'
};
export const orderStatusLabel: Record<PortalOrderStatus, string> = {
  draft: '草稿',
  submitted: '待确认',
  confirmed: '已确认',
  shipped: '已发货',
  received: '已收货',
  cancelled: '已取消'
};
export const orderStatusTagType: Record<PortalOrderStatus, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  draft: 'default',
  submitted: 'warning',
  confirmed: 'info',
  shipped: 'info',
  received: 'success',
  cancelled: 'error'
};
export const qualStatusLabel: Record<QualStatus, string> = {
  pending: '审核中',
  approved: '已通过',
  rejected: '已驳回',
  expired: '已过期'
};
export const qualStatusTagType: Record<QualStatus, 'warning' | 'success' | 'error'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
  expired: 'error'
};
export const enrollmentStatusLabel: Record<EnrollmentStatus, string> = {
  enrolled: '学习中',
  completed: '已完成',
  expired: '已过期'
};
export const enrollmentStatusTagType: Record<EnrollmentStatus, 'info' | 'success' | 'error'> = {
  enrolled: 'info',
  completed: 'success',
  expired: 'error'
};

/** 订单提交后超过该天数未确认即「确认超时」 */
export const PORTAL_CONFIRM_DAYS = 7;
/** 资质/证书临期窗口（天） */
export const QUAL_EXPIRING_DAYS = 60;
/** 报名后超过该天数未完成即学习过期 */
export const COURSE_VALID_DAYS = 90;
/** 培训证书有效期（天） */
export const CERT_VALID_DAYS = 365;

// ============================================================
// 种子（询价 6 / 订单 9 / 资质 7 / 课程 6 / 学习 8 / 公告 5 / 消息 8）
// ============================================================

export const inquirySeed: PortalInquiry[] = [
  {
    id: 'iq01',
    inqNo: 'INQ-2026-0001',
    partnerId: 'p007',
    sku: 'DQ-750W',
    product: '伺服电机 750W',
    qty: 200,
    targetPrice: 2400,
    note: '季度备货，希望含运费',
    status: 'quoted',
    createdAt: '2026-11-08',
    quotedPrice: 2480,
    quotedAt: '2026-11-10',
    quoteValidTo: '2026-11-30',
    quoteNote: '促销期报价，含运费款到发货'
  },
  {
    id: 'iq02',
    inqNo: 'INQ-2026-0002',
    partnerId: 'p007',
    sku: 'JX-6205',
    product: '精密轴承 6205',
    qty: 500,
    targetPrice: 420,
    status: 'submitted',
    createdAt: '2026-11-12'
  },
  // 20261114-chenweihua：报价过期样本——报价有效期已过仍挂着，门户要提醒重新询价
  {
    id: 'iq03',
    inqNo: 'INQ-2026-0003',
    partnerId: 'p007',
    sku: 'DZ-48V',
    product: '锂电池组 48V',
    qty: 100,
    targetPrice: 1150,
    status: 'quoted',
    createdAt: '2026-09-20',
    quotedPrice: 1200,
    quotedAt: '2026-09-22',
    quoteValidTo: '2026-10-22',
    quoteNote: '促销前报价'
  },
  {
    id: 'iq04',
    inqNo: 'INQ-2026-0004',
    partnerId: 'p024',
    sku: 'DQ-750W',
    product: '伺服电机 750W',
    qty: 80,
    targetPrice: 2450,
    status: 'quoted',
    createdAt: '2026-11-05',
    quotedPrice: 2560,
    quotedAt: '2026-11-07',
    quoteValidTo: '2026-12-07',
    quoteNote: '小批量加价'
  },
  {
    id: 'iq05',
    inqNo: 'INQ-2026-0005',
    partnerId: 'p024',
    sku: 'BC-5L',
    product: '五层包装纸箱',
    qty: 2000,
    targetPrice: 12.5,
    status: 'submitted',
    createdAt: '2026-11-13'
  },
  {
    id: 'iq06',
    inqNo: 'INQ-2026-0006',
    partnerId: 'p008',
    sku: 'HG-46',
    product: '工业润滑油 46#',
    qty: 300,
    targetPrice: 150,
    status: 'closed',
    createdAt: '2026-10-10',
    quotedPrice: 154,
    quotedAt: '2026-10-12',
    quoteValidTo: '2026-11-12',
    quoteNote: '已按报价下单'
  }
];

// 20261114-chenweihua：SKU/品名/单价全部对齐价盘真实目录，保证「重新询价/按目录下单」闭环可用
export const orderSeed: PortalOrder[] = [
  {
    id: 'po01',
    orderNo: 'PO-2026-0001',
    partnerId: 'p007',
    sku: 'DQ-750W',
    product: '伺服电机 750W',
    qty: 100,
    price: 2546,
    status: 'received',
    createdAt: '2026-10-08',
    submittedAt: '2026-10-08',
    confirmedAt: '2026-10-09',
    shippedAt: '2026-10-12',
    receivedAt: '2026-10-15',
    trackingNo: 'SF-20261012-001'
  },
  {
    id: 'po02',
    orderNo: 'PO-2026-0002',
    partnerId: 'p007',
    sku: 'JX-6205',
    product: '精密轴承 6205',
    qty: 300,
    price: 432,
    status: 'shipped',
    createdAt: '2026-11-02',
    submittedAt: '2026-11-02',
    confirmedAt: '2026-11-03',
    shippedAt: '2026-11-06',
    trackingNo: 'SF-20261106-002'
  },
  // 20261114-chenweihua：发货缺物流单号样本——跟踪时间线要能显示「单号待补」
  {
    id: 'po03',
    orderNo: 'PO-2026-0003',
    partnerId: 'p007',
    sku: 'DZ-48V',
    product: '锂电池组 48V',
    qty: 60,
    price: 1311,
    status: 'shipped',
    createdAt: '2026-11-04',
    submittedAt: '2026-11-04',
    confirmedAt: '2026-11-05',
    shippedAt: '2026-11-08'
  },
  // 20261114-chenweihua：确认超时样本——提交超 7 天未确认，门户巡检要点名
  {
    id: 'po04',
    orderNo: 'PO-2026-0004',
    partnerId: 'p007',
    sku: 'BC-5L',
    product: '五层包装纸箱',
    qty: 1000,
    price: 13.1,
    status: 'submitted',
    createdAt: '2026-11-01',
    submittedAt: '2026-11-01'
  },
  {
    id: 'po05',
    orderNo: 'PO-2026-0005',
    partnerId: 'p007',
    sku: 'HG-46',
    product: '工业润滑油 46#',
    qty: 200,
    price: 154,
    status: 'confirmed',
    createdAt: '2026-11-09',
    submittedAt: '2026-11-09',
    confirmedAt: '2026-11-10'
  },
  {
    id: 'po06',
    orderNo: 'PO-2026-0006',
    partnerId: 'p007',
    sku: 'SB-Y385',
    product: '大型伺服压机',
    qty: 2,
    price: 365750,
    status: 'draft',
    createdAt: '2026-11-13',
    note: '等客户确认配置后再提交'
  },
  {
    id: 'po07',
    orderNo: 'PO-2026-0007',
    partnerId: 'p007',
    sku: 'DQ-750W',
    product: '伺服电机 750W',
    qty: 50,
    price: 2546,
    status: 'cancelled',
    createdAt: '2026-10-20',
    submittedAt: '2026-10-20',
    cancelledAt: '2026-10-21',
    cancelReason: '客户项目取消，协商撤单'
  },
  {
    id: 'po08',
    orderNo: 'PO-2026-0008',
    partnerId: 'p024',
    sku: 'DZ-48V',
    product: '锂电池组 48V',
    qty: 120,
    price: 1311,
    status: 'shipped',
    createdAt: '2026-11-03',
    submittedAt: '2026-11-03',
    confirmedAt: '2026-11-04',
    shippedAt: '2026-11-07',
    trackingNo: 'YT-20261107-008'
  },
  {
    id: 'po09',
    orderNo: 'PO-2026-0009',
    partnerId: 'p008',
    sku: 'HG-46',
    product: '工业润滑油 46#',
    qty: 300,
    price: 154,
    status: 'received',
    createdAt: '2026-10-12',
    submittedAt: '2026-10-12',
    confirmedAt: '2026-10-13',
    shippedAt: '2026-10-16',
    receivedAt: '2026-10-19',
    trackingNo: 'ZT-20261016-009',
    inquiryId: 'iq06'
  }
];

export const qualSeed: PortalQual[] = [
  {
    id: 'ql01',
    partnerId: 'p007',
    name: '营业执照',
    qualNo: '91320100MA1XXXXX01',
    validTo: '2027-12-31',
    status: 'approved',
    submittedAt: '2026-07-01',
    fileName: '营业执照_广联达.pdf',
    reviewedBy: '合规部·何琳',
    reviewNote: '年检正常'
  },
  // 20261114-chenweihua：资质临期样本——60 天内到期，门户要提前提醒续交
  {
    id: 'ql02',
    partnerId: 'p007',
    name: 'ISO9001 质量管理体系证书',
    qualNo: 'ISO-2024-0771',
    validTo: '2026-12-10',
    status: 'approved',
    submittedAt: '2026-07-01',
    fileName: 'ISO9001_广联达.pdf',
    reviewedBy: '合规部·何琳'
  },
  {
    id: 'ql03',
    partnerId: 'p007',
    name: '银行开户许可证',
    qualNo: 'J320100XXXX01',
    validTo: '2028-06-30',
    status: 'pending',
    submittedAt: '2026-11-11',
    fileName: '开户许可证_广联达.pdf'
  },
  // 20261114-chenweihua：资质过期样本——过期即失效，需重新提交
  {
    id: 'ql04',
    partnerId: 'p007',
    name: '行业经营许可证',
    qualNo: 'HY-2023-0456',
    validTo: '2026-08-31',
    status: 'expired',
    submittedAt: '2026-07-01',
    fileName: '行业经营许可_广联达.pdf',
    reviewedBy: '合规部·何琳',
    reviewNote: '已过有效期，请续交'
  },
  {
    id: 'ql05',
    partnerId: 'p024',
    name: '营业执照',
    qualNo: '91440300MA5XXXXX24',
    validTo: '2028-03-31',
    status: 'approved',
    submittedAt: '2026-04-01',
    fileName: '营业执照_星驰.pdf',
    reviewedBy: '合规部·何琳'
  },
  {
    id: 'ql06',
    partnerId: 'p024',
    name: '税务登记证',
    qualNo: 'SW-2026-0024',
    validTo: '2027-09-30',
    status: 'rejected',
    submittedAt: '2026-11-06',
    fileName: '税务登记证_星驰.pdf',
    reviewedBy: '合规部·何琳',
    reviewNote: '扫描件模糊，请重新上传清晰版本'
  },
  {
    id: 'ql07',
    partnerId: 'p008',
    name: '安全生产许可证',
    qualNo: 'AQ-2026-0008',
    validTo: '2027-11-30',
    status: 'pending',
    submittedAt: '2026-11-12',
    fileName: '安全生产许可_南方联合.pdf'
  }
];

export const courseSeed: PortalCourse[] = [
  { id: 'cs01', code: 'PRD-101', title: '电气件产品线与选型', category: '产品', hours: 4, required: true },
  { id: 'cs02', code: 'PRD-102', title: '智能仪表配置与调试', category: '产品', hours: 6, required: false },
  { id: 'cs03', code: 'SAL-201', title: '渠道销售与报价规范', category: '销售', hours: 3, required: true },
  { id: 'cs04', code: 'IMP-301', title: '联合交付实施方法论', category: '实施', hours: 8, required: false },
  { id: 'cs05', code: 'CMP-401', title: '合规与反商业贿赂', category: '合规', hours: 2, required: true },
  { id: 'cs06', code: 'SAL-202', title: '返利政策与对账实务', category: '销售', hours: 3, required: false }
];

export const enrollmentSeed: PortalEnrollment[] = [
  {
    id: 'en01',
    partnerId: 'p007',
    courseId: 'cs01',
    status: 'completed',
    progress: 100,
    enrolledAt: '2026-08-01',
    completedAt: '2026-08-10',
    certNo: 'CERT-PRD-101-2026-0007',
    certValidTo: '2027-08-10'
  },
  // 20261114-chenweihua：培训证书临期样本——证书 60 天内到期，提醒复训
  {
    id: 'en02',
    partnerId: 'p007',
    courseId: 'cs05',
    status: 'completed',
    progress: 100,
    enrolledAt: '2025-11-20',
    completedAt: '2025-12-01',
    certNo: 'CERT-CMP-401-2025-0007',
    certValidTo: '2026-12-01'
  },
  {
    id: 'en03',
    partnerId: 'p007',
    courseId: 'cs03',
    status: 'enrolled',
    progress: 40,
    enrolledAt: '2026-11-05'
  },
  // 20261114-chenweihua：学习过期样本——报名超 90 天未完成，需重新报名
  {
    id: 'en04',
    partnerId: 'p007',
    courseId: 'cs04',
    status: 'enrolled',
    progress: 25,
    enrolledAt: '2026-07-01'
  },
  {
    id: 'en05',
    partnerId: 'p024',
    courseId: 'cs01',
    status: 'completed',
    progress: 100,
    enrolledAt: '2026-09-01',
    completedAt: '2026-09-12',
    certNo: 'CERT-PRD-101-2026-0024',
    certValidTo: '2027-09-12'
  },
  {
    id: 'en06',
    partnerId: 'p024',
    courseId: 'cs03',
    status: 'enrolled',
    progress: 75,
    enrolledAt: '2026-11-01'
  },
  // 20261114-chenweihua：零进度边界样本——刚报名未开始学习
  {
    id: 'en07',
    partnerId: 'p008',
    courseId: 'cs05',
    status: 'enrolled',
    progress: 0,
    enrolledAt: '2026-11-13'
  },
  {
    id: 'en08',
    partnerId: 'p008',
    courseId: 'cs02',
    status: 'completed',
    progress: 100,
    enrolledAt: '2026-06-01',
    completedAt: '2026-06-20',
    certNo: 'CERT-PRD-102-2026-0008',
    certValidTo: '2027-06-20'
  }
];

export const noticeSeed: PortalNotice[] = [
  {
    id: 'nt01',
    title: '2026 Q4 渠道返利政策更新',
    category: '政策',
    publishedAt: '2026-11-10',
    pinned: true,
    body: 'Q4 返利计提基准沿用 sell-in，金牌及以上伙伴返利加成上浮 1%，详见「价格与政策」页政策绑定。'
  },
  {
    id: 'nt02',
    title: '伺服电机 750W 促销通知',
    category: '产品',
    publishedAt: '2026-11-08',
    pinned: false,
    body: 'DQ-750W 促销期 2026-11-01 至 2026-11-30，促销价 2480 元/件以价盘为准，授权经销商可叠加授权价。'
  },
  {
    id: 'nt03',
    title: '年度伙伴大会报名开启',
    category: '活动',
    publishedAt: '2026-11-05',
    pinned: false,
    body: '2026 年度伙伴大会将于 12 月中旬举行，金牌及以上伙伴优先报名，培训席位按认证等级发放。'
  },
  {
    id: 'nt04',
    title: '门户对账功能上线',
    category: '系统',
    publishedAt: '2026-11-01',
    pinned: false,
    body: '伙伴门户新增月度进销存对账与返利查询，数据与渠道 POS、激励台账同源，口径一致。'
  },
  {
    id: 'nt05',
    title: '资质年审提醒',
    category: '政策',
    publishedAt: '2026-10-28',
    pinned: false,
    body: '请在资质到期前 60 天内续交，过期资质将影响下单与返利结算。'
  }
];

export const messageSeed: PortalMessage[] = [
  {
    id: 'mg01',
    partnerId: 'p007',
    type: '询价',
    title: 'INQ-2026-0001 已报价',
    body: 'DQ-750W 报价 2480 元/件，有效期至 2026-11-30，可在门户接受报价并下单。',
    createdAt: '2026-11-10',
    read: false
  },
  {
    id: 'mg02',
    partnerId: 'p007',
    type: '订单',
    title: 'PO-2026-0002 已发货',
    body: '物流单号 SF-20261106-002，预计 3 天送达，请在门户确认收货。',
    createdAt: '2026-11-06',
    read: false
  },
  {
    id: 'mg03',
    partnerId: 'p007',
    type: '返利',
    title: 'Q3 返利已确认',
    body: 'Q3 返利计提已确认，可在「对账单与返利」查看明细与兑付状态。',
    createdAt: '2026-11-04',
    read: false
  },
  {
    id: 'mg04',
    partnerId: 'p007',
    type: '资质',
    title: '银行开户许可证审核中',
    body: '您提交的银行开户许可证已进入审核，预计 3 个工作日内完成。',
    createdAt: '2026-11-11',
    read: true
  },
  {
    id: 'mg05',
    partnerId: 'p007',
    type: '培训',
    title: '合规必修课提醒',
    body: 'CMP-401 合规与反商业贿赂证书将于 2026-12-01 到期，请安排复训。',
    createdAt: '2026-11-02',
    read: true
  },
  {
    id: 'mg06',
    partnerId: 'p024',
    type: '订单',
    title: 'PO-2026-0008 已发货',
    body: '物流单号 YT-20261107-008，请在门户确认收货。',
    createdAt: '2026-11-07',
    read: false
  },
  {
    id: 'mg07',
    partnerId: 'p024',
    type: '资质',
    title: '税务登记证被驳回',
    body: '扫描件模糊，请重新上传清晰版本后再次提交。',
    createdAt: '2026-11-07',
    read: true
  },
  {
    id: 'mg08',
    partnerId: 'p008',
    type: '系统',
    title: '欢迎使用伙伴门户',
    body: '您可以在门户完成询价、下单、对账、资质提交与培训学习。',
    createdAt: '2026-10-01',
    read: true
  }
];

export const ptdb = reactive({
  partnerId: 'p007',
  inquiries: inquirySeed.map(x => ({ ...x })),
  orders: orderSeed.map(x => ({ ...x })),
  quals: qualSeed.map(x => ({ ...x })),
  courses: courseSeed.map(x => ({ ...x })),
  enrollments: enrollmentSeed.map(x => ({ ...x })),
  notices: noticeSeed.map(x => ({ ...x })),
  messages: messageSeed.map(x => ({ ...x }))
});

export function resetPortal(): void {
  ptdb.partnerId = 'p007';
  ptdb.inquiries = inquirySeed.map(x => ({ ...x }));
  ptdb.orders = orderSeed.map(x => ({ ...x }));
  ptdb.quals = qualSeed.map(x => ({ ...x }));
  ptdb.courses = courseSeed.map(x => ({ ...x }));
  ptdb.enrollments = enrollmentSeed.map(x => ({ ...x }));
  ptdb.notices = noticeSeed.map(x => ({ ...x }));
  ptdb.messages = messageSeed.map(x => ({ ...x }));
}

// ============================================================
// 派生口径（阈值与判定只在这里）
// ============================================================

let seq = 9500;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}
function today(): string {
  return new Date().toISOString().slice(0, 10);
}
function daysSince(date: string): number {
  return Math.round((new Date(today()).getTime() - new Date(date).getTime()) / 86400000);
}

export { partnerName };

/** 门户身份切换：仅合格伙伴可进入门户自助 */
export function setPortalPartner(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = db.partners.find(x => x.id === id);
  if (!p || p.status !== 'qualified') {
    pushToast('warning', '只有「合格」状态的伙伴可以使用自助门户');
    return false;
  }
  ptdb.partnerId = id;
  return true;
}

// ---------------------------------------------------------------- 目录与提货价（复用价盘，不另建价格口径）
export function catalogItems(): PriceItem[] {
  return pdb.prices.filter(p => p.status === 'active');
}
export function catalogCategories(): string[] {
  return [...new Set(catalogItems().map(p => p.category))];
}
/** 门户提货价：促销期内取促销价，否则取渠道价；标准价/授权价仅作展示参考 */
export function portalPriceOf(p: PriceItem): number {
  if (p.promoPrice !== null && p.promoStart && p.promoEnd && p.promoStart <= today() && today() <= p.promoEnd) {
    return p.promoPrice;
  }
  return p.channelPrice;
}
export function isPromoActive(p: PriceItem): boolean {
  // 20261115-chenweihua：促销起止是可选字段，用显式判空收窄类型，Boolean() 不会让 TS 收窄。
  const { promoStart, promoEnd } = p;
  if (p.promoPrice === null || promoStart === null || promoEnd === null) return false;
  return promoStart <= today() && today() <= promoEnd;
}

// ---------------------------------------------------------------- 询价
export function inquiriesOf(partnerId: string): PortalInquiry[] {
  return ptdb.inquiries.filter(x => x.partnerId === partnerId);
}
export function isQuoteExpired(x: PortalInquiry): boolean {
  // 20261115-chenweihua：报价有效期是可选字段，Boolean() 不能让 TS 收窄，改用显式判空。
  return x.status === 'quoted' && x.quoteValidTo !== undefined && x.quoteValidTo < today();
}
export function checkInquiry(input: { sku: string; qty: number; targetPrice: number }): string[] {
  const issues: string[] = [];
  const item = catalogItems().find(p => p.sku === input.sku);
  if (!item) issues.push('请选择目录内生效中的产品');
  if (input.qty <= 0) issues.push('询价数量必须大于 0');
  if (input.targetPrice <= 0) issues.push('目标价必须大于 0');
  return issues;
}
export async function createInquiry(input: {
  sku: string;
  qty: number;
  targetPrice: number;
  note?: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const issues = checkInquiry(input);
  if (issues.length) {
    pushToast('warning', `询价被拦截：${issues.join('；')}`);
    return false;
  }
  const item = catalogItems().find(p => p.sku === input.sku)!;
  ptdb.inquiries.unshift({
    id: nextId('iq'),
    inqNo: `INQ-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: ptdb.partnerId,
    sku: item.sku,
    product: item.product,
    qty: input.qty,
    targetPrice: input.targetPrice,
    note: input.note?.trim() || undefined,
    status: 'submitted',
    createdAt: today()
  });
  pushToast('success', '询价已提交，等待平台报价');
  return true;
}
/** 接受报价：报价过期不可接受；接受后按报价生成待确认订单，询价闭环 */
export async function acceptQuote(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const x = ptdb.inquiries.find(i => i.id === id);
  if (!x || x.status !== 'quoted') {
    pushToast('warning', '只有已报价的询价可以接受');
    return false;
  }
  if (isQuoteExpired(x)) {
    pushToast('warning', '报价已过有效期，请重新询价');
    return false;
  }
  const orderNo = `PO-${today().slice(0, 4)}-${String(seq + 1).slice(-4)}`;
  ptdb.orders.unshift({
    id: nextId('po'),
    orderNo,
    partnerId: x.partnerId,
    sku: x.sku,
    product: x.product,
    qty: x.qty,
    price: x.quotedPrice ?? 0,
    status: 'submitted',
    createdAt: today(),
    submittedAt: today(),
    inquiryId: x.id
  });
  x.status = 'closed';
  pushToast('success', `已接受报价并生成订单 ${orderNo}（待确认）`);
  return true;
}

// ---------------------------------------------------------------- 伙伴订单与跟踪
export function ordersOf(partnerId: string): PortalOrder[] {
  return ptdb.orders.filter(x => x.partnerId === partnerId);
}
/** 订单金额（万元）= 数量 × 单价（元）/ 10000 */
export function orderAmount(o: PortalOrder): number {
  return Number(((o.qty * o.price) / 10000).toFixed(2));
}
export function isConfirmOverdue(o: PortalOrder): boolean {
  // 20261115-chenweihua：提交时间是可选字段，显式判空以收窄类型。
  return o.status === 'submitted' && o.submittedAt !== undefined && daysSince(o.submittedAt) > PORTAL_CONFIRM_DAYS;
}
export function confirmOverdueDays(o: PortalOrder): number {
  return isConfirmOverdue(o) && o.submittedAt ? daysSince(o.submittedAt) : 0;
}
export interface TrackStep {
  label: string;
  at?: string;
  done: boolean;
  detail?: string;
}
/** 订单跟踪时间线：提交→确认→发货→收货，取消单单独标注 */
export function orderTimeline(o: PortalOrder): TrackStep[] {
  if (o.status === 'cancelled') {
    return [
      { label: '提交订单', at: o.submittedAt, done: Boolean(o.submittedAt) },
      { label: '订单取消', at: o.cancelledAt, done: true, detail: o.cancelReason }
    ];
  }
  return [
    { label: '提交订单', at: o.submittedAt ?? o.createdAt, done: o.status !== 'draft' },
    { label: '平台确认', at: o.confirmedAt, done: Boolean(o.confirmedAt) },
    {
      label: '发货',
      at: o.shippedAt,
      done: Boolean(o.shippedAt),
      detail: o.trackingNo ? `物流单号 ${o.trackingNo}` : '物流单号待补'
    },
    { label: '确认收货', at: o.receivedAt, done: Boolean(o.receivedAt) }
  ];
}
export async function createOrder(input: { sku: string; qty: number; note?: string }): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const item = catalogItems().find(p => p.sku === input.sku);
  if (!item) {
    pushToast('warning', '请选择目录内生效中的产品');
    return false;
  }
  if (input.qty <= 0) {
    pushToast('warning', '下单数量必须大于 0');
    return false;
  }
  ptdb.orders.unshift({
    id: nextId('po'),
    orderNo: `PO-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: ptdb.partnerId,
    sku: item.sku,
    product: item.product,
    qty: input.qty,
    price: portalPriceOf(item),
    status: 'draft',
    createdAt: today(),
    note: input.note?.trim() || undefined
  });
  pushToast('success', '订单已保存为草稿，提交后进入平台确认');
  return true;
}
export async function submitOrder(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = ptdb.orders.find(x => x.id === id);
  if (!o || o.status !== 'draft') {
    pushToast('warning', '只有草稿订单可以提交');
    return false;
  }
  if (o.qty <= 0 || o.price <= 0) {
    pushToast('warning', '订单数量与单价必须大于 0');
    return false;
  }
  o.status = 'submitted';
  o.submittedAt = today();
  pushToast('success', `订单 ${o.orderNo} 已提交，等待平台确认`);
  return true;
}
export async function cancelOrder(id: string, reason: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = ptdb.orders.find(x => x.id === id);
  if (!o || o.status === 'received' || o.status === 'cancelled') {
    pushToast('warning', '已收货或已取消的订单不能取消');
    return false;
  }
  if (o.status === 'shipped') {
    pushToast('warning', '已发货订单请走退货流程，不能直接取消');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写取消原因，撤单要可追溯');
    return false;
  }
  o.status = 'cancelled';
  o.cancelledAt = today();
  o.cancelReason = reason.trim();
  pushToast('success', `订单 ${o.orderNo} 已取消`);
  return true;
}
export async function confirmReceive(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = ptdb.orders.find(x => x.id === id);
  if (!o || o.status !== 'shipped') {
    pushToast('warning', '只有已发货的订单可以确认收货');
    return false;
  }
  o.status = 'received';
  o.receivedAt = today();
  pushToast('success', `订单 ${o.orderNo} 已确认收货`);
  return true;
}

// ---------------------------------------------------------------- 对账单与返利（复用 POS 与激励台账）
export interface StatementMonth {
  month: string;
  sellIn: number;
  sellOut: number;
  returns: number;
}
export function statementMonths(partnerId: string): StatementMonth[] {
  return cdb.pos
    .filter(p => p.partnerId === partnerId)
    .map(p => ({ month: p.month, sellIn: p.sellIn, sellOut: p.sellOut, returns: p.returns }))
    .sort((a, b) => a.month.localeCompare(b.month));
}
export function rebatesOf(partnerId: string) {
  return idb.accruals.filter(a => a.partnerId === partnerId);
}
export function rebateTotal(partnerId: string): number {
  return Number(
    rebatesOf(partnerId)
      .reduce((t, a) => t + a.accrualAmount, 0)
      .toFixed(2)
  );
}
export function rebatePending(partnerId: string): number {
  return Number(
    rebatesOf(partnerId)
      .filter(a => a.payoutStatus === 'accrued' || a.payoutStatus === 'confirmed')
      .reduce((t, a) => t + a.accrualAmount, 0)
      .toFixed(2)
  );
}
export { incentiveTypeLabel, payoutStatusLabel };

// ---------------------------------------------------------------- 资质提交
export function qualsOf(partnerId: string): PortalQual[] {
  return ptdb.quals.filter(x => x.partnerId === partnerId);
}
export function qualDaysToExpiry(q: PortalQual): number {
  return -daysSince(q.validTo);
}
export function isQualExpiringSoon(q: PortalQual): boolean {
  const d = qualDaysToExpiry(q);
  return q.status === 'approved' && d >= 0 && d <= QUAL_EXPIRING_DAYS;
}
export function checkQual(input: { name: string; qualNo: string; validTo: string; fileName: string }): string[] {
  const issues: string[] = [];
  if (!input.name.trim()) issues.push('请填写资质名称');
  if (!input.qualNo.trim()) issues.push('请填写证照编号');
  if (!input.fileName.trim()) issues.push('请上传资质附件');
  if (!input.validTo || input.validTo <= today()) issues.push('资质有效期必须晚于今天，过期证照不能提交');
  return issues;
}
export async function submitQual(input: {
  name: string;
  qualNo: string;
  validTo: string;
  fileName: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const issues = checkQual(input);
  if (issues.length) {
    pushToast('warning', `资质提交被拦截：${issues.join('；')}`);
    return false;
  }
  const dup = ptdb.quals.find(
    q => q.partnerId === ptdb.partnerId && q.name === input.name.trim() && q.status === 'pending'
  );
  if (dup) {
    pushToast('warning', `「${input.name.trim()}」已有审核中的提交，请勿重复提交`);
    return false;
  }
  ptdb.quals.unshift({
    id: nextId('ql'),
    partnerId: ptdb.partnerId,
    name: input.name.trim(),
    qualNo: input.qualNo.trim(),
    validTo: input.validTo,
    status: 'pending',
    submittedAt: today(),
    fileName: input.fileName.trim()
  });
  pushToast('success', '资质已提交审核，审核通过后生效');
  return true;
}
/** 驳回重提：仅驳回件可重提，重提回到审核中 */
export async function resubmitQual(
  id: string,
  input: { qualNo: string; validTo: string; fileName: string }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const q = ptdb.quals.find(x => x.id === id);
  if (!q || q.status !== 'rejected') {
    pushToast('warning', '只有被驳回的资质可以重新提交');
    return false;
  }
  const issues = checkQual({ name: q.name, qualNo: input.qualNo, validTo: input.validTo, fileName: input.fileName });
  if (issues.length) {
    pushToast('warning', `重新提交被拦截：${issues.join('；')}`);
    return false;
  }
  q.qualNo = input.qualNo.trim();
  q.validTo = input.validTo;
  q.fileName = input.fileName.trim();
  q.status = 'pending';
  q.submittedAt = today();
  q.reviewNote = undefined;
  pushToast('success', `「${q.name}」已重新提交审核`);
  return true;
}

// ---------------------------------------------------------------- 培训与证书
export function enrollmentsOf(partnerId: string): PortalEnrollment[] {
  return ptdb.enrollments.filter(x => x.partnerId === partnerId);
}
export function courseOf(id: string): PortalCourse | undefined {
  return ptdb.courses.find(c => c.id === id);
}
/** 学习过期：报名超 COURSE_VALID_DAYS 天未完成 */
export function isEnrollmentExpired(e: PortalEnrollment): boolean {
  return e.status === 'enrolled' && daysSince(e.enrolledAt) > COURSE_VALID_DAYS;
}
export function certDaysToExpiry(e: PortalEnrollment): number {
  return e.certValidTo ? -daysSince(e.certValidTo) : 0;
}
export function isCertExpiringSoon(e: PortalEnrollment): boolean {
  const d = certDaysToExpiry(e);
  return e.status === 'completed' && Boolean(e.certValidTo) && d >= 0 && d <= QUAL_EXPIRING_DAYS;
}
export async function enrollCourse(courseId: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = courseOf(courseId);
  if (!c) {
    pushToast('warning', '课程不存在');
    return false;
  }
  const active = ptdb.enrollments.find(
    e => e.partnerId === ptdb.partnerId && e.courseId === courseId && e.status === 'enrolled' && !isEnrollmentExpired(e)
  );
  if (active) {
    pushToast('warning', '该课程已在学习中，请勿重复报名');
    return false;
  }
  ptdb.enrollments.unshift({
    id: nextId('en'),
    partnerId: ptdb.partnerId,
    courseId,
    status: 'enrolled',
    progress: 0,
    enrolledAt: today()
  });
  pushToast('success', `已报名「${c.title}」，请在 ${COURSE_VALID_DAYS} 天内完成学习`);
  return true;
}
/** 学习推进：每次 +25%，满 100% 自动结业并颁发证书（有效期 CERT_VALID_DAYS 天） */
export async function studyCourse(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const e = ptdb.enrollments.find(x => x.id === id);
  if (!e || e.status !== 'enrolled') {
    pushToast('warning', '只有学习中的课程可以推进进度');
    return false;
  }
  if (isEnrollmentExpired(e)) {
    e.status = 'expired';
    pushToast('warning', '学习已过期，请重新报名');
    return false;
  }
  e.progress = Math.min(100, e.progress + 25);
  if (e.progress >= 100) {
    e.status = 'completed';
    e.completedAt = today();
    const c = courseOf(e.courseId);
    e.certNo = `CERT-${c?.code ?? 'GEN'}-${today().slice(0, 4)}-${String(seq).slice(-4)}`;
    const d = new Date(today());
    d.setDate(d.getDate() + CERT_VALID_DAYS);
    e.certValidTo = d.toISOString().slice(0, 10);
    pushToast('success', `「${c?.title ?? '课程'}」已结业，证书 ${e.certNo} 已颁发`);
    return true;
  }
  pushToast('success', `学习进度 ${e.progress}%`);
  return true;
}

// ---------------------------------------------------------------- 公告与消息
export function messagesOf(partnerId: string): PortalMessage[] {
  return ptdb.messages.filter(m => m.partnerId === partnerId);
}
export function unreadCount(partnerId: string): number {
  return messagesOf(partnerId).filter(m => !m.read).length;
}
export function markRead(id: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const m = ptdb.messages.find(x => x.id === id);
  if (m) m.read = true;
}
export function markAllRead(partnerId: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  for (const m of ptdb.messages) {
    if (m.partnerId === partnerId) m.read = true;
  }
  pushToast('success', '全部消息已标记为已读');
}

// ---------------------------------------------------------------- 门户指标与巡检
export function portalMetrics(partnerId: string): {
  openInquiries: number;
  expiredQuotes: number;
  pendingOrders: number;
  toReceive: number;
  confirmOverdue: number;
  unread: number;
  pendingQuals: number;
  expiredQuals: number;
  expiringQuals: number;
  studying: number;
  expiringCerts: number;
  rebateTotal: number;
  rebatePending: number;
} {
  const inqs = inquiriesOf(partnerId);
  const orders = ordersOf(partnerId);
  const quals = qualsOf(partnerId);
  const ens = enrollmentsOf(partnerId);
  return {
    openInquiries: inqs.filter(x => x.status === 'submitted' || (x.status === 'quoted' && !isQuoteExpired(x))).length,
    expiredQuotes: inqs.filter(isQuoteExpired).length,
    pendingOrders: orders.filter(o => o.status === 'submitted' || o.status === 'confirmed').length,
    toReceive: orders.filter(o => o.status === 'shipped').length,
    confirmOverdue: orders.filter(isConfirmOverdue).length,
    unread: unreadCount(partnerId),
    pendingQuals: quals.filter(q => q.status === 'pending').length,
    expiredQuals: quals.filter(q => q.status === 'expired' || (q.status === 'approved' && qualDaysToExpiry(q) < 0))
      .length,
    expiringQuals: quals.filter(isQualExpiringSoon).length,
    studying: ens.filter(e => e.status === 'enrolled' && !isEnrollmentExpired(e)).length,
    expiringCerts: ens.filter(isCertExpiringSoon).length,
    rebateTotal: rebateTotal(partnerId),
    rebatePending: rebatePending(partnerId)
  };
}

/** 伙伴生态认证（复用 opportunity 域，门户只读展示） */
export function ecoCertsOf(partnerId: string) {
  return odb.certs.filter(c => c.partnerId === partnerId);
}
