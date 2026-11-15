// 20261114-chenweihua：经销商授权数据层（授权区域/产品线/期限/额度 + 续期审批 + 额度占用 + 越权下单校验）。
// 依赖：vue、demo/store（db 伙伴主档 / pushToast）。被依赖：authorization.vue、PvAuth* 组件。
// 约束：额度占用只认「未结清订单」，结清即释放；越权校验口径只在本文件，页面不得自算；
//       续期审批通过才回写有效期，复核人不得与申请人相同；金额单位万元，比率 0–1，日期 YYYY-MM-DD。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与状态字典
// ============================================================

export type AuthGrade = 'exclusive' | 'regional' | 'dealer';
export type AuthStatus = 'active' | 'expired' | 'suspended' | 'terminated';
export type RenewalStatus = 'pending' | 'approved' | 'rejected';

export interface Authorization {
  id: string;
  authNo: string;
  partnerId: string;
  grade: AuthGrade;
  /** 授权区域（可多选） */
  regions: string[];
  /** 授权产品线（与价盘品类同词汇，跨域一致） */
  lines: string[];
  validFrom: string;
  validTo: string;
  /** 授信额度（万元） */
  creditLimit: number;
  status: AuthStatus;
  suspendReason?: string;
  terminateReason?: string;
  version: number;
  updatedBy: string;
  updatedAt: string;
}

export interface AuthRenewal {
  id: string;
  authId: string;
  /** 申请时失效日快照：审批通过会回写授权，旧值不能从当前值读，否则显示「新 → 新」 */
  oldValidTo: string;
  newValidTo: string;
  reason: string;
  applicant: string;
  appliedAt: string;
  status: RenewalStatus;
  reviewer?: string;
  reviewedAt?: string;
  opinion?: string;
}

export interface ChannelOrder {
  id: string;
  orderNo: string;
  partnerId: string;
  /** 下单所依据的授权；null＝无授权下单（越权） */
  authId: string | null;
  region: string;
  line: string;
  /** 订单金额（万元） */
  amount: number;
  orderDate: string;
  /** open＝未结清（占用额度）；settled＝已结清（释放额度） */
  settleStatus: 'open' | 'settled';
}

export const authGradeLabel: Record<AuthGrade, string> = {
  exclusive: '独家经销',
  regional: '区域经销',
  dealer: '授权经销商'
};
export const authStatusLabel: Record<AuthStatus, string> = {
  active: '生效中',
  expired: '已过期',
  suspended: '已暂停',
  terminated: '已终止'
};
export const authStatusTagType: Record<AuthStatus, 'success' | 'warning' | 'error' | 'default'> = {
  active: 'success',
  expired: 'warning',
  suspended: 'error',
  terminated: 'default'
};
export const renewalStatusLabel: Record<RenewalStatus, string> = {
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回'
};
export const settleStatusLabel: Record<ChannelOrder['settleStatus'], string> = {
  open: '未结清',
  settled: '已结清'
};

/** 区域与产品线词汇表：区域按销售大区，产品线与价盘品类一致，避免跨域各说各话 */
export const REGIONS = ['华东', '华南', '华北', '华中', '西南', '西北', '东北'];
export const PRODUCT_LINES = ['机械件', '电气件', '化工', '包材', '电子', '设备'];

/** 续期预警窗口：距失效日 ≤ 该天数视为「即将到期」 */
export const AUTH_EXPIRING_DAYS = 60;
/** 额度预警线：占用率达到该值即预警（含超额） */
export const LIMIT_WARN_RATIO = 0.8;

// ============================================================
// 种子（20 条授权：正常 / 临期 / 过期 / 暂停 / 终止 / 过期仍生效 / 零额度 / 未生效）
// ============================================================

