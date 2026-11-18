// 20261116-chenweihua：月度薪酬核算流水线（P2 Task 7，FR-PAY-05/06 / TC-PAY-04/05/06/08/09/13 / TC-ATT-10）。
// 职责：新建核算单（同月同 scope 唯一有效 run，范围集合等价判定）→一键核算（锁定月报门+异常分级+
// 逐人明细）→状态机 draft→calculated→approved（预留）→paid→archived（重算限 calculated 且留痕，
// paid/archived 终态阻断重算）。
// P2-R4 累计口径（控制器裁决）：cumulativeIncome=本年 1 月至当月各月 gross 合计——历史有效 run
// （calculated/approved/paid/archived）明细取数，无 run 月份按生效定薪版本推补 gross 投影（不含
// 加班/奖惩，无锁定月报输入不臆造）；prepaid 取最近 paid/archived 明细的 taxProcess.cumulativeTax（非明细
// tax 求和——钳 0 不退税月份两者会分叉；archived 是 paid 后的正常终态，跳过会丢 prepaid 多扣税）；
// cumulativeMonths=任职月数（入职月起，PAYROLL_ENTRY_OVERRIDES
// 投影同口径，Math.max(0,...) 钳位）。
// T2 加班费口径：月报 overtimeHours 已是 overtimeConvert 折算后的计薪工时（含 1.5/2/3 倍率），
// overtimePayFromMonthly 消费 payHours 不得再乘倍率；结构缺「基本工资」行按规则层注释返回 0 并警告。
// 掩码：核算/重算/发放留痕合计一律 maskSalary（台账对 deptManager 可见，明文薪资不得入留痕）。
// 依赖：demo/store、demo/source、demo/logic、demo/logic-payroll（冻结只消费）、demo/seed-payroll
// （入职投影）、demo/attendance-effects（normalizeDatetime 复用）、core/perms。被依赖：payroll-run 页。
// 并发/原子性：R44 模块级 in-flight 守卫覆盖全部写入口；演示态先校验全部前置再一次性写内存；
// 后台态明细由后端核算服务产出（前端不双写派生数据，refreshMonthly 先例），run 状态经 backendWrite
// 路由，成功以回填数组身份判定（leave-balance syncFailed 先例），run+明细复合事务留后端单事务服务。
// 性能：历史明细按月×人一次建索引，逐人逐月查 Map 不重复全表扫描；无 run 月份的投影路径
// （versionOf/earningItemsOf/socialOf）仍是线性扫描，200 人演示规模可接受，真源接通后由后端核算承担。
import { hrApproveRun, hrArchiveRun, hrCreateRun, hrPayRun, hrRunPayroll } from '@/service/api/hr-actions';
import type { HrEmployee } from '@/types/api/hr/core';
import type { HrAttendanceMonthly } from '@/types/api/hr/attendance';
import type {
  HrPayrollDetail,
  HrPayrollRun,
  HrPayrollRunStatus,
  HrSalaryItem,
  HrSalaryProfile,
  HrSalaryProfileVersion,
  HrSocialEnrollment
} from '@/types/api/hr/payroll';
import { HR_PERMS, hrCan } from '../core/perms';
import { hdb, localTimestamp, logChange, nextId } from './store';
import { reloadDataset } from './source';
import { demoMode } from './mode';
import { maskSalary } from './logic';
import { calcGross, monthTax, overtimePayFromMonthly, round2, socialBaseClamp, socialPersonal } from './logic-payroll';
import { PAYROLL_ENTRY_OVERRIDES } from './seed-payroll';
import { normalizeDatetime } from './attendance-effects';

