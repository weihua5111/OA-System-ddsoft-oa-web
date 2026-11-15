// 20261115-chenweihua：经销商提货配额数据层（规格书 X2：按区域/经销商设提货配额，配额占用与释放，防压货与窜货源头治理）。
// 依赖：demo/store（db 伙伴主档 / pushToast）、demo/authorization（adb 授权与授信额度，用于信用联动校验）。
// 被依赖：quota.vue、components/PvQuota* 组件。
// 约束：阈值与判定只在本文件（口径单一来源），页面不得自算；
//       配额维度 = 伙伴 + 区域 + 产品线 + 提货期间（YYYY-MM）；
//       金额单位万元，比率 0–1，日期 YYYY-MM-DD；配额占用只认「占用流水」，释放必须写原因；
//       占用必须过两道闸：① 不得超过本条配额上限 ② 不得超过该伙伴在授权台账里的授信额度（信用联动）。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { adb } from './authorization';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与状态字典
// ============================================================

export type QuotaStatus = 'active' | 'frozen' | 'expired' | 'closed';

export interface Quota {
  id: string;
  quotaNo: string;
  partnerId: string;
  /** 提货区域（与授权区域同词汇，跨域一致） */
  region: string;
  /** 提货产品线（与价盘品类同词汇） */
  line: string;
  /** 提货期间 YYYY-MM */
  period: string;
  /** 配额上限（万元） */
  limitAmount: number;
  /** 已占用（万元），只由占用/释放流水回写 */
  usedAmount: number;
  status: QuotaStatus;
  remark?: string;
  version: number;
  updatedBy: string;
  updatedAt: string;
}

export interface QuotaUsage {
  id: string;
  quotaId: string;
  /** occupy 占用 / release 释放 */
  type: 'occupy' | 'release';
  /** 变动金额（万元，正数） */
  amount: number;
  /** 关联提货单号（占用必填；释放填退货/取消单） */
  orderNo: string;
  operator: string;
  occurAt: string;
  /** 释放必须写原因 */
  reason?: string;
}

export const quotaStatusLabel: Record<QuotaStatus, string> = {
  active: '生效中',
  frozen: '已冻结',
  expired: '已过期',
  closed: '已结束'
};
export const quotaStatusTagType: Record<QuotaStatus, 'success' | 'warning' | 'error' | 'default'> = {
  active: 'success',
  frozen: 'warning',
  expired: 'error',
  closed: 'default'
};
export const usageTypeLabel: Record<QuotaUsage['type'], string> = {
  occupy: '占用',
  release: '释放'
};

/** 占用率预警线：达到该比例即提示「接近上限」 */
export const QUOTA_WARN_RATIO = 0.8;
/** 提货期间（YYYY-MM）：种子覆盖当期、上期与下期，便于验证「过期期间不可占用」 */
export const QUOTA_PERIODS = ['2026-10', '2026-11', '2026-12'];

// ============================================================
// 种子（20 条配额：正常 / 接近上限 / 超额 / 零配额 / 冻结 / 过期 / 已结束；20 条占用释放流水）
// ============================================================