export const authSeed: Authorization[] = [
  {
    id: 'au01',
    authNo: 'AUTH-2026-0001',
    partnerId: 'p007',
    grade: 'exclusive',
    regions: ['华东', '华南'],
    lines: ['机械件', '电气件', '设备'],
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    creditLimit: 800,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-01-05'
  },
  {
    id: 'au02',
    authNo: 'AUTH-2026-0002',
    partnerId: 'p007',
    grade: 'regional',
    regions: ['华北'],
    lines: ['电子'],
    validFrom: '2026-03-01',
    validTo: '2027-02-28',
    creditLimit: 300,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-03-01'
  },
  {
    id: 'au03',
    authNo: 'AUTH-2026-0003',
    partnerId: 'p008',
    grade: 'regional',
    regions: ['华南', '华中'],
    lines: ['机械件', '化工'],
    validFrom: '2026-01-01',
    validTo: '2026-11-30',
    creditLimit: 500,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-01-05'
  },
  {
    id: 'au04',
    authNo: 'AUTH-2026-0004',
    partnerId: 'p008',
    grade: 'dealer',
    regions: ['西南'],
    lines: ['包材'],
    validFrom: '2026-06-01',
    validTo: '2027-05-31',
    creditLimit: 120,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-06-01'
  },
  {
    id: 'au05',
    authNo: 'AUTH-2026-0005',
    partnerId: 'p009',
    grade: 'regional',
    regions: ['华北', '东北'],
    lines: ['机械件'],
    validFrom: '2026-02-01',
    validTo: '2027-12-20',
    creditLimit: 260,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-02-01'
  },
  {
    id: 'au06',
    authNo: 'AUTH-2025-0016',
    partnerId: 'p009',
    grade: 'dealer',
    regions: ['华中'],
    lines: ['电气件'],
    validFrom: '2025-11-01',
    validTo: '2026-10-31',
    creditLimit: 150,
    status: 'expired',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2025-11-01'
  },
  {
    id: 'au07',
    authNo: 'AUTH-2026-0007',
    partnerId: 'p010',
    grade: 'regional',
    regions: ['西北', '西南'],
    lines: ['机械件', '化工'],
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    creditLimit: 200,
    status: 'suspended',
    // 20261114-chenweihua：异常样本——回款逾期触发信用冻结，暂停期间禁止下单
    suspendReason: '连续两个季度回款逾期，信用冻结',
    version: 2,
    updatedBy: '渠道总监·何静',
    updatedAt: '2026-09-15'
  },
  {
    id: 'au08',
    authNo: 'AUTH-2026-0008',
    partnerId: 'p003',
    grade: 'dealer',
    regions: ['华东'],
    lines: ['化工', '包材'],
    validFrom: '2026-04-01',
    validTo: '2027-03-31',
    creditLimit: 180,
    status: 'active',
    version: 2,
    updatedBy: '渠道总监·何静',
    updatedAt: '2026-09-28'
  },
  {
    id: 'au09',
    authNo: 'AUTH-2026-0009',
    partnerId: 'p014',
    grade: 'dealer',
    regions: ['华中', '华南'],
    lines: ['包材'],
    validFrom: '2026-05-01',
    validTo: '2026-11-25',
    creditLimit: 90,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-05-01'
  },
  {
    id: 'au10',
    authNo: 'AUTH-2026-0010',
    partnerId: 'p020',
    grade: 'regional',
    regions: ['华东'],
    lines: ['电子', '电气件'],
    validFrom: '2026-07-01',
    validTo: '2027-06-30',
    creditLimit: 220,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-07-01'
  },
  {
    id: 'au11',
    authNo: 'AUTH-2025-0011',
    partnerId: 'p021',
    grade: 'dealer',
    regions: ['华中'],
    lines: ['机械件'],
    validFrom: '2025-06-01',
    validTo: '2026-05-31',
    creditLimit: 100,
    status: 'terminated',
    terminateReason: '列入失信黑名单，终止合作',
    version: 3,
    updatedBy: '渠道总监·何静',
    updatedAt: '2026-05-20'
  },
  {
    id: 'au12',
    authNo: 'AUTH-2026-0012',
    partnerId: 'p024',
    grade: 'regional',
    regions: ['华东', '华北'],
    lines: ['机械件', '电气件', '电子'],
    validFrom: '2026-01-01',
    validTo: '2026-12-05',
    creditLimit: 400,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-01-05'
  },
  {
    id: 'au13',
    authNo: 'AUTH-2026-0013',
    partnerId: 'p024',
    grade: 'dealer',
    regions: ['华南'],
    lines: ['化工'],
    validFrom: '2026-08-01',
    validTo: '2027-07-31',
    creditLimit: 100,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-08-01'
  },
  {
    id: 'au14',
    authNo: 'AUTH-2026-0014',
    partnerId: 'p007',
    grade: 'dealer',
    regions: ['西南', '西北'],
    lines: ['包材', '化工'],
    validFrom: '2026-09-01',
    validTo: '2027-08-31',
    creditLimit: 150,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-09-01'
  },
  {
    id: 'au15',
    authNo: 'AUTH-2026-0015',
    partnerId: 'p008',
    grade: 'exclusive',
    regions: ['华东'],
    lines: ['设备'],
    validFrom: '2026-10-01',
    validTo: '2027-09-30',
    creditLimit: 600,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-10-01'
  },
  {
    id: 'au16',
    authNo: 'AUTH-2026-0016',
    partnerId: 'p009',
    grade: 'dealer',
    regions: ['华南'],
    lines: ['电子'],
    validFrom: '2026-11-01',
    validTo: '2027-10-31',
    creditLimit: 80,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'au17',
    authNo: 'AUTH-2026-0017',
    partnerId: 'p003',
    grade: 'regional',
    regions: ['华北'],
    lines: ['机械件'],
    validFrom: '2026-01-01',
    // 20261114-chenweihua：异常样本——已过有效期但状态仍标「生效中」，与价盘域同类问题，校验必须抓出
    validTo: '2026-11-10',
    creditLimit: 160,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-01-05'
  },
  {
    id: 'au18',
    authNo: 'AUTH-2026-0018',
    partnerId: 'p014',
    grade: 'dealer',
    regions: ['华北'],
    lines: ['化工'],
    // 20261114-chenweihua：边界样本——授权尚未到生效日，提前下单必须被拦
    validFrom: '2026-12-01',
    validTo: '2027-11-30',
    creditLimit: 60,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'au19',
    authNo: 'AUTH-2026-0019',
    partnerId: 'p020',
    grade: 'dealer',
    regions: ['华中'],
    lines: ['包材'],
    validFrom: '2026-02-01',
    validTo: '2026-08-31',
    creditLimit: 70,
    status: 'expired',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-02-01'
  },
  {
    id: 'au20',
    authNo: 'AUTH-2026-0020',
    partnerId: 'p024',
    grade: 'dealer',
    regions: ['东北'],
    lines: ['设备'],
    validFrom: '2026-03-01',
    validTo: '2027-02-28',
    // 20261114-chenweihua：异常样本——零额度授权（录入事故），任何下单都会超额，必须整改
    creditLimit: 0,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-03-01'
  }
];

