// 20261115-chenweihua：伙伴培训与认证数据层（培训计划 + 考试记录 + 认证门禁）。
// 依赖：vue、demo/store（db / pushToast）、demo/portal（课程与报名，复用不重建）、demo/opportunity（生态认证）。
// 被依赖：training.vue、PvTrainingExam / PvTrainingGate 组件。
// 约束：门禁阈值只在本文件定义；课程/报名/证书一律复用门户域，培训域只新增「计划」与「考试」两类事实；
//       完成计划必须对应报名已结业（跨域门禁），考试通过线 80 分、最多 3 次、通过后不可重考；
//       金牌门禁 = ≥2 门必修「有效结业」（证书未过期）；合规门禁 = 合规课有效结业，适用于 certified 及以上认证。
import { reactive } from 'vue';
import { type CertLevel, certLevelLabel, odb } from './opportunity';
import {
  type PortalEnrollment,
  courseOf,
  enrollmentsOf,
  isCertExpiringSoon,
  isEnrollmentExpired,
  ptdb
} from './portal';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

export type TrainingPlanStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';

export const planStatusLabel: Record<TrainingPlanStatus, string> = {
  planned: '待启动',
  in_progress: '进行中',
  completed: '已完成',
  cancelled: '已取消'
};
export const planStatusTagType: Record<TrainingPlanStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  planned: 'warning',
  in_progress: 'info',
  completed: 'success',
  cancelled: 'default'
};

export interface TrainingPlan {
  id: string;
  planNo: string;
  partnerId: string;
  courseId: string;
  owner: string;
  /** 目标完成日期 */
  targetDate: string;
  status: TrainingPlanStatus;
  createdAt: string;
  completedAt?: string;
  note?: string;
}

export interface ExamRecord {
  id: string;
  partnerId: string;
  courseId: string;
  enrollmentId: string;
  /** 0–100 整数 */
  score: number;
  /** 第几次考试（同伙伴同课程累加） */
  attempt: number;
  examAt: string;
  examiner: string;
}

// ============================================================
// 口径（唯一来源）
// ============================================================

/** 考试通过线：≥ 该分视为通过 */
export const EXAM_PASS_SCORE = 80;
/** 补考上限制：同伙伴同课程最多考该次数（含首考） */
export const EXAM_MAX_ATTEMPTS = 3;
/** 金牌认证门禁：必修有效结业门数下限 */
export const GOLD_REQUIRED_COMPLETIONS = 2;
/** 合规必修课（门户课程 cs05 = CMP-401 合规与反商业贿赂） */
export const COMPLIANCE_COURSE_ID = 'cs05';
/** 合规门禁适用的认证等级：registered 仅备案不强制，certified 及以上必须合规结业 */
export const COMPLIANCE_CERT_LEVELS: CertLevel[] = ['certified', 'gold', 'strategic'];

// ============================================================
// 种子：计划 20 条（覆盖逾期/完成/进行/待启动/取消），考试 5 条（含首考失败补考通过）
// ============================================================

