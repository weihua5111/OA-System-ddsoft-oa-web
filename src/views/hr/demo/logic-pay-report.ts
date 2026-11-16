// 20261116-chenweihua：人事 P2 薪酬报表纯函数（Task 9，FR-PAY-09）。月度人力成本（部门/序列维度）/
// 同比环比/社保公积金汇总。依赖：types/api/hr/core、types/api/hr/payroll（均 import type）、logic-payroll round2。
// 被依赖：payroll/payroll-report.vue 与 P4 驾驶舱（数据函数导出消费，不建第二份聚合口径）。
// 口径：仅 paid/archived 核算单计入成本（已发放/已归档是实际发生的人力成本；draft/calculated/approved
// 未发放不计入，避免把未审定预算当实际成本）；同月多张 scope 不重叠的 run 明细直接累加（T7 同月同 scope 幂等门保证）。
// 纯函数无副作用，不 import store/mode；金额一律 round2 到分；聚合缺失（员工/参保/方案找不到）按未知桶/0 兜底不臆造。
import type { HrDept, HrEmployee, HrJobLevel } from '@/types/api/hr/core';
import type { HrPayrollDetail, HrPayrollRun, HrSocialEnrollment, HrSocialScheme } from '@/types/api/hr/payroll';
import { round2 } from './logic-payroll';

export interface CostBucket {
  key: string;
  name: string;
  headcount: number;
  gross: number;
  net: number;
  socialPersonal: number;
  housingFundPersonal: number;
  tax: number;
}
export interface MonthlyCostReport {
  month: string;
  headcount: number;
  gross: number;
  net: number;
  socialPersonal: number;
  housingFundPersonal: number;
  tax: number;
  byDept: CostBucket[];
  bySequence: CostBucket[];
}
export interface CostCompare {
  month: string;
  gross: number;
  mom: { baseMonth: string; baseGross: number; rate: number | null };
  yoy: { baseMonth: string; baseGross: number; rate: number | null };
}
export interface SocialFundSummary {
  month: string;
  headcount: number;
  socialPersonal: number;
  socialUnit: number;
  fundPersonal: number;
  fundUnit: number;
  total: number;
}