// ============================================================
// 种子（6 条续期：4 待审 / 1 通过 / 1 驳回；通过的已回写有效期）
// ============================================================

export const renewalSeed: AuthRenewal[] = [
  {
    id: 'rn01',
    authId: 'au03',
    oldValidTo: '2026-11-30',
    newValidTo: '2027-11-30',
    reason: '年度框架续签，华南华中机械件化工分销延续',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-10',
    status: 'pending'
  },
  {
    id: 'rn02',
    authId: 'au09',
    oldValidTo: '2026-11-25',
    newValidTo: '2027-05-25',
    reason: '包材分销合作稳定，申请续期半年',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-12',
    status: 'pending'
  },
  {
    id: 'rn03',
    authId: 'au12',
    oldValidTo: '2026-12-05',
    newValidTo: '2027-12-05',
    reason: '华东华北核心经销商年度续签',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-13',
    status: 'pending'
  },
  {
    id: 'rn04',
    authId: 'au06',
    oldValidTo: '2026-10-31',
    newValidTo: '2027-10-31',
    reason: '过期授权续期，恢复华中电气件分销',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-11-08',
    status: 'pending'
  },
  {
    id: 'rn05',
    authId: 'au08',
    oldValidTo: '2026-09-30',
    newValidTo: '2027-03-31',
    reason: '华东化工包材分销续期一年',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-09-25',
    status: 'approved',
    reviewer: '渠道总监·何静',
    reviewedAt: '2026-09-28',
    opinion: '同意，回款与动销均达标'
  },
  {
    id: 'rn06',
    authId: 'au19',
    oldValidTo: '2026-08-31',
    newValidTo: '2027-02-28',
    reason: '华中包材授权续期',
    applicant: '渠道部·赵磊',
    appliedAt: '2026-09-05',
    status: 'rejected',
    reviewer: '渠道总监·何静',
    reviewedAt: '2026-09-07',
    opinion: '华中包材已有新经销商承接，不再续期'
  }
];