export const planSeed: TrainingPlan[] = [
  {
    id: 'tp01',
    planNo: 'TP-2026-0001',
    partnerId: 'p007',
    courseId: 'cs01',
    owner: '渠道部·孙涛',
    targetDate: '2026-08-15',
    status: 'completed',
    createdAt: '2026-07-20',
    completedAt: '2026-08-10'
  },
  {
    id: 'tp02',
    planNo: 'TP-2026-0002',
    partnerId: 'p007',
    courseId: 'cs05',
    owner: '渠道部·孙涛',
    targetDate: '2025-12-05',
    status: 'completed',
    createdAt: '2025-11-10',
    completedAt: '2025-12-01'
  },
  {
    id: 'tp03',
    planNo: 'TP-2026-0003',
    partnerId: 'p007',
    courseId: 'cs03',
    owner: '渠道部·孙涛',
    targetDate: '2026-11-30',
    status: 'in_progress',
    createdAt: '2026-11-01',
    note: '报名进度 40%，跟进学习'
  },
  {
    id: 'tp04',
    planNo: 'TP-2026-0004',
    partnerId: 'p007',
    courseId: 'cs04',
    owner: '渠道部·孙涛',
    targetDate: '2026-10-01',
    status: 'planned',
    createdAt: '2026-09-01',
    note: '报名已过期，需重新报名后启动'
  },
  {
    id: 'tp05',
    planNo: 'TP-2026-0005',
    partnerId: 'p024',
    courseId: 'cs01',
    owner: '渠道部·吴迪',
    targetDate: '2026-09-15',
    status: 'completed',
    createdAt: '2026-08-20',
    completedAt: '2026-09-12'
  },
  {
    id: 'tp06',
    planNo: 'TP-2026-0006',
    partnerId: 'p024',
    courseId: 'cs03',
    owner: '渠道部·吴迪',
    targetDate: '2026-11-20',
    status: 'in_progress',
    createdAt: '2026-10-25',
    note: '报名进度 75%'
  },
  {
    id: 'tp07',
    planNo: 'TP-2026-0007',
    partnerId: 'p024',
    courseId: 'cs05',
    owner: '渠道部·吴迪',
    targetDate: '2026-12-15',
    status: 'planned',
    createdAt: '2026-11-05',
    note: '合规补训，认证门禁缺口'
  },
  {
    id: 'tp08',
    planNo: 'TP-2026-0008',
    partnerId: 'p008',
    courseId: 'cs02',
    owner: '渠道部·孙涛',
    targetDate: '2026-06-25',
    status: 'completed',
    createdAt: '2026-05-25',
    completedAt: '2026-06-20'
  },
  {
    id: 'tp09',
    planNo: 'TP-2026-0009',
    partnerId: 'p008',
    courseId: 'cs05',
    owner: '渠道部·孙涛',
    targetDate: '2026-11-25',
    status: 'in_progress',
    createdAt: '2026-11-10',
    note: '合规必修，报名进度 0% 需催学'
  },
  {
    id: 'tp10',
    planNo: 'TP-2026-0010',
    partnerId: 'p008',
    courseId: 'cs01',
    owner: '渠道部·孙涛',
    targetDate: '2026-11-10',
    status: 'planned',
    createdAt: '2026-10-15',
    note: '金牌必修缺口，已逾期'
  },
  {
    id: 'tp11',
    planNo: 'TP-2026-0011',
    partnerId: 'p008',
    courseId: 'cs03',
    owner: '渠道部·孙涛',
    targetDate: '2026-12-20',
    status: 'planned',
    createdAt: '2026-11-08'
  },
  {
    id: 'tp12',
    planNo: 'TP-2026-0012',
    partnerId: 'p009',
    courseId: 'cs05',
    owner: '渠道部·吴迪',
    targetDate: '2026-10-20',
    status: 'planned',
    createdAt: '2026-09-20',
    note: '认证已过期，复训前置'
  },
  {
    id: 'tp13',
    planNo: 'TP-2026-0013',
    partnerId: 'p009',
    courseId: 'cs01',
    owner: '渠道部·吴迪',
    targetDate: '2026-12-31',
    status: 'planned',
    createdAt: '2026-11-01'
  },
  {
    id: 'tp14',
    planNo: 'TP-2026-0014',
    partnerId: 'p005',
    courseId: 'cs04',
    owner: '数字部·郑楠',
    targetDate: '2026-12-10',
    status: 'in_progress',
    createdAt: '2026-11-02',
    note: '战略伙伴联合交付赋能'
  },
  {
    id: 'tp15',
    planNo: 'TP-2026-0015',
    partnerId: 'p005',
    courseId: 'cs05',
    owner: '数字部·郑楠',
    targetDate: '2026-11-05',
    status: 'planned',
    createdAt: '2026-10-10',
    note: '战略伙伴合规培训逾期'
  },
  {
    id: 'tp16',
    planNo: 'TP-2026-0016',
    partnerId: 'p015',
    courseId: 'cs02',
    owner: '数字部·郑楠',
    targetDate: '2026-12-05',
    status: 'planned',
    createdAt: '2026-11-06'
  },
  {
    id: 'tp17',
    planNo: 'TP-2026-0017',
    partnerId: 'p015',
    courseId: 'cs05',
    owner: '数字部·郑楠',
    targetDate: '2026-11-28',
    status: 'in_progress',
    createdAt: '2026-11-03'
  },
  {
    id: 'tp18',
    planNo: 'TP-2026-0018',
    partnerId: 'p020',
    courseId: 'cs01',
    owner: '渠道部·吴迪',
    targetDate: '2026-11-08',
    status: 'planned',
    createdAt: '2026-10-20',
    note: '跨境产品培训逾期'
  },
  {
    id: 'tp19',
    planNo: 'TP-2026-0019',
    partnerId: 'p002',
    courseId: 'cs05',
    owner: '采购部·周敏',
    targetDate: '2026-12-25',
    status: 'planned',
    createdAt: '2026-11-12'
  },
  {
    id: 'tp20',
    planNo: 'TP-2026-0020',
    partnerId: 'p007',
    courseId: 'cs06',
    owner: '渠道部·孙涛',
    targetDate: '2026-10-30',
    status: 'cancelled',
    createdAt: '2026-10-01',
    note: '伙伴业务调整，取消选修'
  }
];