export const quotaSeed: Quota[] = [
  {
    id: 'q01',
    quotaNo: 'QUA-2026-0001',
    partnerId: 'p007',
    region: '华东',
    line: '机械件',
    period: '2026-11',
    limitAmount: 200,
    usedAmount: 86,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q02',
    quotaNo: 'QUA-2026-0002',
    partnerId: 'p007',
    region: '华南',
    line: '电气件',
    period: '2026-11',
    limitAmount: 120,
    usedAmount: 118.5,
    status: 'active',
    remark: '接近上限，提货需渠道经理审批',
    version: 3,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-12'
  },
  {
    id: 'q03',
    quotaNo: 'QUA-2026-0003',
    partnerId: 'p007',
    region: '华东',
    line: '设备',
    period: '2026-11',
    limitAmount: 80,
    usedAmount: 92,
    status: 'active',
    remark: '已超额：压货嫌疑，需核查',
    version: 4,
    updatedBy: '渠道部·钱敏',
    updatedAt: '2026-11-14'
  },
  {
    id: 'q04',
    quotaNo: 'QUA-2026-0004',
    partnerId: 'p008',
    region: '华南',
    line: '化工',
    period: '2026-11',
    limitAmount: 300,
    usedAmount: 140,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q05',
    quotaNo: 'QUA-2026-0005',
    partnerId: 'p008',
    region: '华中',
    line: '机械件',
    period: '2026-11',
    limitAmount: 150,
    usedAmount: 0,
    status: 'active',
    remark: '本月尚未提货',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q06',
    quotaNo: 'QUA-2026-0006',
    partnerId: 'p009',
    region: '华北',
    line: '电子',
    period: '2026-11',
    limitAmount: 60,
    usedAmount: 60,
    status: 'active',
    remark: '刚好用满',
    version: 2,
    updatedBy: '渠道部·孙浩',
    updatedAt: '2026-11-08'
  },
  {
    id: 'q07',
    quotaNo: 'QUA-2026-0007',
    partnerId: 'p009',
    region: '华北',
    line: '电子',
    period: '2026-10',
    limitAmount: 60,
    usedAmount: 42,
    status: 'expired',
    version: 2,
    updatedBy: '渠道部·孙浩',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q08',
    quotaNo: 'QUA-2026-0008',
    partnerId: 'p010',
    region: '西南',
    line: '包材',
    period: '2026-11',
    limitAmount: 45,
    usedAmount: 12,
    status: 'frozen',
    remark: '风控冻结：待核查窜货',
    version: 5,
    updatedBy: '渠道部·钱敏',
    updatedAt: '2026-11-13'
  },
  {
    id: 'q09',
    quotaNo: 'QUA-2026-0009',
    partnerId: 'p010',
    region: '西南',
    line: '包材',
    period: '2026-12',
    limitAmount: 45,
    usedAmount: 0,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·钱敏',
    updatedAt: '2026-11-10'
  },
  {
    id: 'q10',
    quotaNo: 'QUA-2026-0010',
    partnerId: 'p014',
    region: '华东',
    line: '包材',
    period: '2026-11',
    limitAmount: 100,
    usedAmount: 55,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-02'
  },
  {
    id: 'q11',
    quotaNo: 'QUA-2026-0011',
    partnerId: 'p014',
    region: '华东',
    line: '食品级包材',
    period: '2026-11',
    limitAmount: 0,
    usedAmount: 0,
    status: 'active',
    remark: '零配额：该产品线当期不授权提货',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-02'
  },
  {
    id: 'q12',
    quotaNo: 'QUA-2026-0012',
    partnerId: 'p007',
    region: '华东',
    line: '机械件',
    period: '2026-10',
    limitAmount: 200,
    usedAmount: 200,
    status: 'closed',
    remark: '上期已结清关闭',
    version: 6,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q13',
    quotaNo: 'QUA-2026-0013',
    partnerId: 'p008',
    region: '华中',
    line: '机械件',
    period: '2026-12',
    limitAmount: 150,
    usedAmount: 0,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-10'
  },
  {
    id: 'q14',
    quotaNo: 'QUA-2026-0014',
    partnerId: 'p009',
    region: '华北',
    line: '设备',
    period: '2026-11',
    limitAmount: 90,
    usedAmount: 36,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·孙浩',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q15',
    quotaNo: 'QUA-2026-0015',
    partnerId: 'p009',
    region: '华北',
    line: '电气件',
    period: '2026-11',
    limitAmount: 70,
    usedAmount: 73.5,
    status: 'active',
    remark: '已超额：压货嫌疑，需核查',
    version: 3,
    updatedBy: '渠道部·钱敏',
    updatedAt: '2026-11-15'
  },
  {
    id: 'q16',
    quotaNo: 'QUA-2026-0016',
    partnerId: 'p010',
    region: '西南',
    line: '设备',
    period: '2026-11',
    limitAmount: 55,
    usedAmount: 20,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·钱敏',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q17',
    quotaNo: 'QUA-2026-0017',
    partnerId: 'p014',
    region: '华东',
    line: '机械件',
    period: '2026-11',
    limitAmount: 80,
    usedAmount: 64,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-02'
  },
  {
    id: 'q18',
    quotaNo: 'QUA-2026-0018',
    partnerId: 'p014',
    region: '华东',
    line: '包材',
    period: '2026-10',
    limitAmount: 100,
    usedAmount: 100,
    status: 'closed',
    version: 4,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  },
  {
    id: 'q19',
    quotaNo: 'QUA-2026-0019',
    partnerId: 'p007',
    region: '华南',
    line: '电气件',
    period: '2026-12',
    limitAmount: 120,
    usedAmount: 0,
    status: 'active',
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-10'
  },
  {
    id: 'q20',
    quotaNo: 'QUA-2026-0020',
    partnerId: 'p008',
    region: '华南',
    line: '化工',
    period: '2026-10',
    limitAmount: 300,
    usedAmount: 268,
    status: 'expired',
    version: 2,
    updatedBy: '渠道部·赵磊',
    updatedAt: '2026-11-01'
  }
];