// ============================================================
// 种子（22 条渠道订单：正常 / 越区 / 越线 / 过期 / 暂停 / 终止 / 无授权 / 超额）
// ============================================================

export const orderSeed: ChannelOrder[] = [
  {
    id: 'co01',
    orderNo: 'CO20261008',
    partnerId: 'p007',
    authId: 'au01',
    region: '华东',
    line: '机械件',
    amount: 520,
    orderDate: '2026-10-08',
    settleStatus: 'open'
  },
  {
    id: 'co02',
    orderNo: 'CO20261021',
    partnerId: 'p007',
    authId: 'au01',
    region: '华南',
    line: '电气件',
    amount: 180,
    orderDate: '2026-10-21',
    settleStatus: 'open'
  },
  {
    id: 'co03',
    orderNo: 'CO20260915',
    partnerId: 'p007',
    authId: 'au01',
    region: '华东',
    line: '设备',
    amount: 96,
    orderDate: '2026-09-15',
    settleStatus: 'settled'
  },
  {
    id: 'co04',
    orderNo: 'CO20261012',
    partnerId: 'p008',
    authId: 'au03',
    region: '华南',
    line: '机械件',
    amount: 300,
    orderDate: '2026-10-12',
    settleStatus: 'open'
  },
  {
    id: 'co05',
    orderNo: 'CO20261102',
    partnerId: 'p008',
    authId: 'au03',
    region: '华中',
    line: '化工',
    amount: 160,
    orderDate: '2026-11-02',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：越权样本——华东不在 au03 授权区域（已结清仍留痕，供整改追溯）
  {
    id: 'co06',
    orderNo: 'CO20261105',
    partnerId: 'p008',
    authId: 'au03',
    region: '华东',
    line: '机械件',
    amount: 88,
    orderDate: '2026-11-05',
    settleStatus: 'settled'
  },
  {
    id: 'co07',
    orderNo: 'CO20261018',
    partnerId: 'p009',
    authId: 'au05',
    region: '华北',
    line: '机械件',
    amount: 120,
    orderDate: '2026-10-18',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：越权样本——电气件不在 au05 授权产品线
  {
    id: 'co08',
    orderNo: 'CO20261103',
    partnerId: 'p009',
    authId: 'au05',
    region: '东北',
    line: '电气件',
    amount: 45,
    orderDate: '2026-11-03',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：越权样本——授权已过期仍下单
  {
    id: 'co09',
    orderNo: 'CO20261106',
    partnerId: 'p009',
    authId: 'au06',
    region: '华中',
    line: '电气件',
    amount: 66,
    orderDate: '2026-11-06',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：越权样本——暂停期间下单
  {
    id: 'co10',
    orderNo: 'CO20261025',
    partnerId: 'p010',
    authId: 'au07',
    region: '西北',
    line: '机械件',
    amount: 90,
    orderDate: '2026-10-25',
    settleStatus: 'open'
  },
  {
    id: 'co11',
    orderNo: 'CO20260910',
    partnerId: 'p010',
    authId: 'au07',
    region: '西南',
    line: '化工',
    amount: 30,
    orderDate: '2026-09-10',
    settleStatus: 'settled'
  },
  {
    id: 'co12',
    orderNo: 'CO20261030',
    partnerId: 'p003',
    authId: 'au08',
    region: '华东',
    line: '化工',
    amount: 60,
    orderDate: '2026-10-30',
    settleStatus: 'open'
  },
  {
    id: 'co13',
    orderNo: 'CO20261101',
    partnerId: 'p014',
    authId: 'au09',
    region: '华中',
    line: '包材',
    amount: 52,
    orderDate: '2026-11-01',
    settleStatus: 'open'
  },
  {
    id: 'co14',
    orderNo: 'CO20261015',
    partnerId: 'p020',
    authId: 'au10',
    region: '华东',
    line: '电子',
    amount: 130,
    orderDate: '2026-10-15',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：越权样本——终止合作后的历史订单（留痕不删除）
  {
    id: 'co15',
    orderNo: 'CO20260420',
    partnerId: 'p021',
    authId: 'au11',
    region: '华中',
    line: '机械件',
    amount: 28,
    orderDate: '2026-04-20',
    settleStatus: 'settled'
  },
  {
    id: 'co16',
    orderNo: 'CO20261010',
    partnerId: 'p024',
    authId: 'au12',
    region: '华东',
    line: '机械件',
    amount: 260,
    orderDate: '2026-10-10',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：超额样本——两笔未结清合计 440 > 额度 400
  {
    id: 'co17',
    orderNo: 'CO20261104',
    partnerId: 'p024',
    authId: 'au12',
    region: '华北',
    line: '电气件',
    amount: 180,
    orderDate: '2026-11-04',
    settleStatus: 'open'
  },
  {
    id: 'co18',
    orderNo: 'CO20261108',
    partnerId: 'p024',
    authId: 'au13',
    region: '华南',
    line: '化工',
    amount: 40,
    orderDate: '2026-11-08',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：越权样本——云启信息无任何经销授权（ISV 伙伴直接下渠道单）
  {
    id: 'co19',
    orderNo: 'CO20261107',
    partnerId: 'p005',
    authId: null,
    region: '华东',
    line: '电子',
    amount: 22,
    orderDate: '2026-11-07',
    settleStatus: 'open'
  },
  {
    id: 'co20',
    orderNo: 'CO20261028',
    partnerId: 'p007',
    authId: 'au02',
    region: '华北',
    line: '电子',
    amount: 75,
    orderDate: '2026-10-28',
    settleStatus: 'open'
  },
  {
    id: 'co21',
    orderNo: 'CO20261109',
    partnerId: 'p008',
    authId: 'au15',
    region: '华东',
    line: '设备',
    amount: 350,
    orderDate: '2026-11-09',
    settleStatus: 'open'
  },
  // 20261114-chenweihua：超额样本——52+46=98 > 额度 90
  {
    id: 'co22',
    orderNo: 'CO20261111',
    partnerId: 'p014',
    authId: 'au09',
    region: '华南',
    line: '包材',
    amount: 46,
    orderDate: '2026-11-11',
    settleStatus: 'open'
  }
];

export const adb = reactive({
  auths: authSeed.map(a => ({ ...a, regions: [...a.regions], lines: [...a.lines] })),
  renewals: renewalSeed.map(r => ({ ...r })),
  orders: orderSeed.map(o => ({ ...o }))
});

export function resetAuthorization(): void {
  adb.auths = authSeed.map(a => ({ ...a, regions: [...a.regions], lines: [...a.lines] }));
  adb.renewals = renewalSeed.map(r => ({ ...r }));
  adb.orders = orderSeed.map(o => ({ ...o }));
}

// ============================================================
// 派生口径（阈值与判定只在这里）
// ============================================================

let seq = 7000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 伙伴简称统一取主档，避免展示名与伙伴主档脱节 */
export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

export function authOf(id: string | null): Authorization | undefined {
  return adb.auths.find(a => a.id === id);
}

export function renewalsOf(authId: string): AuthRenewal[] {
  return adb.renewals.filter(r => r.authId === authId);
}

/** 距失效日天数（负数＝已过期） */
export function daysToAuthExpiry(a: Authorization): number {
  return Math.round((new Date(a.validTo).getTime() - new Date(today()).getTime()) / 86400000);
}

/** 即将到期：生效中且距失效 ≤ AUTH_EXPIRING_DAYS 天（含已过期仍标生效的异常） */
export function isAuthExpiringSoon(a: Authorization): boolean {
  return a.status === 'active' && daysToAuthExpiry(a) <= AUTH_EXPIRING_DAYS;
}

/** 额度占用：只认未结清订单；结清即释放。比率 0–1（额度为 0 时返回 0，异常另行校验） */
export function occupancyOf(a: Authorization): { used: number; ratio: number } {
  const used = adb.orders.filter(o => o.authId === a.id && o.settleStatus === 'open').reduce((s, o) => s + o.amount, 0);
  return { used, ratio: a.creditLimit > 0 ? used / a.creditLimit : 0 };
}

/** 结构性异常：过期仍生效 / 零额度 / 缺区域 / 缺产品线 / 暂停缺原因 */
export function authIssuesOf(a: Authorization): string[] {
  const issues: string[] = [];
  if (a.status === 'active' && a.validTo < today()) issues.push('已过有效期仍标「生效中」');
  if (a.creditLimit <= 0) issues.push('授信额度为零或负值');
  if (!a.regions.length) issues.push('授权区域缺失');
  if (!a.lines.length) issues.push('授权产品线缺失');
  if (a.status === 'suspended' && !a.suspendReason) issues.push('暂停缺少原因');
  return issues;
}

export function authIssues(): { auth: Authorization; issues: string[] }[] {
  return adb.auths.map(a => ({ auth: a, issues: authIssuesOf(a) })).filter(x => x.issues.length > 0);
}

/**
 * 越权下单校验（单一口径）：
 * mode='new' 新单入口校验（占用+本单金额）；'open' 存量未结清（占用已含本单）；'settled' 存量已结清（不查额度）。
 * 历史越权订单允许存在于种子作整改对象，新单在入口一律拦截。
 */
export function checkOrder(input: {
  partnerId: string;
  region: string;
  line: string;
  amount: number;
  authId?: string | null;
  orderDate?: string;
  mode: 'new' | 'open' | 'settled';
}): { authId: string | null; issues: string[] } {
  const auths = adb.auths.filter(a => a.partnerId === input.partnerId);
  if (!auths.length) {
    return { authId: null, issues: ['无授权：该伙伴未取得任何经销授权'] };
  }
  const declared = input.authId ? authOf(input.authId) : undefined;
  const matched =
    declared ?? auths.find(a => a.regions.includes(input.region) && a.lines.includes(input.line)) ?? auths[0];
  const issues: string[] = [];
  if (!matched.regions.includes(input.region)) {
    issues.push(`越区：「${input.region}」不在授权区域（${matched.regions.join(' / ')}）`);
  }
  if (!matched.lines.includes(input.line)) {
    issues.push(`越产品线：「${input.line}」不在授权产品线（${matched.lines.join(' / ')}）`);
  }
  if (matched.status === 'suspended') issues.push('授权已暂停：暂停期间禁止下单');
  if (matched.status === 'terminated') issues.push('授权已终止：合作已结束');
  const date = input.orderDate ?? today();
  const inPeriod = matched.validFrom <= date && matched.validTo >= date;
  if (matched.status === 'expired' || matched.validTo < date) {
    issues.push(`授权已过期：有效期至 ${matched.validTo}`);
  } else if (matched.validFrom > date) {
    issues.push(`授权未生效：${matched.validFrom} 起生效`);
  }
  // 20261114-chenweihua：额度只在授权有效时校验——已过期/暂停的单已被状态拦截，再报超额是噪音
  if (matched.status === 'active' && inPeriod && input.mode !== 'settled') {
    const occ = occupancyOf(matched).used;
    const projected = input.mode === 'new' ? occ + input.amount : occ;
    if (projected > matched.creditLimit) {
      issues.push(
        input.mode === 'new'
          ? `超出授信额度：占用 ${occ} + 本单 ${input.amount} > 额度 ${matched.creditLimit}（万元）`
          : `超出授信额度：占用 ${occ} > 额度 ${matched.creditLimit}（万元）`
      );
    }
  }
  return { authId: matched.id, issues };
}

/** 存量订单的越权结果（随授权状态实时变化，不缓存结论） */
export function orderViolations(o: ChannelOrder): string[] {
  return checkOrder({
    partnerId: o.partnerId,
    region: o.region,
    line: o.line,
    amount: o.amount,
    authId: o.authId,
    orderDate: o.orderDate,
    mode: o.settleStatus === 'open' ? 'open' : 'settled'
  }).issues;
}

export function authorizationMetrics(): {
  total: number;
  activeCount: number;
  expiringCount: number;
  abnormalCount: number;
  avgOccupancy: number;
  violationOrders: number;
  pendingRenewals: number;
} {
  const active = adb.auths.filter(a => a.status === 'active');
  const withLimit = active.filter(a => a.creditLimit > 0);
  const avg = withLimit.length ? withLimit.reduce((s, a) => s + occupancyOf(a).ratio, 0) / withLimit.length : 0;
  return {
    total: adb.auths.length,
    activeCount: active.length,
    expiringCount: adb.auths.filter(isAuthExpiringSoon).length,
    abnormalCount: adb.auths.filter(a => a.status !== 'active').length,
    avgOccupancy: Number(avg.toFixed(4)),
    violationOrders: adb.orders.filter(o => orderViolations(o).length > 0).length,
    pendingRenewals: adb.renewals.filter(r => r.status === 'pending').length
  };
}

// ============================================================
// 动作（校验失败 pushToast 点名原因并返回 false，弹窗不关）
// ============================================================

export async function createAuthorization(input: {
  partnerId: string;
  grade: AuthGrade;
  regions: string[];
  lines: string[];
  validFrom: string;
  validTo: string;
  creditLimit: number;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = db.partners.find(x => x.id === input.partnerId);
  if (!p) {
    pushToast('warning', '请先选择伙伴');
    return false;
  }
  if (p.status !== 'qualified') {
    pushToast('warning', `只有「合格」状态的伙伴可以新建授权（当前主档状态不允许）`);
    return false;
  }
  if (!input.regions.length || !input.lines.length) {
    pushToast('warning', '授权区域与产品线至少各选一项');
    return false;
  }
  if (!input.validFrom || !input.validTo || input.validTo <= input.validFrom) {
    pushToast('warning', '失效日必须晚于生效日');
    return false;
  }
  if (input.creditLimit <= 0) {
    pushToast('warning', '授信额度必须大于 0');
    return false;
  }
  // 20261114-chenweihua：同伙伴同区域同产品线不允许重复授权，否则额度与越权校验都会失真
  const dup = adb.auths.find(
    a =>
      a.partnerId === input.partnerId &&
      a.status === 'active' &&
      a.regions.some(r => input.regions.includes(r)) &&
      a.lines.some(l => input.lines.includes(l))
  );
  if (dup) {
    pushToast('warning', `与生效授权 ${dup.authNo} 的区域/产品线重叠，不允许重复授权`);
    return false;
  }
  adb.auths.unshift({
    id: nextId('au'),
    authNo: `AUTH-${today().slice(0, 4)}-${String(adb.auths.length + 1).padStart(4, '0')}`,
    partnerId: input.partnerId,
    grade: input.grade,
    regions: [...input.regions],
    lines: [...input.lines],
    validFrom: input.validFrom,
    validTo: input.validTo,
    creditLimit: input.creditLimit,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: today()
  });
  pushToast('success', `已为「${p.shortName}」新建授权`);
  return true;
}

export async function applyRenewal(authId: string, input: { newValidTo: string; reason: string }): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = authOf(authId);
  if (!a) {
    pushToast('warning', '授权记录不存在');
    return false;
  }
  if (a.status === 'suspended') {
    pushToast('warning', '暂停中的授权不能申请续期，请先解除暂停');
    return false;
  }
  if (a.status === 'terminated') {
    pushToast('warning', '已终止的授权不能续期');
    return false;
  }
  if (!input.reason.trim()) {
    pushToast('warning', '请填写续期原因，审批需要依据');
    return false;
  }
  const floor = a.validTo > today() ? a.validTo : today();
  if (!input.newValidTo || input.newValidTo <= floor) {
    pushToast('warning', `续期后的失效日必须晚于 ${floor}`);
    return false;
  }
  if (adb.renewals.some(r => r.authId === authId && r.status === 'pending')) {
    pushToast('warning', '该授权已有待审批的续期申请，请先处理完再提新单');
    return false;
  }
  adb.renewals.unshift({
    id: nextId('rn'),
    authId,
    oldValidTo: a.validTo,
    newValidTo: input.newValidTo,
    reason: input.reason.trim(),
    applicant: '渠道部·赵磊',
    appliedAt: today(),
    status: 'pending'
  });
  pushToast('success', '续期申请已提交，审批通过后才会延长有效期');
  return true;
}

export async function reviewRenewal(
  renewalId: string,
  decision: { approved: boolean; reviewer: string; opinion: string }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const r = adb.renewals.find(x => x.id === renewalId);
  if (!r || r.status !== 'pending') {
    pushToast('warning', '只有待审批的续期申请可以处理');
    return false;
  }
  if (!decision.opinion.trim()) {
    pushToast('warning', '请填写审批意见，留痕不能为空');
    return false;
  }
  // 20261114-chenweihua：复核人≠申请人，与绩效域同口径，防止自批自续
  if (decision.reviewer === r.applicant) {
    pushToast('warning', '复核人不能与申请人相同');
    return false;
  }
  r.status = decision.approved ? 'approved' : 'rejected';
  r.reviewer = decision.reviewer;
  r.reviewedAt = today();
  r.opinion = decision.opinion.trim();
  if (decision.approved) {
    const a = authOf(r.authId);
    if (a) {
      a.validTo = r.newValidTo;
      a.status = 'active';
      a.version += 1;
      a.updatedBy = decision.reviewer;
      a.updatedAt = today();
    }
  }
  pushToast('success', decision.approved ? '续期已通过，有效期已延长' : '续期已驳回，授权保持原状');
  return true;
}

export async function suspendAuthorization(id: string, reason: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = authOf(id);
  if (!a || a.status !== 'active') {
    pushToast('warning', '只有生效中的授权可以暂停');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写暂停原因，渠道需要知道依据');
    return false;
  }
  a.status = 'suspended';
  a.suspendReason = reason.trim();
  a.version += 1;
  a.updatedBy = '渠道总监·何静';
  a.updatedAt = today();
  pushToast('success', `授权 ${a.authNo} 已暂停，期间下单将被拦截`);
  return true;
}

export async function resumeAuthorization(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = authOf(id);
  if (!a || a.status !== 'suspended') {
    pushToast('warning', '只有暂停中的授权可以解除暂停');
    return false;
  }
  a.suspendReason = undefined;
  a.version += 1;
  a.updatedBy = '渠道总监·何静';
  a.updatedAt = today();
  if (a.validTo < today()) {
    a.status = 'expired';
    pushToast('info', '已解除暂停，但授权已过期，请走续期流程');
  } else {
    a.status = 'active';
    pushToast('success', `授权 ${a.authNo} 已恢复生效`);
  }
  return true;
}

export async function terminateAuthorization(id: string, reason: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const a = authOf(id);
  if (!a || a.status === 'terminated') {
    pushToast('warning', '该授权已终止或不存在');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写终止原因，退出必须留痕');
    return false;
  }
  a.status = 'terminated';
  a.terminateReason = reason.trim();
  a.version += 1;
  a.updatedBy = '渠道总监·何静';
  a.updatedAt = today();
  pushToast('success', `授权 ${a.authNo} 已终止，历史订单保留留痕`);
  return true;
}

export async function placeChannelOrder(input: {
  partnerId: string;
  region: string;
  line: string;
  amount: number;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  if (!input.partnerId) {
    pushToast('warning', '请先选择下单伙伴');
    return false;
  }
  if (!input.region || !input.line) {
    pushToast('warning', '请选择下单区域与产品线');
    return false;
  }
  if (input.amount <= 0) {
    pushToast('warning', '订单金额必须大于 0');
    return false;
  }
  const result = checkOrder({ ...input, mode: 'new' });
  if (result.issues.length) {
    pushToast('warning', `下单被拦截：${result.issues.join('；')}`);
    return false;
  }
  adb.orders.unshift({
    id: nextId('co'),
    orderNo: `CO${today().replace(/-/g, '')}${String(seq).slice(-3)}`,
    partnerId: input.partnerId,
    authId: result.authId,
    region: input.region,
    line: input.line,
    amount: input.amount,
    orderDate: today(),
    settleStatus: 'open'
  });
  pushToast('success', '渠道订单已创建，额度已占用');
  return true;
}

export async function settleOrder(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = adb.orders.find(x => x.id === id);
  if (!o || o.settleStatus === 'settled') {
    pushToast('warning', '只有未结清的订单可以结清');
    return false;
  }
  o.settleStatus = 'settled';
  pushToast('success', `订单 ${o.orderNo} 已结清，对应额度已释放`);
  return true;
}