export const examSeed: ExamRecord[] = [
  {
    id: 'ex01',
    partnerId: 'p007',
    courseId: 'cs01',
    enrollmentId: 'en01',
    score: 92,
    attempt: 1,
    examAt: '2026-08-10',
    examiner: '培训部·王芳'
  },
  {
    id: 'ex02',
    partnerId: 'p007',
    courseId: 'cs05',
    enrollmentId: 'en02',
    score: 88,
    attempt: 1,
    examAt: '2025-12-01',
    examiner: '培训部·王芳'
  },
  // 20261115-chenweihua：首考失败样本——76 分低于通过线，需补考
  {
    id: 'ex03',
    partnerId: 'p024',
    courseId: 'cs01',
    enrollmentId: 'en05',
    score: 76,
    attempt: 1,
    examAt: '2026-09-12',
    examiner: '培训部·王芳'
  },
  // 20261115-chenweihua：补考通过样本——第 2 次 85 分通过
  {
    id: 'ex04',
    partnerId: 'p024',
    courseId: 'cs01',
    enrollmentId: 'en05',
    score: 85,
    attempt: 2,
    examAt: '2026-09-20',
    examiner: '培训部·王芳'
  },
  {
    id: 'ex05',
    partnerId: 'p008',
    courseId: 'cs02',
    enrollmentId: 'en08',
    score: 95,
    attempt: 1,
    examAt: '2026-06-20',
    examiner: '培训部·王芳'
  }
];

export const trdb = reactive({
  plans: planSeed.map(p => ({ ...p })),
  exams: examSeed.map(e => ({ ...e }))
});

// ============================================================
// 工具
// ============================================================

let seq = 9700;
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
export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}
export function courseTitle(id: string): string {
  return courseOf(id)?.title ?? id;
}

// ============================================================
// 派生：计划
// ============================================================

export function planOf(id: string): TrainingPlan | undefined {
  return trdb.plans.find(p => p.id === id);
}
export function plansOf(partnerId: string): TrainingPlan[] {
  return trdb.plans.filter(p => p.partnerId === partnerId);
}
/** 计划逾期：未完成且未取消，目标日期已过 */
export function isPlanOverdue(p: TrainingPlan): boolean {
  return (p.status === 'planned' || p.status === 'in_progress') && daysSince(p.targetDate) > 0;
}
export function planOverdueDays(p: TrainingPlan): number {
  return isPlanOverdue(p) ? daysSince(p.targetDate) : 0;
}
/** 计划对应的报名进度（跨域联动展示）：未报名 / 学习中 x% / 已结业 / 已过期 */
export function planStudyState(p: TrainingPlan): string {
  const e = enrollmentsOf(p.partnerId).find(x => x.courseId === p.courseId);
  if (!e) return '未报名';
  if (e.status === 'completed') return '已结业';
  if (e.status === 'expired' || isEnrollmentExpired(e)) return '报名过期';
  return `学习 ${e.progress}%`;
}