export const usageSeed: QuotaUsage[] = [
  {
    id: 'qu001',
    quotaId: 'q01',
    type: 'occupy',
    amount: 60,
    orderNo: 'DO-2026-1101',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-02'
  },
  {
    id: 'qu002',
    quotaId: 'q01',
    type: 'occupy',
    amount: 26,
    orderNo: 'DO-2026-1115',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-09'
  },
  {
    id: 'qu003',
    quotaId: 'q02',
    type: 'occupy',
    amount: 90,
    orderNo: 'DO-2026-1103',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-03'
  },
  {
    id: 'qu004',
    quotaId: 'q02',
    type: 'occupy',
    amount: 28.5,
    orderNo: 'DO-2026-1118',
    operator: '渠道部·钱敏',
    occurAt: '2026-11-12'
  },
  {
    id: 'qu005',
    quotaId: 'q03',
    type: 'occupy',
    amount: 80,
    orderNo: 'DO-2026-1107',
    operator: '渠道部·钱敏',
    occurAt: '2026-11-05'
  },
  {
    id: 'qu006',
    quotaId: 'q03',
    type: 'occupy',
    amount: 12,
    orderNo: 'DO-2026-1121',
    operator: '渠道部·钱敏',
    occurAt: '2026-11-11'
  },
  {
    id: 'qu007',
    quotaId: 'q04',
    type: 'occupy',
    amount: 140,
    orderNo: 'DO-2026-1102',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-02'
  },
  {
    id: 'qu008',
    quotaId: 'q05',
    type: 'occupy',
    amount: 0,
    orderNo: '—',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-01'
  },
  {
    id: 'qu009',
    quotaId: 'q06',
    type: 'occupy',
    amount: 60,
    orderNo: 'DO-2026-1109',
    operator: '渠道部·孙浩',
    occurAt: '2026-11-06'
  },
  {
    id: 'qu010',
    quotaId: 'q07',
    type: 'occupy',
    amount: 42,
    orderNo: 'DO-2026-1008',
    operator: '渠道部·孙浩',
    occurAt: '2026-10-14'
  },
  {
    id: 'qu011',
    quotaId: 'q08',
    type: 'occupy',
    amount: 12,
    orderNo: 'DO-2026-1112',
    operator: '渠道部·钱敏',
    occurAt: '2026-11-07'
  },
  {
    id: 'qu012',
    quotaId: 'q10',
    type: 'occupy',
    amount: 55,
    orderNo: 'DO-2026-1105',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-04'
  },
  {
    id: 'qu013',
    quotaId: 'q12',
    type: 'occupy',
    amount: 200,
    orderNo: 'DO-2026-0922',
    operator: '渠道部·赵磊',
    occurAt: '2026-09-22'
  },
  {
    id: 'qu014',
    quotaId: 'q14',
    type: 'occupy',
    amount: 36,
    orderNo: 'DO-2026-1110',
    operator: '渠道部·孙浩',
    occurAt: '2026-11-05'
  },
  {
    id: 'qu015',
    quotaId: 'q15',
    type: 'occupy',
    amount: 73.5,
    orderNo: 'DO-2026-1113',
    operator: '渠道部·钱敏',
    occurAt: '2026-11-09'
  },
  {
    id: 'qu016',
    quotaId: 'q16',
    type: 'occupy',
    amount: 20,
    orderNo: 'DO-2026-1114',
    operator: '渠道部·钱敏',
    occurAt: '2026-11-08'
  },
  {
    id: 'qu017',
    quotaId: 'q17',
    type: 'occupy',
    amount: 64,
    orderNo: 'DO-2026-1116',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-10'
  },
  {
    id: 'qu018',
    quotaId: 'q18',
    type: 'occupy',
    amount: 100,
    orderNo: 'DO-2026-1006',
    operator: '渠道部·赵磊',
    occurAt: '2026-10-11'
  },
  {
    id: 'qu019',
    quotaId: 'q20',
    type: 'occupy',
    amount: 268,
    orderNo: 'DO-2026-1015',
    operator: '渠道部·赵磊',
    occurAt: '2026-10-18'
  },
  {
    id: 'qu020',
    quotaId: 'q04',
    type: 'release',
    amount: 20,
    orderNo: 'RT-2026-1104',
    operator: '渠道部·赵磊',
    occurAt: '2026-11-10',
    reason: '客户拒收部分批次，退回 20 万'
  }
];

