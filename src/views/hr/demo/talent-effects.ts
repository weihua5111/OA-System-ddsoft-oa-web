// 20261116-chenweihua：Offer 跨域联动（P3 Task 6，FR-REC-05）。演示态在内存内保证原子性：
// 先校验全部前置（状态/候选人/职位需求/过期门），再一次性写入；后端阶段此函数对应应用层单事务服务
// （页面后台态经 backendWrite 路由后不本地双写，effectOnboarding 先例同口径）。
// 双投影口径（T1 审查交接）：种子 OFR4（accepted，salary=12000/entryDate=+23/D2）与 P0 OB1
// （salary=8000/+7/D1、candidateId 恒空）发散——联动以 Offer 侧为真源，幂等键只认 candidateId，
// 不依赖手机/姓名投影：OB1 无 candidateId 不命中幂等键，故接受 OFR4 新建联动产物（演示期与 OB1
// 种子投影并存），OB1 保留为历史投影不覆盖不回收（P0 种子只消费）；同 candidateId 已有待入职则
// 按 Offer 当前真源更新预填，已生效（effected）记录复用返回不回改。
// 依赖：demo/store、demo/logic（maskSalary）、types/api/hr/core|talent。被依赖：recruit/offer 页面。
// 约束：权限由页面写入口复核（R31，与 effectOnboarding 同口径），本函数只做状态与数据规则；
// 留痕薪资一律 maskSalary（R49 写入侧，台账对 deptManager 可见明文不得入留痕）。
// 20261116-chenweihua：P3 Task 9 追加 confirmPerf（FR-PER-05 绩效结果联动），Offer 联动口径不动。
import type { HrCandidate, HrOffer, HrPerfTask } from '@/types/api/hr/talent';
import type { HrEmployee, HrOnboarding, HrSalaryHistory, HrTalent } from '@/types/api/hr/core';
import { hdb, localTimestamp, logChange, nextId } from './store';
import { maskSalary } from './logic';

export interface OfferEffectResult {
  ok: boolean;
  msg: string;
  onboarding?: HrOnboarding;
}