// ============================================================
// 派生：考试
// ============================================================

export function examRecordsOf(partnerId: string, courseId?: string): ExamRecord[] {
  return trdb.exams.filter(e => e.partnerId === partnerId && (!courseId || e.courseId === courseId));
}
export function examPassed(partnerId: string, courseId: string): boolean {
  return examRecordsOf(partnerId, courseId).some(e => e.score >= EXAM_PASS_SCORE);
}
export function latestExam(partnerId: string, courseId: string): ExamRecord | undefined {
  const list = examRecordsOf(partnerId, courseId);
  return list.length ? list.reduce((a, b) => (a.attempt >= b.attempt ? a : b)) : undefined;
}

// ============================================================
// 派生：认证门禁（复用门户结业 + 生态认证，阈值只在这里）
// ============================================================

export interface GateResult {
  passed: boolean;
  reasons: string[];
}

/** 必修有效结业：completed 且证书未过期（证书过期 = 结业失效，需复训） */
export function validRequiredCompleted(partnerId: string): PortalEnrollment[] {
  return enrollmentsOf(partnerId).filter(e => {
    const c = courseOf(e.courseId);
    return Boolean(c?.required) && e.status === 'completed' && Boolean(e.certValidTo) && daysSince(e.certValidTo!) <= 0;
  });
}
/** 金牌门禁：≥ GOLD_REQUIRED_COMPLETIONS 门必修有效结业 */
export function goldGate(partnerId: string): GateResult {
  const n = validRequiredCompleted(partnerId).length;
  if (n >= GOLD_REQUIRED_COMPLETIONS) return { passed: true, reasons: [] };
  return {
    passed: false,
    reasons: [`必修有效结业 ${n}/${GOLD_REQUIRED_COMPLETIONS} 门，缺口 ${GOLD_REQUIRED_COMPLETIONS - n} 门`]
  };
}
/** 合规门禁：合规课有效结业 */
export function complianceGate(partnerId: string): GateResult {
  const e = enrollmentsOf(partnerId).find(x => x.courseId === COMPLIANCE_COURSE_ID);
  if (e?.status === 'completed' && e.certValidTo && daysSince(e.certValidTo) <= 0) return { passed: true, reasons: [] };
  if (!e) return { passed: false, reasons: ['合规必修未报名'] };
  if (e.status !== 'completed') return { passed: false, reasons: [`合规必修未结业（当前 ${e.progress}%）`] };
  return { passed: false, reasons: ['合规证书已过期，需复训'] };
}
/** 该伙伴的生态认证是否触发合规门禁（certified 及以上且认证有效） */
export function complianceApplies(partnerId: string): boolean {
  return odb.certs.some(
    c => c.partnerId === partnerId && c.status === 'active' && COMPLIANCE_CERT_LEVELS.includes(c.level)
  );
}
/** 合规风险伙伴：持有有效 certified+ 认证但合规门禁未过 */
export function complianceRiskPartners(): string[] {
  const ids = new Set(
    odb.certs.filter(c => c.status === 'active' && COMPLIANCE_CERT_LEVELS.includes(c.level)).map(c => c.partnerId)
  );
  return [...ids].filter(id => !complianceGate(id).passed);
}