export const qdb = reactive({
  quotas: quotaSeed.map(q => ({ ...q })),
  usages: usageSeed.map(u => ({ ...u }))
});

export function resetQuota(): void {
  qdb.quotas = quotaSeed.map(q => ({ ...q }));
  qdb.usages = usageSeed.map(u => ({ ...u }));
}

// ============================================================
// 取数与口径
// ============================================================

export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? '—';
}

export function quotaOf(id: string | null): Quota | undefined {
  return qdb.quotas.find(q => q.id === id);
}

export function quotasOf(partnerId: string): Quota[] {
  return qdb.quotas.filter(q => q.partnerId === partnerId);
}

export function usageOf(quotaId: string): QuotaUsage[] {
  return qdb.usages.filter(u => u.quotaId === quotaId);
}

/** 占用率：已占用 / 配额上限；上限为 0 时按「有占用即超」处理 */
export function usedRatioOf(q: Quota): number {
  if (q.limitAmount <= 0) return q.usedAmount > 0 ? 1 : 0;
  return q.usedAmount / q.limitAmount;
}

/** 伙伴授信额度合计（信用联动口径）：取该伙伴所有生效授权的 creditLimit 之和 */
export function creditLimitOf(partnerId: string): number {
  return adb.auths
    .filter(a => a.partnerId === partnerId && a.status === 'active')
    .reduce((s, a) => s + a.creditLimit, 0);
}

/** 伙伴在所有生效配额上的已占用合计（万元） */
export function usedAmountOf(partnerId: string): number {
  return qdb.quotas
    .filter(q => q.partnerId === partnerId && q.status === 'active')
    .reduce((s, q) => s + q.usedAmount, 0);
}

/** 配额异常项：超额 / 接近上限 / 零配额 / 已冻结 —— 页面只读结论，不自算 */
export function quotaIssuesOf(q: Quota): string[] {
  const issues: string[] = [];
  const ratio = usedRatioOf(q);
  if (q.status === 'active') {
    if (ratio > 1) issues.push(`已超额 ${Math.round((ratio - 1) * 100)}%`);
    else if (ratio >= QUOTA_WARN_RATIO) issues.push(`占用率已达 ${Math.round(ratio * 100)}%，接近上限`);
    if (q.limitAmount <= 0) issues.push('零配额，不可提货');
  }
  if (q.status === 'frozen') issues.push('配额已冻结');
  if (q.status === 'expired') issues.push('期间已过期');
  if (q.status === 'closed') issues.push('期间已结束');
  return issues;
}

// ============================================================
// 校验与写操作
// ============================================================

export interface OccupyInput {
  quotaId: string;
  amount: number;
  orderNo: string;
}

export interface ReleaseInput {
  quotaId: string;
  amount: number;
  orderNo: string;
  reason: string;
}