// 入职预填投影：候选人信息（name/phone）+ Offer 真源（dept/post/level/salary/entryDate）。
// 部门取职位关联需求真源（offer 不持有 deptId，不另建第二份口径）。
function onboardingPrefill(offer: HrOffer, candidate: HrCandidate, deptId: string) {
  return {
    candidateId: candidate.id,
    name: candidate.name,
    phone: candidate.phone,
    deptId,
    postId: offer.postId,
    levelId: offer.levelId,
    plannedEntryDate: offer.entryDate,
    salary: offer.salary
  };
}
function onboardingSnapshot(ob: Pick<HrOnboarding, 'name' | 'plannedEntryDate' | 'salary'>): string {
  return `${ob.name}/入职${ob.plannedEntryDate}/薪资${maskSalary(ob.salary)}`;
}
// 接受→生成/更新待入职记录。幂等按 candidateId：既有待入职按 Offer 真源更新预填后返回，
// 已生效记录原样返回；新建走草稿态（入职单自身审批链 draft→pending→approved→effect 不被 Offer 接受 bypass）。
export function acceptOffer(offerId: string): OfferEffectResult {
  const offer = hdb.offers.find(o => o.id === offerId);
  if (!offer) return { ok: false, msg: 'Offer 不存在' };
  if (offer.status !== 'accepted') return { ok: false, msg: '仅已接受的 Offer 可生成待入职' };
  const candidate = hdb.candidates.find(c => c.id === offer.candidateId);
  if (!candidate) return { ok: false, msg: '候选人不存在，无法生成待入职' };
  const existing = hdb.onboardings.find(ob => ob.candidateId === offer.candidateId);
  // 已生效不回改：入职既成事实，Offer 后续变更不得倒灌档案锚点。
  if (existing && existing.status === 'effected') {
    return { ok: true, msg: '候选人已入职，复用既有入职记录', onboarding: existing };
  }
  const posting = hdb.jobPostings.find(p => p.id === offer.postingId);
  const demand = posting ? hdb.recruitDemands.find(d => d.id === posting.demandId) : undefined;
  if (!demand) return { ok: false, msg: 'Offer 关联职位或需求不存在，无法生成待入职' };
  if (existing) {
    const before = onboardingSnapshot(existing);
    Object.assign(existing, onboardingPrefill(offer, candidate, demand.deptId));
    logChange({
      entity: 'onboarding',
      entityId: existing.id,
      entityName: existing.name,
      field: 'Offer联动更新',
      before,
      after: onboardingSnapshot(existing),
      sourceDoc: offer.id
    });
    return { ok: true, msg: '待入职已存在，按 Offer 真源更新预填', onboarding: existing };
  }
  // 过期门（页面 accept 入口已先拦并转过期，此处兜底直调路径）：过期 Offer 不得再新建待入职。
  // 幂等复用分支不受此门约束——Offer 在有效期内被接受后 expireDate 自然经过，不影响真源同步。
  if (offer.expireDate < localTimestamp().slice(0, 10)) {
    return { ok: false, msg: 'Offer 已过有效期，不可生成待入职' };
  }
  const ob: HrOnboarding = {
    id: nextId('OB'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: localTimestamp(),
    ...onboardingPrefill(offer, candidate, demand.deptId),
    employeeNo: '',
    probationMonths: 3,
    // 清单与 P0 入职种子同口径，HR 可在入职页继续勾选推进。
    checklist: [
      { item: 'IT 账号开通', done: false, owner: 'IT' },
      { item: '工位安排', done: false, owner: '行政' },
      { item: '门禁办理', done: false, owner: '行政' },
      { item: '导师指定', done: false, owner: '部门负责人' }
    ],
    attachments: []
  };
  hdb.onboardings.push(ob);
  logChange({
    entity: 'onboarding',
    entityId: ob.id,
    entityName: ob.name,
    field: 'Offer接受建档',
    before: '',
    after: onboardingSnapshot(ob),
    sourceDoc: offer.id
  });
  logChange({
    entity: 'candidate',
    entityId: candidate.id,
    entityName: candidate.name,
    field: 'Offer接受',
    before: '',
    after: `生成待入职 ${ob.id}`,
    sourceDoc: offer.id
  });
  return { ok: true, msg: `已为 ${candidate.name} 生成待入职记录`, onboarding: ob };
}

// 拒绝/过期→人才库沉淀（消费 candidate.vue 沉淀口径）：source=candidate、姓名/标签对齐——
// 已沉淀者同步原记录并追加跟进（保留盘点/绩效潜力），未沉淀者新建并回填 candidate.talentId；
// talentId 悬空（指向不存在记录）时复用同 id 新建补齐。人才库是独立资产，不随 Offer 删除回收。
export function depositOfferTalent(offerId: string, reason: 'rejected' | 'expired'): { ok: boolean; msg: string } {
  const offer = hdb.offers.find(o => o.id === offerId);
  if (!offer) return { ok: false, msg: 'Offer 不存在' };
  if (offer.status !== reason) return { ok: false, msg: 'Offer 状态与沉淀口径不符' };
  const candidate = hdb.candidates.find(c => c.id === offer.candidateId);
  if (!candidate) return { ok: false, msg: '候选人不存在，无法沉淀人才库' };
  const text = reason === 'rejected' ? 'Offer 拒绝' : 'Offer 过期';
  const follow = { time: localTimestamp(), text: `${text}，沉淀人才库`, by: 'HR' };
  const existing = candidate.talentId ? hdb.talents.find(t => t.id === candidate.talentId) : undefined;
  let talentId: string;
  if (existing) {
    existing.name = candidate.name;
    existing.tags = [...candidate.tags];
    existing.follows.push(follow);
    talentId = existing.id;
  } else {
    const talent: HrTalent = {
      id: candidate.talentId || nextId('TL'),
      name: candidate.name,
      source: 'candidate',
      userId: '',
      tags: [...candidate.tags],
      performance: '',
      potential: '',
      follows: [follow]
    };
    hdb.talents.push(talent);
    candidate.talentId = talent.id;
    talentId = talent.id;
  }
  logChange({
    entity: 'talent',
    entityId: talentId,
    entityName: candidate.name,
    field: reason === 'rejected' ? 'Offer拒绝沉淀' : 'Offer过期沉淀',
    before: '',
    after: `${candidate.name}/来源=候选人`,
    sourceDoc: offer.id
  });
  return { ok: true, msg: `${candidate.name} 已沉淀人才库` };
}

// 20261116-chenweihua：绩效结果确认联动（P3 Task 9，FR-PER-05）。演示态内存原子（acceptOffer 先例）：
// 先校验全部前置（状态/等级/方案/员工）再一次性写入；后台阶段此函数对应应用层单事务服务
// （calibration 页后台态经 backendWrite 路由后不本地双写，联动属后台应用层事务）。
// 权限由页面写入口复核（R31，PERF_CALIBRATE），本函数只做状态与数据规则；
// 调薪建议为 salaryHistory 建议投影（sourceDoc='绩效建议'），不直接改定薪真源（salaryProfiles）；
// 建议金额留痕一律 maskSalary（R49 写入侧）。
// grade→绩效系数映射口径（冻结）：S1.2/A1.1/B1.0/C0.9/D0.8；方案等级集可扩展，
// 未知等级兜底 1.0（不奖不罚，暴露配置缺口而非臆造系数）。
const PERF_COEFFICIENTS: Record<string, number> = { S: 1.2, A: 1.1, B: 1, C: 0.9, D: 0.8 };
// 系数映射单一出口（P3-T9 审查 I2）：calibration 系数列按行自身 grade 经此求值——员工投影只存
// 最新确认周期（下方单调守卫），历史周期行读投影会串读新周期系数。
export function perfCoefficientOf(grade: string): number {
  return PERF_COEFFICIENTS[grade] ?? 1;
}
// 连续优秀口径：当前周期与同方案同人最近确认周期序（period 字符串倒序，不校验日历相邻——
// 未确认周期不作断档）连续 ≥2 期等级 S/A；调薪建议=最新定薪沿革×1.1（上浮 10%，四舍五入到元）。
const EXCELLENT_GRADES = new Set(['S', 'A']);
const RAISE_RATE = 1.1;

// 员工绩效投影扩展字段（演示态）：HrEmployee DTO 冻结（Task 1）不加字段，联动以交叉类型写员工投影对象。
// P2 核算消费口径（衔接点，不改 P2 代码）：payroll-effects 核算绩效工资项时读员工投影
// perfGrade/perfCoefficient——绩效工资=绩效基数×系数；演示态 P2 种子绩效工资金额保持静态，
// 真实核算由后端薪酬服务消费 confirmed 绩效结果后接入。调薪建议清单由 profile.vue 薪酬沿革消费（SALARY_VIEW）。
export interface EmployeePerfProjection {
  perfGrade?: string;
  perfCoefficient?: number;
  perfPeriod?: string;
}

export interface PerfConfirmResult {
  ok: boolean;
  msg: string;
  coefficient?: number;
  suggestion?: { historyId: string; before: number; after: number };
  punishmentTip?: string;
}

// 连续优秀判定：在当前任务置 confirmed 后调用，回溯同方案同人确认周期序（含当前周期）。
function consecutiveExcellent(userId: string, planId: string, period: string): boolean {
  const confirmed = hdb.perfTasks
    .filter(t => t.userId === userId && t.planId === planId && t.status === 'confirmed' && t.period <= period)
    .sort((a, b) => b.period.localeCompare(a.period));
  if (!confirmed.length || confirmed[0].period !== period) return false;
  const firstBroken = confirmed.findIndex(t => !EXCELLENT_GRADES.has(t.grade));
  const streak = firstBroken === -1 ? confirmed.length : firstBroken;
  return streak >= 2;
}

// 最新定薪沿革：effectDate 倒序，同日取数组后记录（年度调薪投影在入职定薪之后）。
// P3-T9 审查 C1/I1：排除 sourceDoc='绩效建议'——建议行只是建议投影非定薪真源，以其为基数会让
// 连续周期建议复利（11000→12100→13310）；两周期连续建议必须都锚定定薪真源。
// P0 消费点同口径过滤（P3-R2 批准跨 phase 修复）：transfer.vue before 预填 / hr-effects 调薪判定与留痕前值。
function latestSalary(userId: string): HrSalaryHistory | undefined {
  return hdb.salaryHistory
    .filter(s => s.userId === userId && s.sourceDoc !== '绩效建议')
    .reduce<HrSalaryHistory | undefined>((best, s) => (!best || s.effectDate >= best.effectDate ? s : best), undefined);
}

// 调薪建议投影：幂等键=留痕 sourceDoc 任务 id（状态被外部重置后重复确认不重复生成建议）；
// 无定薪沿革不臆造基数不生成建议。effectDate 为建议登记日（非生效日，生效日由调薪单据决定）。
function suggestRaise(task: HrPerfTask, emp: HrEmployee): PerfConfirmResult['suggestion'] {
  if (!consecutiveExcellent(task.userId, task.planId, task.period)) return undefined;
  if (hdb.changeLogs.some(l => l.field === '调薪建议' && l.sourceDoc === task.id)) return undefined;
  const base = latestSalary(task.userId);
  if (!base) return undefined;
  const after = Math.round(base.salary * RAISE_RATE);
  const sh: HrSalaryHistory = {
    id: nextId('SH'),
    userId: task.userId,
    effectDate: localTimestamp().slice(0, 10),
    salary: after,
    sourceDoc: '绩效建议'
  };
  hdb.salaryHistory.push(sh);
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: '调薪建议',
    before: maskSalary(base.salary),
    after: `${maskSalary(base.salary)}→${maskSalary(after)}（连续优秀，建议上浮10%）`,
    sourceDoc: task.id
  });
  return { historyId: sh.id, before: base.salary, after };
}