export interface GateRow {
  partnerId: string;
  partner: string;
  certLevel: string;
  certStatus: string;
  certValidTo: string;
  requiredDone: number;
  requiredTotal: number;
  gold: GateResult;
  compliance: GateResult;
  complianceRequired: boolean;
  expiringCerts: number;
}
/** 认证门禁总表：所有持有生态认证的伙伴 */
export function gateRows(): GateRow[] {
  const requiredTotal = ptdb.courses.filter(c => c.required).length;
  return odb.certs.map(c => ({
    partnerId: c.partnerId,
    partner: partnerName(c.partnerId),
    certLevel: certLevelLabel[c.level],
    certStatus: c.status,
    certValidTo: c.validTo,
    requiredDone: validRequiredCompleted(c.partnerId).length,
    requiredTotal,
    gold: goldGate(c.partnerId),
    compliance: complianceGate(c.partnerId),
    complianceRequired: complianceApplies(c.partnerId),
    expiringCerts: enrollmentsOf(c.partnerId).filter(isCertExpiringSoon).length
  }));
}

// ============================================================
// 指标
// ============================================================

export function trainingMetrics(): {
  totalPlans: number;
  overduePlans: number;
  activePlans: number;
  completedPlans: number;
  planCompletionRate: number | null;
  examCount: number;
  examPassRate: number | null;
  firstAttemptPassRate: number | null;
  goldEligible: number;
  complianceRisk: number;
  expiringCerts: number;
} {
  const plans = trdb.plans;
  const effective = plans.filter(p => p.status !== 'cancelled');
  const completed = plans.filter(p => p.status === 'completed').length;
  const exams = trdb.exams;
  const passed = exams.filter(e => e.score >= EXAM_PASS_SCORE).length;
  const firsts = exams.filter(e => e.attempt === 1);
  const firstPassed = firsts.filter(e => e.score >= EXAM_PASS_SCORE).length;
  const certPartners = new Set(odb.certs.map(c => c.partnerId));
  return {
    totalPlans: plans.length,
    overduePlans: plans.filter(isPlanOverdue).length,
    activePlans: plans.filter(p => p.status === 'planned' || p.status === 'in_progress').length,
    completedPlans: completed,
    planCompletionRate: effective.length ? completed / effective.length : null,
    examCount: exams.length,
    examPassRate: exams.length ? passed / exams.length : null,
    firstAttemptPassRate: firsts.length ? firstPassed / firsts.length : null,
    goldEligible: [...certPartners].filter(id => goldGate(id).passed).length,
    complianceRisk: complianceRiskPartners().length,
    expiringCerts: ptdb.enrollments.filter(isCertExpiringSoon).length
  };
}

// ============================================================
// 动作：计划（校验失败 pushToast 点名原因，弹窗不关）
// ============================================================