/** 占用校验：返回问题数组，空数组表示可占用 */
export function checkOccupy(input: OccupyInput): string[] {
  const issues: string[] = [];
  const q = quotaOf(input.quotaId);
  if (!q) return ['配额不存在'];
  if (!input.orderNo.trim()) issues.push('请填写提货单号');
  if (!(input.amount > 0)) issues.push('占用金额必须大于 0');
  if (q.status === 'frozen') issues.push('配额已冻结，不可占用');
  if (q.status === 'expired') issues.push('配额期间已过期，不可占用');
  if (q.status === 'closed') issues.push('配额期间已结束，不可占用');
  if (q.limitAmount <= 0) issues.push('零配额，不可提货');
  if (q.usedAmount + input.amount > q.limitAmount) {
    issues.push(`占用后将达 ${(q.usedAmount + input.amount).toFixed(1)} 万元，超过配额上限 ${q.limitAmount} 万元`);
  }
  // 信用联动：伙伴在生效配额上的占用合计不得超过其授信额度
  const credit = creditLimitOf(q.partnerId);
  const partnerUsed = usedAmountOf(q.partnerId);
  if (credit > 0 && partnerUsed + input.amount > credit) {
    issues.push(`占用后将达 ${(partnerUsed + input.amount).toFixed(1)} 万元，超过该伙伴授信额度 ${credit} 万元`);
  }
  return issues;
}

/** 释放校验：返回问题数组，空数组表示可释放 */
export function checkRelease(input: ReleaseInput): string[] {
  const issues: string[] = [];
  const q = quotaOf(input.quotaId);
  if (!q) return ['配额不存在'];
  if (!input.orderNo.trim()) issues.push('请填写关联单号');
  if (!input.reason.trim()) issues.push('请填写释放原因');
  if (!(input.amount > 0)) issues.push('释放金额必须大于 0');
  if (input.amount > q.usedAmount) {
    issues.push(`释放 ${input.amount} 万元超过已占用 ${q.usedAmount} 万元`);
  }
  return issues;
}

/** 占用配额：校验通过后回写已占用并记流水 */
export function occupyQuota(input: OccupyInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const issues = checkOccupy(input);
  if (issues.length) {
    pushToast('warning', `占用被拦截：${issues.join('；')}`);
    return false;
  }
  const q = quotaOf(input.quotaId);
  if (!q) return false;
  q.usedAmount = Number((q.usedAmount + input.amount).toFixed(2));
  q.updatedAt = new Date().toISOString().slice(0, 10);
  q.version += 1;
  qdb.usages.unshift({
    id: `qu${Date.now()}`,
    quotaId: q.id,
    type: 'occupy',
    amount: input.amount,
    orderNo: input.orderNo.trim(),
    operator: '渠道部·赵磊',
    occurAt: new Date().toISOString().slice(0, 10)
  });
  pushToast('success', `已占用「${partnerName(q.partnerId)}」配额 ${input.amount} 万元（${q.quotaNo}）`);
  return true;
}

/** 释放配额：校验通过后回写已占用并记流水 */
export function releaseQuota(input: ReleaseInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const issues = checkRelease(input);
  if (issues.length) {
    pushToast('warning', `释放被拦截：${issues.join('；')}`);
    return false;
  }
  const q = quotaOf(input.quotaId);
  if (!q) return false;
  q.usedAmount = Number((q.usedAmount - input.amount).toFixed(2));
  q.updatedAt = new Date().toISOString().slice(0, 10);
  q.version += 1;
  qdb.usages.unshift({
    id: `qu${Date.now()}`,
    quotaId: q.id,
    type: 'release',
    amount: input.amount,
    orderNo: input.orderNo.trim(),
    operator: '渠道部·赵磊',
    occurAt: new Date().toISOString().slice(0, 10),
    reason: input.reason.trim()
  });
  pushToast('success', `已释放「${partnerName(q.partnerId)}」配额 ${input.amount} 万元（${q.quotaNo}）`);
  return true;
}

export interface QuotaInput {
  partnerId: string;
  region: string;
  line: string;
  period: string;
  limitAmount: number;
  remark?: string;
}