// 成本口径 run 集合：指定月的 paid/archived（导出供三个函数共用，保证报表内部口径一致）。
function costRunIds(month: string, runs: HrPayrollRun[]): Set<string> {
  return new Set(
    runs.filter(r => r.month === month && (r.status === 'paid' || r.status === 'archived')).map(r => r.id)
  );
}
function costDetails(args: { month: string; runs: HrPayrollRun[]; details: HrPayrollDetail[] }): HrPayrollDetail[] {
  const ids = costRunIds(args.month, args.runs);
  return args.details.filter(d => ids.has(d.runId));
}
function emptyBucket(key: string, name: string): CostBucket {
  return { key, name, headcount: 0, gross: 0, net: 0, socialPersonal: 0, housingFundPersonal: 0, tax: 0 };
}
function addToBucket(b: CostBucket, d: HrPayrollDetail): void {
  b.headcount += 1;
  b.gross += d.gross;
  b.net += d.net;
  b.socialPersonal += d.socialPersonal;
  b.housingFundPersonal += d.housingFundPersonal;
  b.tax += d.tax;
}
function finalizeBucket(b: CostBucket): CostBucket {
  return {
    ...b,
    gross: round2(b.gross),
    net: round2(b.net),
    socialPersonal: round2(b.socialPersonal),
    housingFundPersonal: round2(b.housingFundPersonal),
    tax: round2(b.tax)
  };
}
// 月份平移（纯字符串运算，跨年借位；不引 Date 避免时区跨月漂移，R16 同口径）。
function monthShift(month: string, delta: number): string {
  const total = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + delta;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

// 月度人力成本：总合计 + 部门/序列两维聚合。桶顺序随 depts/levels 主数据顺序（确定性输出），
// 只输出有明细的桶；员工缺失/归属缺失入「未知」桶兜底（脏数据不丢人数，合计仍闭合）。
export function monthlyCost(args: {
  month: string;
  runs: HrPayrollRun[];
  details: HrPayrollDetail[];
  employees: HrEmployee[];
  depts: HrDept[];
  levels: HrJobLevel[];
}): MonthlyCostReport {
  const scoped = costDetails(args);
  const empMap = new Map(args.employees.map(e => [e.id, e]));
  const levelMap = new Map(args.levels.map(l => [l.id, l]));
  const total = emptyBucket(args.month, args.month);
  const deptBuckets = new Map<string, CostBucket>();
  const seqBuckets = new Map<string, CostBucket>();
  scoped.forEach(d => {
    addToBucket(total, d);
    const emp = empMap.get(d.userId);
    const deptId = emp?.deptId ?? '';
    if (!deptBuckets.has(deptId)) {
      deptBuckets.set(deptId, emptyBucket(deptId, args.depts.find(x => x.id === deptId)?.name ?? '未知部门'));
    }
    addToBucket(deptBuckets.get(deptId)!, d);
    const seq = (emp && levelMap.get(emp.levelId)?.sequence) || '';
    if (!seqBuckets.has(seq)) seqBuckets.set(seq, emptyBucket(seq, seq || '未知序列'));
    addToBucket(seqBuckets.get(seq)!, d);
  });
  // 主数据顺序输出，未知桶（key=''）排最后；空桶不进报表（空态由调用方按 headcount 判定）。
  const deptOrder = [...args.depts.map(x => x.id), ''];
  const seqOrder = [...new Set(args.levels.map(l => l.sequence)), ''];
  return {
    month: args.month,
    headcount: total.headcount,
    gross: round2(total.gross),
    net: round2(total.net),
    socialPersonal: round2(total.socialPersonal),
    housingFundPersonal: round2(total.housingFundPersonal),
    tax: round2(total.tax),
    byDept: deptOrder.filter(k => deptBuckets.has(k)).map(k => finalizeBucket(deptBuckets.get(k)!)),
    bySequence: seqOrder.filter(k => seqBuckets.has(k)).map(k => finalizeBucket(seqBuckets.get(k)!))
  };
}

// 同比环比：基期应发合计对比（率=（本期−基期）/基期×100，round2 到分位百分点）。
// 基期无成本数据（gross<=0）返回 null——无可比期不臆造 0% 或 Infinity，由展示侧落「—」。
export function costCompare(args: { month: string; runs: HrPayrollRun[]; details: HrPayrollDetail[] }): CostCompare {
  const grossOf = (m: string) => round2(costDetails({ ...args, month: m }).reduce((s, d) => s + d.gross, 0));
  const gross = grossOf(args.month);
  const compare = (baseMonth: string) => {
    const baseGross = grossOf(baseMonth);
    return { baseMonth, baseGross, rate: baseGross > 0 ? round2(((gross - baseGross) / baseGross) * 100) : null };
  };
  return {
    month: args.month,
    gross,
    mom: compare(monthShift(args.month, -1)),
    yoy: compare(monthShift(args.month, -12))
  };
}

// 社保公积金汇总：个人侧直接取明细（核算已按参保方案算定，报表不重算避免双口径）；
// 单位侧按当月有效参保（startMonth<=月且未终止）×方案 unit 比例推算（明细 DTO 无单位侧字段，
// 单位缴费不进个人扣款故不在明细中，报表口径按方案比例投影，后端落地后以实缴真源为准）。
// 参保/方案缺失按 0 兜底不臆造单位成本。
export function socialFundSummary(args: {
  month: string;
  runs: HrPayrollRun[];
  details: HrPayrollDetail[];
  enrollments: HrSocialEnrollment[];
  schemes: HrSocialScheme[];
}): SocialFundSummary {
  const scoped = costDetails(args);
  const schemeMap = new Map(args.schemes.map(s => [s.id, s]));
  let socialPersonal = 0;
  let fundPersonal = 0;
  let socialUnit = 0;
  let fundUnit = 0;
  scoped.forEach(d => {
    socialPersonal += d.socialPersonal;
    fundPersonal += d.housingFundPersonal;
    const en = args.enrollments.find(
      x => x.userId === d.userId && x.startMonth <= args.month && (!x.endMonth || x.endMonth >= args.month)
    );
    const scheme = en && schemeMap.get(en.schemeId);
    if (!en || !scheme) return;
    socialUnit += round2(
      en.base *
        (scheme.pension.unit +
          scheme.medical.unit +
          scheme.unemployment.unit +
          scheme.injury.unit +
          scheme.maternity.unit)
    );
    fundUnit += round2(en.base * scheme.housingFund.unit);
  });
  const summary = {
    month: args.month,
    headcount: scoped.length,
    socialPersonal: round2(socialPersonal),
    socialUnit: round2(socialUnit),
    fundPersonal: round2(fundPersonal),
    fundUnit: round2(fundUnit),
    total: 0
  };
  summary.total = round2(summary.socialPersonal + summary.socialUnit + summary.fundPersonal + summary.fundUnit);
  return summary;
}