export interface PlanInput {
  partnerId: string;
  courseId: string;
  owner: string;
  targetDate: string;
  note?: string;
}
export function checkPlan(input: PlanInput): string[] {
  const errors: string[] = [];
  if (!input.partnerId) errors.push('请选择伙伴');
  if (!input.courseId) errors.push('请选择课程');
  if (!input.owner.trim()) errors.push('请填写负责人');
  if (!input.targetDate) errors.push('请选择目标完成日期');
  else if (daysSince(input.targetDate) > 0) errors.push('目标日期不能早于今天');
  if (input.partnerId && input.courseId) {
    const dup = trdb.plans.find(
      p =>
        p.partnerId === input.partnerId &&
        p.courseId === input.courseId &&
        (p.status === 'planned' || p.status === 'in_progress')
    );
    if (dup) errors.push(`该伙伴此课程已有活跃计划 ${dup.planNo}，请勿重复创建`);
  }
  return errors;
}
export function createPlan(input: PlanInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors = checkPlan(input);
  if (errors.length) {
    pushToast('warning', `培训计划创建被拦截：${errors.join('；')}`);
    return false;
  }
  const id = nextId('tp');
  trdb.plans.unshift({
    id,
    planNo: `TP-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: input.partnerId,
    courseId: input.courseId,
    owner: input.owner.trim(),
    targetDate: input.targetDate,
    status: 'planned',
    createdAt: today(),
    note: input.note?.trim() || undefined
  });
  pushToast('success', `培训计划已创建：${partnerName(input.partnerId)} · ${courseTitle(input.courseId)}`);
  return true;
}
export function startPlan(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = planOf(id);
  if (!p || p.status !== 'planned') {
    pushToast('warning', '只有待启动的计划可以启动');
    return false;
  }
  p.status = 'in_progress';
  pushToast('success', `计划 ${p.planNo} 已启动，请跟进伙伴学习进度`);
  return true;
}
/** 完成计划门禁：对应报名必须已结业，否则不能关闭计划（跨域联动） */
export function completePlan(id: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = planOf(id);
  if (!p || (p.status !== 'in_progress' && p.status !== 'planned')) {
    pushToast('warning', '只有进行中的计划可以完成');
    return false;
  }
  const e = enrollmentsOf(p.partnerId).find(x => x.courseId === p.courseId && x.status === 'completed');
  if (!e) {
    pushToast(
      'warning',
      `「${courseTitle(p.courseId)}」尚未结业（当前：${planStudyState(p)}），请先完成学习再关闭计划`
    );
    return false;
  }
  p.status = 'completed';
  p.completedAt = today();
  pushToast('success', `计划 ${p.planNo} 已完成，结业证书 ${e.certNo ?? '—'}`);
  return true;
}
export function cancelPlan(id: string, reason: string): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = planOf(id);
  if (!p || (p.status !== 'planned' && p.status !== 'in_progress')) {
    pushToast('warning', '只有未完成的计划可以取消');
    return false;
  }
  if (!reason.trim()) {
    pushToast('warning', '请填写取消原因，便于追溯');
    return false;
  }
  p.status = 'cancelled';
  p.note = `取消原因：${reason.trim()}`;
  pushToast('success', `计划 ${p.planNo} 已取消`);
  return true;
}

// ============================================================
// 动作：考试（结业才可考；通过线 80；最多 3 次；通过后不可重考）
// ============================================================

export interface ExamInput {
  enrollmentId: string;
  score: number | null;
  examiner: string;
}
export function checkExam(input: ExamInput): string[] {
  const errors: string[] = [];
  const e = ptdb.enrollments.find(x => x.id === input.enrollmentId);
  if (!e) errors.push('请选择已结业的报名记录');
  else if (e.status !== 'completed') errors.push('只有已结业的课程才能参加考试');
  if (input.score === null || Number.isNaN(input.score)) errors.push('请填写考试分数');
  else if (!Number.isInteger(input.score) || input.score < 0 || input.score > 100)
    errors.push('分数必须是 0–100 的整数');
  if (!input.examiner.trim()) errors.push('请填写考官');
  if (e && e.status === 'completed') {
    if (examPassed(e.partnerId, e.courseId)) errors.push('该课程已通过考试，无需重复参加');
    const attempts = examRecordsOf(e.partnerId, e.courseId).length;
    if (attempts >= EXAM_MAX_ATTEMPTS) errors.push(`补考次数已用完（最多 ${EXAM_MAX_ATTEMPTS} 次），请联系培训管理员`);
  }
  return errors;
}
export function recordExam(input: ExamInput): boolean {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const errors = checkExam(input);
  if (errors.length) {
    pushToast('warning', `考试登记被拦截：${errors.join('；')}`);
    return false;
  }
  const e = ptdb.enrollments.find(x => x.id === input.enrollmentId)!;
  const attempt = examRecordsOf(e.partnerId, e.courseId).length + 1;
  const score = input.score as number;
  trdb.exams.unshift({
    id: nextId('ex'),
    partnerId: e.partnerId,
    courseId: e.courseId,
    enrollmentId: e.id,
    score,
    attempt,
    examAt: today(),
    examiner: input.examiner.trim()
  });
  const verdict =
    score >= EXAM_PASS_SCORE
      ? '通过'
      : `未通过（通过线 ${EXAM_PASS_SCORE} 分，剩余 ${EXAM_MAX_ATTEMPTS - attempt} 次机会）`;
  pushToast(
    score >= EXAM_PASS_SCORE ? 'success' : 'warning',
    `考试已登记：${partnerName(e.partnerId)} · ${courseTitle(e.courseId)} ${score} 分，${verdict}`
  );
  return true;
}