/** 新建配额：同一伙伴 + 区域 + 产品线 + 期间只允许一条 */
export function createQuota(input: QuotaInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const issues: string[] = [];
  if (!input.partnerId) issues.push('请选择经销商');
  if (!input.region) issues.push('请选择提货区域');
  if (!input.line) issues.push('请选择产品线');
  if (!/^\d{4}-\d{2}$/.test(input.period)) issues.push('提货期间格式应为 YYYY-MM');
  if (!(input.limitAmount >= 0)) issues.push('配额上限不能为负数');
  const dup = qdb.quotas.some(
    q =>
      q.partnerId === input.partnerId && q.region === input.region && q.line === input.line && q.period === input.period
  );
  if (dup) issues.push('该经销商在此区域、产品线、期间已有配额');
  if (issues.length) {
    pushToast('warning', `新建配额被拦截：${issues.join('；')}`);
    return false;
  }
  qdb.quotas.unshift({
    id: `q${Date.now()}`,
    quotaNo: `QUA-2026-${String(qdb.quotas.length + 1).padStart(4, '0')}`,
    partnerId: input.partnerId,
    region: input.region,
    line: input.line,
    period: input.period,
    limitAmount: input.limitAmount,
    usedAmount: 0,
    status: 'active',
    remark: input.remark,
    version: 1,
    updatedBy: '渠道部·赵磊',
    updatedAt: new Date().toISOString().slice(0, 10)
  });
  pushToast('success', '配额已创建');
  return true;
}

/** 调整配额上限：不得低于已占用，否则会出现「负可用」 */
export function adjustQuota(quotaId: string, newLimit: number): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const q = quotaOf(quotaId);
  if (!q) return false;
  if (!(newLimit >= 0)) {
    pushToast('warning', '配额上限不能为负数');
    return false;
  }
  if (newLimit < q.usedAmount) {
    pushToast('warning', `配额上限不能低于已占用 ${q.usedAmount} 万元`);
    return false;
  }
  q.limitAmount = newLimit;
  q.version += 1;
  q.updatedAt = new Date().toISOString().slice(0, 10);
  pushToast('success', `配额上限已调整为 ${newLimit} 万元`);
  return true;
}

/** 冻结 / 解冻配额（风控动作） */
export function toggleQuotaFreeze(quotaId: string, frozen: boolean): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const q = quotaOf(quotaId);
  if (!q) return false;
  q.status = frozen ? 'frozen' : 'active';
  q.version += 1;
  q.updatedAt = new Date().toISOString().slice(0, 10);
  pushToast('success', frozen ? '配额已冻结' : '配额已解冻');
  return true;
}

/** 顶部指标卡口径：所有派生计数都在这里，页面只读 */
export function quotaMetrics(): {
  total: number;
  activeCount: number;
  frozenCount: number;
  overCount: number;
  warnCount: number;
  usedTotal: number;
  limitTotal: number;
  usedRatio: number;
  creditUsed: number;
  creditLimit: number;
} {
  const active = qdb.quotas.filter(q => q.status === 'active');
  const usedTotal = active.reduce((s, q) => s + q.usedAmount, 0);
  const limitTotal = active.reduce((s, q) => s + q.limitAmount, 0);
  const partnerIds = [...new Set(qdb.quotas.map(q => q.partnerId))];
  const creditUsed = partnerIds.reduce((s, id) => s + usedAmountOf(id), 0);
  const creditLimit = partnerIds.reduce((s, id) => s + creditLimitOf(id), 0);
  return {
    total: qdb.quotas.length,
    activeCount: active.length,
    frozenCount: qdb.quotas.filter(q => q.status === 'frozen').length,
    overCount: qdb.quotas.filter(q => usedRatioOf(q) > 1).length,
    warnCount: active.filter(q => {
      const r = usedRatioOf(q);
      return r >= QUOTA_WARN_RATIO && r <= 1;
    }).length,
    usedTotal: Number(usedTotal.toFixed(1)),
    limitTotal: Number(limitTotal.toFixed(1)),
    usedRatio: limitTotal > 0 ? Number((usedTotal / limitTotal).toFixed(4)) : 0,
    creditUsed: Number(creditUsed.toFixed(1)),
    creditLimit: Number(creditLimit.toFixed(1))
  };
}