// 处分记录提示：消费 P0 rewardPunishments，仅计生效（effected）处分；奖励不入提示口径。
function punishmentTipOf(userId: string): string | undefined {
  const rows = hdb.rewardPunishments.filter(
    rp => rp.userId === userId && rp.kind === 'punishment' && rp.status === 'effected'
  );
  if (!rows.length) return undefined;
  const categories = [...new Set(rows.map(rp => rp.category))].join('、');
  return `该员工存在生效处分记录 ${rows.length} 条（${categories}），绩效结果与调薪建议请结合处分复核`;
}

// 结果确认：calibrated→confirmed（审批预留——确认即终态，Flowable 接通后由回调驱动）。
// 幂等：confirmed 复用返回零写入；联动=系数投影+调薪建议+档案时间线（entity=employee）+处分提示。
export function confirmPerf(taskId: string): PerfConfirmResult {
  const task = hdb.perfTasks.find(t => t.id === taskId);
  if (!task) return { ok: false, msg: '考核任务不存在' };
  if (task.status === 'confirmed') return { ok: true, msg: '结果已确认，复用既有联动' };
  if (task.status !== 'calibrated') return { ok: false, msg: '仅待确认任务可确认' };
  const plan = hdb.perfPlans.find(p => p.id === task.planId);
  if (!plan) return { ok: false, msg: '考核方案不存在，无法确认' };
  if (!task.grade || !plan.gradeRatios.some(r => r.grade === task.grade)) {
    return { ok: false, msg: '绩效等级无效，不可确认' };
  }
  const emp = hdb.employees.find(e => e.id === task.userId);
  if (!emp) return { ok: false, msg: '员工不存在，无法联动档案' };
  const coefficient = perfCoefficientOf(task.grade);
  task.status = 'confirmed';
  const projection: EmployeePerfProjection = {
    perfGrade: task.grade,
    perfCoefficient: coefficient,
    perfPeriod: task.period
  };
  // 投影周期单调守卫（P3-T9 审查 I2）：旧周期补确认不得回退员工当前投影（P2 核算消费最新周期口径）；
  // 时间线沉淀与留痕不受门控——历史周期确认仍完整可溯。
  if (task.period >= ((emp as HrEmployee & EmployeePerfProjection).perfPeriod ?? '')) {
    Object.assign(emp, projection);
  }
  logChange({
    entity: 'perfTask',
    entityId: task.id,
    entityName: `${emp.name} ${task.period} 考核任务`,
    field: '结果确认',
    before: '待确认',
    after: `${task.grade}/已确认（审批预留）/系数${coefficient}`,
    sourceDoc: task.id
  });
  logChange({
    entity: 'employee',
    entityId: emp.id,
    entityName: emp.name,
    field: '绩效确认',
    before: '',
    after: `${task.period}/${task.grade}/系数${coefficient}`,
    sourceDoc: task.id
  });
  const suggestion = suggestRaise(task, emp);
  return {
    ok: true,
    msg: `已确认 ${emp.name} ${task.period} 绩效结果（系数 ${coefficient}）`,
    coefficient,
    suggestion,
    punishmentTip: punishmentTipOf(task.userId)
  };
}