export interface PayrollIssue {
  userId: string;
  userName: string;
  level: 'block' | 'warn';
  reason: string;
}
export interface PayrollOutcome {
  ok: boolean;
  msg: string;
  issues: PayrollIssue[];
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
function fail(msg: string): PayrollOutcome {
  return { ok: false, msg, issues: [] };
}
// 薪酬域入职投影：U10 当年 3 月入职边界以 overrides 为准（种子冻结口径），其余取员工主数据。
function entryOf(emp: HrEmployee): string {
  return PAYROLL_ENTRY_OVERRIDES[emp.id] ?? emp.entryDate;
}
// 任职月数（入职月起，跨年取当年已历月数）；入职月晚于核算月钳 0（未入职无薪酬义务）。
function monthsWorked(entry: string, month: string): number {
  const ey = Number(entry.slice(0, 4));
  const ry = Number(month.slice(0, 4));
  const rm = Number(month.slice(5, 7));
  if (ey > ry) return 0;
  if (ey < ry) return rm;
  return Math.max(0, rm - Number(entry.slice(5, 7)) + 1);
}
// 范围集合等价键：去重+排序后拼接，['D1','D4'] 与 ['D4','D1']、['D1','D4','D1'] 视为同一 scope
// （TC-PAY-09 幂等判定；重复部门 id 不得绕过幂等门）。
function scopeKey(ids: string[]): string {
  return [...new Set(ids)].sort().join(',');
}
function activeInScope(month: string, scopeDeptIds: string[]): HrEmployee[] {
  const scope = new Set(scopeDeptIds);
  return hdb.employees.filter(
    e =>
      (e.empStatus === 'regular' || e.empStatus === 'probation') &&
      scope.has(e.deptId) &&
      monthsWorked(entryOf(e), month) >= 1
  );
}
// 生效定薪版本：effectDate≤月末最新（'-31' 串比较覆盖全部日历日，seed-payroll 同口径）。
function versionOf(profileId: string, month: string): HrSalaryProfileVersion | undefined {
  const end = `${month}-31`;
  let best: HrSalaryProfileVersion | undefined;
  hdb.salaryProfileVersions.forEach(v => {
    if (v.profileId !== profileId || v.effectDate > end) return;
    if (!best || v.effectDate > best.effectDate) best = v;
  });
  return best;
}
// 按结构行序解析 earning 行金额（定薪版本 items 为准，结构默认 amount 不作实发依据）。
function earningItemsOf(structureId: string, version: HrSalaryProfileVersion): { name: string; amount: number }[] {
  const structure = hdb.salaryStructures.find(s => s.id === structureId);
  if (!structure) return [];
  const amountById = new Map(version.items.map(x => [x.itemId, x.amount]));
  return structure.itemIds
    .map(id => hdb.salaryItems.find(i => i.id === id))
    .filter((i): i is HrSalaryItem => i !== undefined && i.kind === 'earning')
    .map(i => ({ name: i.name, amount: amountById.get(i.id) ?? 0 }));
}
function enrollmentOf(userId: string, month: string): HrSocialEnrollment | undefined {
  return hdb.socialEnrollments.find(
    e => e.userId === userId && e.startMonth <= month && (e.endMonth === '' || e.endMonth >= month)
  );
}
// 参保个人缴：基数按方案年度上下限再钳位（登记后方案可能调整），比例只取 personal。
function socialOf(userId: string, month: string): { social: number; fund: number } {
  const en = enrollmentOf(userId, month);
  const scheme = en ? hdb.socialSchemes.find(s => s.id === en.schemeId) : undefined;
  if (!en || !scheme) return { social: 0, fund: 0 };
  const p = socialPersonal(socialBaseClamp(en.base, scheme), scheme);
  return { social: p.social, fund: p.housingFund };
}
// 专项附加只消费 reviewed 记录（T6 口径：编辑即重置待重审）；按年度定额×任职月数进累计减除。
function specialMonthlyOf(userId: string, year: number): number {
  return round2(
    hdb.taxDeductions
      .filter(d => d.userId === userId && d.reviewed && d.year === year)
      .reduce((s, d) => s + d.monthlyAmount, 0)
  );
}
interface CumulativeUser {
  id: string;
  entry: string;
  profile: HrSalaryProfile | undefined;
}
// 累计算术引擎：历史有效 run 明细一次建索引（月×人），无 run 月份按定薪版本投影补 gross；
// 同月多张 run（异 scope）时按数组序后者覆盖——同月同人重复核算由新建幂等门在上游拦截。
function cumulativeEngine(run: HrPayrollRun) {
  const year = run.month.slice(0, 4);
  const priorRuns = hdb.payrollRuns.filter(
    r => r.id !== run.id && r.status !== 'draft' && r.month.slice(0, 4) === year && r.month < run.month
  );
  const runById = new Map(priorRuns.map(r => [r.id, r]));
  const byMonthUser = new Map<string, HrPayrollDetail>();
  const paidByMonthUser = new Map<string, HrPayrollDetail>();
  hdb.payrollDetails.forEach(d => {
    const r = runById.get(d.runId);
    if (!r) return;
    byMonthUser.set(`${r.month}|${d.userId}`, d);
    if (r.status === 'paid' || r.status === 'archived') paidByMonthUser.set(`${r.month}|${d.userId}`, d);
  });
  const rm = Number(run.month.slice(5, 7));
  return {
    // 历史月取数：有明细取实算值；无 run 月份且已任职按生效定薪版本推补（加班/奖惩无输入不投影）。
    figures(u: CumulativeUser, m: string): { gross: number; social: number; fund: number } {
      const d = byMonthUser.get(`${m}|${u.id}`);
      if (d) return { gross: d.gross, social: d.socialPersonal, fund: d.housingFundPersonal };
      if (monthsWorked(u.entry, m) < 1) return { gross: 0, social: 0, fund: 0 };
      const version = u.profile ? versionOf(u.profile.id, m) : undefined;
      const gross =
        u.profile && version
          ? calcGross(earningItemsOf(u.profile.structureId, version).map(i => ({ ...i, kind: 'earning' as const })))
          : 0;
      const s = socialOf(u.id, m);
      return { gross, social: s.social, fund: s.fund };
    },
    // prepaid=最近 paid/archived 明细的累计应预扣税（非明细 tax 求和：钳 0 不退税月份 Σtax≠cumulativeTax）。
    prepaid(userId: string): number {
      for (let m = rm - 1; m >= 1; m -= 1) {
        const d = paidByMonthUser.get(`${year}-${String(m).padStart(2, '0')}|${userId}`);
        if (d) return d.taxProcess.cumulativeTax;
      }
      return 0;
    },
    months: rm
  };
}
interface DetailPlan {
  emp: HrEmployee;
  entry: string;
  profile: HrSalaryProfile;
  version: HrSalaryProfileVersion;
  monthly: HrAttendanceMonthly;
  resolved: { name: string; amount: number }[];
}
function lineSource(name: string, plan: DetailPlan): string {
  if (name === '加班费') return `考勤月报${plan.monthly.id}`;
  if (name === '提成') return '销售业绩'; // 演示无销售真源，金额随定薪版本（0），后端接通后取业绩
  return `定薪版本${plan.version.id}`;
}
// 逐人明细：gross/社保/公积金/个税（累计预扣）/其他扣款/net；items 逐行 source 溯源，
// 扣款以负数入行保证 Σitems=net（seed-payroll 同口径）；taxProcess 七字段完整留痕。
function calcDetail(plan: DetailPlan, run: HrPayrollRun, engine: ReturnType<typeof cumulativeEngine>): HrPayrollDetail {
  const { emp, entry, profile, resolved } = plan;
  const rps = hdb.rewardPunishments.filter(
    r => r.userId === emp.id && r.status === 'effected' && r.effectDate.slice(0, 7) === run.month && r.amount > 0
  );
  const earningLines = resolved.map(i => ({
    name: i.name,
    // T2：overtimeHours 已含倍率（P1 overtimeConvert 折算后 payHours），此处不得再乘 1.5/2/3
    amount: i.name === '加班费' ? overtimePayFromMonthly(plan.monthly, resolved) : i.amount,
    kind: 'earning' as const,
    source: lineSource(i.name, plan)
  }));
  rps
    .filter(r => r.kind === 'reward')
    .forEach(r =>
      earningLines.push({ name: `奖励（${r.category}）`, amount: r.amount, kind: 'earning', source: `奖惩单${r.id}` })
    );
  const gross = calcGross(earningLines);
  const fines = rps.filter(r => r.kind === 'punishment');
  const otherDeduction = round2(fines.reduce((s, r) => s + r.amount, 0));
  const current = socialOf(emp.id, run.month);
  const u: CumulativeUser = { id: emp.id, entry, profile };
  let cumulativeIncome = gross;
  let cumulativeSocial = round2(current.social + current.fund);
  for (let m = 1; m < engine.months; m += 1) {
    const f = engine.figures(u, `${run.month.slice(0, 4)}-${String(m).padStart(2, '0')}`);
    cumulativeIncome += f.gross;
    cumulativeSocial += f.social + f.fund;
  }
  const months = monthsWorked(entry, run.month);
  const { tax, process } = monthTax({
    cumulativeIncome: round2(cumulativeIncome),
    cumulativeMonths: months,
    cumulativeSocial: round2(cumulativeSocial),
    cumulativeSpecial: round2(specialMonthlyOf(emp.id, Number(run.month.slice(0, 4))) * months),
    prepaid: engine.prepaid(emp.id)
  });
  const en = enrollmentOf(emp.id, run.month);
  const items: HrPayrollDetail['items'] = earningLines.map(({ name, amount, source }) => ({ name, amount, source }));
  items.push({
    name: '社保扣款',
    amount: -round2(current.social + current.fund),
    source: en ? `参保登记${en.id}` : '无参保（按 0）'
  });
  items.push({ name: '个税扣款', amount: -tax, source: '累计预扣' });
  fines.forEach(r => items.push({ name: `扣款（${r.category}）`, amount: -r.amount, source: `奖惩单${r.id}` }));
  return {
    id: nextId('PD'),
    runId: run.id,
    userId: emp.id,
    gross,
    socialPersonal: current.social,
    housingFundPersonal: current.fund,
    tax,
    otherDeduction,
    net: round2(gross - current.social - current.fund - tax - otherDeduction),
    taxProcess: process,
    items,
    receipt: false,
    receiptTime: ''
  };
}
function summaryOf(details: HrPayrollDetail[]): string {
  const gross = round2(details.reduce((s, d) => s + d.gross, 0));
  const net = round2(details.reduce((s, d) => s + d.net, 0));
  return `${details.length}人 应发${maskSalary(gross)} 实发${maskSalary(net)}`;
}
// R44：后台态写是异步的，in-flight 期间全部写入口不得并发进入，finally 复位。
let writing = false;
function guard(): PayrollOutcome | null {
  if (writing) return fail('核算写入进行中');
  // R31：写入口独立复核 PAY_RUN（核算/发放同码），不信任按钮可见性与残留状态。
  if (!hrCan(HR_PERMS.PAY_RUN)) return fail('无核算权限');
  return null;
}
// 后台态成功判定：backendWrite 返回 true 仅表示已路由，须以回填数组身份判定（syncFailed 先例）。
function syncFailed(before: any[], current: any[]): boolean {
  return current === before;
}

export async function createRun(month: string, scopeDeptIds: string[], draftId?: string): Promise<PayrollOutcome> {
  const denied = guard();
  if (denied) return denied;
  if (!MONTH_RE.test(String(month ?? ''))) return fail('月份须为有效年月（YYYY-MM）');
  if (!scopeDeptIds.length || scopeDeptIds.some(id => !hdb.depts.some(d => d.id === id)))
    return fail('核算范围须为有效部门');
  // TC-PAY-09：同月同 scope 唯一有效 run（含 archived——同月同范围只允许一张核算单，重算走原单）；
  // 异 scope 交叉范围的重复计薪风险由后端唯一约束/流程承担，演示层只管同 scope 幂等。
  const key = scopeKey(scopeDeptIds);
  if (hdb.payrollRuns.some(r => r.month === month && scopeKey(r.scopeDeptIds) === key))
    return fail('该月该部门范围已有核算单');
  const run: HrPayrollRun = {
    // 草稿 id 由页面打开弹窗一次生成传入，失败重试复用同 id（T4 I1 防后端幻影记录）。
    id: draftId ?? nextId('PYR'),
    month,
    scopeDeptIds: [...scopeDeptIds],
    status: 'draft',
    processInstanceId: '',
    createBy: 'HR',
    createTime: localTimestamp(),
    paidTime: ''
  };
  writing = true;
  try {
    if (!demoMode.value) {
      // B4-T2：改接 POST /hr/payrollRun（draft 单+逐人骨架后端单事务；draftId 幂等/同月同 scope 拒在服务层）。
      // 演示态确定性键草稿 id 不发后端（hrCreateRun 仅透传数字雪花 id）；成功以回填数组身份判定。
      try {
        // 演示态确定性键草稿 id（PYR*）不发后端（后端生成）；数字雪花 id 透传作幂等键
        await hrCreateRun({ month, scopeDeptIds, draftId: draftId && /^\d+$/.test(draftId) ? draftId : undefined });
      } catch {
        return fail('同步失败，请重试');
      }
      const beforeRuns = hdb.payrollRuns;
      await reloadDataset('payrollRun');
      if (syncFailed(beforeRuns, hdb.payrollRuns)) return fail('同步失败，请重试');
      return { ok: true, msg: '核算单已创建并同步后台', issues: [] };
    }
    hdb.payrollRuns.push(run);
    logChange({
      entity: 'payrollRun',
      entityId: run.id,
      entityName: `${run.month} 核算单`,
      field: '新增',
      before: '',
      after: `${run.month} 范围${run.scopeDeptIds.length}部门`
    });
    return { ok: true, msg: '核算单已创建', issues: [] };
  } finally {
    writing = false;
  }
}

// B4-T2：后台态核算专用端点分支——POST /hr/payrollRun/{id}/run，锁定门/异常分级/累计预扣全链路
// 后端单事务，block 结果 ok=false 携带 issues 原样透传（不回填不本地写）；前端不双写派生明细。
// 拆出独立函数控制 runPayroll 圈复杂度；writing 守卫窗口与演示态同口径（R44）。
async function runPayrollBackend(runId: string): Promise<PayrollOutcome> {
  writing = true;
  try {
    let result: any;
    try {
      result = await hrRunPayroll(runId);
    } catch {
      return fail('同步失败，请重试');
    }
    const issues: PayrollIssue[] = (result?.issues ?? []).map((i: any) => ({
      userId: String(i.userId ?? ''),
      userName: String(i.userName ?? ''),
      level: i.level === 'block' ? 'block' : 'warn',
      reason: String(i.reason ?? '')
    }));
    if (!result?.ok) return { ok: false, msg: String(result?.msg ?? '核算未执行'), issues };
    const beforeRuns = hdb.payrollRuns;
    await reloadDataset('payrollRun');
    if (syncFailed(beforeRuns, hdb.payrollRuns)) return fail('同步失败，请重试');
    const beforeDetails = hdb.payrollDetails;
    await reloadDataset('payrollDetail');
    if (syncFailed(beforeDetails, hdb.payrollDetails)) return fail('同步失败，请重试');
    return { ok: true, msg: String(result.msg || '核算已同步后台（明细由后端核算服务产出）'), issues };
  } finally {
    writing = false;
  }
}

export async function runPayroll(runId: string): Promise<PayrollOutcome> {
  const denied = guard();
  if (denied) return denied;
  const run = hdb.payrollRuns.find(r => r.id === runId);
  if (!run) return fail('核算单不存在');
  // R32 状态门先于写入：paid/archived 终态阻断（TC-PAY-13）；approved 预留态禁重算（须先撤销审定）。
  if (run.status === 'paid' || run.status === 'archived') return fail('核算单已发放，不得重算');
  if (run.status === 'approved') return fail('核算单已审定，不得重算（审批流预留）');
  if (!demoMode.value) return runPayrollBackend(runId);
  const employees = activeInScope(run.month, run.scopeDeptIds);
  if (!employees.length) return fail('范围内无在职应核算员工');
  const issues: PayrollIssue[] = [];
  const plans: DetailPlan[] = [];
  employees.forEach(emp => {
    const entry = entryOf(emp);
    const userName = emp.name;
    const monthly = hdb.attendanceMonthly.find(m => m.userId === emp.id && m.month === run.month);
    const profile = hdb.salaryProfiles.find(p => p.userId === emp.id);
    const version = profile ? versionOf(profile.id, run.month) : undefined;
    // 锁定门（TC-ATT-10）：月报是核算唯一考勤输入，未锁定计数仍可被刷新/单据改变，整批阻断。
    if (!monthly) issues.push({ userId: emp.id, userName, level: 'block', reason: '未找到当月月报（先刷新月报）' });
    else if (!monthly.locked) issues.push({ userId: emp.id, userName, level: 'block', reason: '月报未锁定' });
    // 异常分级（TC-PAY-08）：无定薪阻断（不臆造工资金额）；无参保警告（按 0 计缴放行）。
    if (!profile || !version) issues.push({ userId: emp.id, userName, level: 'block', reason: '无生效定薪版本' });
    if (!enrollmentOf(emp.id, run.month))
      issues.push({ userId: emp.id, userName, level: 'warn', reason: '无当月参保，社保公积金按 0' });
    if (profile && version && monthly) {
      const resolved = earningItemsOf(profile.structureId, version);
      if (!resolved.some(i => i.name === '基本工资'))
        issues.push({ userId: emp.id, userName, level: 'warn', reason: '薪资结构缺基本工资行，加班费按 0' });
      plans.push({ emp, entry, profile, version, monthly, resolved });
    }
  });
  // 跨月顺序约定（T7 审查 I1）：累计预扣同年逐月链式，核算应按月序推进且上游先发放——
  // prepaid 只取 paid/archived 明细，同年更早月已核算未发放（calculated/approved）时本月取数未定，
  // warn 提示先发放上游（不阻断，演示允许跳算）；重算时同年更晚月已有非 draft run，其累计取数
  // 基于本月旧值，warn 提示下游需依次重算。跨年累计重置，顺序门只看同年。
  const year = run.month.slice(0, 4);
  hdb.payrollRuns
    .filter(
      r =>
        r.id !== run.id &&
        r.month.slice(0, 4) === year &&
        r.month < run.month &&
        (r.status === 'calculated' || r.status === 'approved')
    )
    .forEach(r =>
      issues.push({
        userId: r.id,
        userName: r.month,
        level: 'warn',
        reason: `上游 ${r.month} 已核算未发放，先发放上游再核算本月（prepaid 取数未定）`
      })
    );
  if (run.status === 'calculated') {
    hdb.payrollRuns
      .filter(r => r.id !== run.id && r.month.slice(0, 4) === year && r.month > run.month && r.status !== 'draft')
      .forEach(r =>
        issues.push({
          userId: r.id,
          userName: r.month,
          level: 'warn',
          reason: `下游 ${r.month} 已有核算单，本月重算后需依次重算下游`
        })
      );
  }
  const blocks = issues.filter(i => i.level === 'block').length;
  if (blocks) return { ok: false, msg: `存在 ${blocks} 项阻断异常，核算未执行`, issues };
  const engine = cumulativeEngine(run);
  const details = plans.map(p => calcDetail(p, run, engine));
  const isRecalc = run.status === 'calculated';
  const before = isRecalc ? summaryOf(hdb.payrollDetails.filter(d => d.runId === run.id)) : 'draft';
  writing = true;
  try {
    // 演示态：原位替换该 run 明细（保持数组身份，resourceOf 映射不失效），重算不产生第二份。
    // 后台态已在上方专用端点分支返回（B4-T2），此处仅演示态内存原子写。
    for (let i = hdb.payrollDetails.length - 1; i >= 0; i -= 1) {
      if (hdb.payrollDetails[i].runId === run.id) hdb.payrollDetails.splice(i, 1);
    }
    hdb.payrollDetails.push(...details);
    run.status = 'calculated';
    logChange({
      entity: 'payrollRun',
      entityId: run.id,
      entityName: `${run.month} 核算单`,
      field: isRecalc ? '重算' : '核算',
      before,
      after: `calculated ${summaryOf(details)}`
    });
    return {
      ok: true,
      msg: `核算完成：${details.length} 人${issues.length ? `，警告 ${issues.length} 项` : ''}`,
      issues
    };
  } finally {
    writing = false;
  }
}

// 状态推进通用门（审定/归档）：from 态校验先于写入（R32），留痕前后状态。
// B4-T2：后台态改接 /approve、/archive 专用端点（幂等短路+留痕后端承载）。
async function advance(
  runId: string,
  spec: {
    from: HrPayrollRunStatus;
    to: HrPayrollRunStatus;
    field: string;
    deny: string;
    endpoint: 'approve' | 'archive';
  }
): Promise<PayrollOutcome> {
  const denied = guard();
  if (denied) return denied;
  const run = hdb.payrollRuns.find(r => r.id === runId);
  if (!run) return fail('核算单不存在');
  if (run.status !== spec.from) return fail(spec.deny);
  writing = true;
  try {
    if (!demoMode.value) {
      try {
        if (spec.endpoint === 'approve') await hrApproveRun(runId);
        else await hrArchiveRun(runId);
      } catch {
        return fail('同步失败，请重试');
      }
      const beforeRuns = hdb.payrollRuns;
      await reloadDataset('payrollRun');
      if (syncFailed(beforeRuns, hdb.payrollRuns)) return fail('同步失败，请重试');
      return { ok: true, msg: `${spec.field}已同步后台`, issues: [] };
    }
    run.status = spec.to;
    logChange({
      entity: 'payrollRun',
      entityId: run.id,
      entityName: `${run.month} 核算单`,
      field: spec.field,
      before: spec.from,
      after: spec.to
    });
    return { ok: true, msg: `${spec.field}完成`, issues: [] };
  } finally {
    writing = false;
  }
}
// 审定（审批流预留）：processInstanceId 留空，审批系统对接后由流程回调驱动。
export async function approveRun(runId: string): Promise<PayrollOutcome> {
  return advance(runId, {
    from: 'calculated',
    to: 'approved',
    field: '审定',
    deny: '仅已核算单可审定',
    endpoint: 'approve'
  });
}
export async function archiveRun(runId: string): Promise<PayrollOutcome> {
  return advance(runId, { from: 'paid', to: 'archived', field: '归档', deny: '仅已发放单可归档', endpoint: 'archive' });
}

export async function payRun(runId: string, paidTime = '', voucher = ''): Promise<PayrollOutcome> {
  const denied = guard();
  if (denied) return denied;
  const run = hdb.payrollRuns.find(r => r.id === runId);
  if (!run) return fail('核算单不存在');
  if (run.status === 'draft') return fail('请先完成核算');
  if (run.status === 'paid') return fail('核算单已发放');
  if (run.status === 'archived') return fail('核算单已归档');
  const stamp = paidTime.trim() ? normalizeDatetime(paidTime) : localTimestamp();
  if (!stamp) return fail('发放时间须为 YYYY-MM-DD HH:mm 格式');
  writing = true;
  try {
    if (!demoMode.value) {
      // B4-T2：改接 POST /hr/payrollRun/{id}/pay（paidTime+voucher 凭证落附件真源，留痕后端承载）。
      try {
        await hrPayRun(runId, { paidTime: stamp, voucher });
      } catch {
        return fail('同步失败，请重试');
      }
      const beforeRuns = hdb.payrollRuns;
      await reloadDataset('payrollRun');
      if (syncFailed(beforeRuns, hdb.payrollRuns)) return fail('同步失败，请重试');
      return { ok: true, msg: '发放已登记并同步后台', issues: [] };
    }
    const before = run.status;
    run.status = 'paid';
    run.paidTime = stamp;
    // DTO 冻结无附件字段：凭证以留痕 after+sourceDoc 承载（演示口径），后端接通后落附件真源。
    logChange({
      entity: 'payrollRun',
      entityId: run.id,
      entityName: `${run.month} 核算单`,
      field: '发放登记',
      before,
      after: `paid ${stamp} 凭证${voucher || '无'}`,
      sourceDoc: voucher
    });
    return { ok: true, msg: '发放已登记', issues: [] };
  } finally {
    writing = false;
  }
}
