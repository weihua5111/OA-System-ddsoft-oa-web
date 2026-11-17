// 20261117-chenweihua：人事 P4 驾驶舱聚合纯函数（Task 1，签名冻结自 P4 实施计划）。
// 依赖：types/api/hr/{core,attendance,payroll,talent}（均 import type）、logic headcountUsage、
// logic-pay-report monthlyCost、logic-talent funnelRates/creditsSum（先例只消费不修改，不建第二份口径）。
// 被依赖：P4 analysis/dashboard.vue（Task 5）。纯函数无副作用，不 import store/mode；
// 比率零分母一律 null（展示侧落「—」不臆造 0%），非有限数值按 0 参与（num 先例）；
// 维度桶只输出有数据的（monthlyCost 先例），分档轴固定全档输出含 0（图表轴稳定，空态不塌陷）。
import type { HrDept, HrEmployee, HrHeadcount, HrJobLevel, HrOnboarding } from '@/types/api/hr/core';
import type { HrAttendanceDaily } from '@/types/api/hr/attendance';
import type { HrPayrollDetail, HrPayrollRun } from '@/types/api/hr/payroll';
import type {
  HrCandidate,
  HrInterview,
  HrOffer,
  HrPerfTask,
  HrRecruitDemand,
  HrTrainingEnrollment
} from '@/types/api/hr/talent';
import { headcountUsage } from './logic';
import { monthlyCost } from './logic-pay-report';
import { creditsSum, funnelRates } from './logic-talent';

export interface NameCount {
  name: string;
  count: number;
}
export interface HeadcountStructure {
  byDept: NameCount[];
  bySequence: NameCount[];
  byLevel: NameCount[];
  tenureBands: NameCount[];
  ageBands: NameCount[];
  education: NameCount[];
}
export interface DashboardCard {
  key: string;
  label: string;
  value: number | null;
  drillPath: string;
}

// 非有限入参按 0 参与、比率收敛两位小数（logic-talent num/round2 同口径，规则层未导出不改，本地实现）。
function num(n: number): number {
  return Number.isFinite(n) ? n : 0;
}
function round2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
// 在职口径全模块统一：试用+正式（离职/退休不占编制、不参与结构统计，seed-payroll active 先例）。
function isActive(e: HrEmployee): boolean {
  return e.empStatus === 'regular' || e.empStatus === 'probation';
}
// 整月差（日不足再减 1）：司龄/年龄按整月/周岁而非天数近似，seed-attendance workMonths 同口径，
// 保证「差 1 天不满一年」落低档（年假阶梯边界同精神）。纯字符串运算不引 Date，避免时区跨日漂移。
function monthDiff(from: string, now: string): number {
  let m =
    (Number(now.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + (Number(now.slice(5, 7)) - Number(from.slice(5, 7)));
  if (Number(now.slice(8, 10)) < Number(from.slice(8, 10))) m -= 1;
  return m;
}
function isDate(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}
// 本地今日（SEED_TODAY/localTimestamp 同口径）：司龄/年龄必须有基准日，now 缺省时取运行日；
// 测试与回放场景注入固定 now 即可完全复现，函数其余部分不读时钟。
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// 维度桶：主数据顺序输出，只保留有数据的桶，未知桶（找不到归属/学历为空）排最后兜底不丢人数。
// 单对象入参遵守 max-params≤3（规范 §1.2，buildReminders 先例）。
function bucketsOf(args: {
  active: HrEmployee[];
  order: { key: string; name: string }[];
  keyOf: (e: HrEmployee) => string;
  unknownName: string;
}): NameCount[] {
  const counts = new Map<string, number>();
  args.active.forEach(e => {
    const k = args.keyOf(e);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  });
  const rows: NameCount[] = [];
  args.order.forEach(o => {
    const c = counts.get(o.key) ?? 0;
    if (c > 0) rows.push({ name: o.name, count: c });
  });
  const known = new Set(args.order.map(o => o.key));
  let unknown = 0;
  counts.forEach((c, k) => {
    if (!known.has(k)) unknown += c;
  });
  if (unknown > 0) rows.push({ name: args.unknownName, count: unknown });
  return rows;
}

const TENURE_BANDS: { name: string; min: number; max: number }[] = [
  { name: '<1年', min: 0, max: 12 },
  { name: '1-3年', min: 12, max: 36 },
  { name: '3-5年', min: 36, max: 60 },
  { name: '5-10年', min: 60, max: 120 },
  { name: '≥10年', min: 120, max: Number.POSITIVE_INFINITY }
];
const AGE_BANDS: { name: string; min: number; max: number }[] = [
  { name: '<25', min: 0, max: 25 },
  { name: '25-30', min: 25, max: 31 },
  { name: '31-35', min: 31, max: 36 },
  { name: '36-40', min: 36, max: 41 },
  { name: '41-50', min: 41, max: 51 },
  { name: '>50', min: 51, max: Number.POSITIVE_INFINITY }
];
// 分档：下界含等号归高档（整月/周岁口径）；日期缺失/非法或未来日期（差值为负，无档可归）
// 一律入「未知」档，不臆造司龄/年龄、不误归最高档。固定轴全档输出（含 0），未知档仅有数据时追加。
function bandOf(
  active: HrEmployee[],
  bands: { name: string; min: number; max: number }[],
  valueOf: (e: HrEmployee) => number | null
): NameCount[] {
  const counts = bands.map(() => 0);
  let unknown = 0;
  active.forEach(e => {
    const v = valueOf(e);
    if (v === null) {
      unknown += 1;
      return;
    }
    const idx = bands.findIndex(b => v >= b.min && v < b.max);
    if (idx < 0) {
      unknown += 1;
      return;
    }
    counts[idx] += 1;
  });
  const rows = bands.map((b, i) => ({ name: b.name, count: counts[i] }));
  if (unknown > 0) rows.push({ name: '未知', count: unknown });
  return rows;
}

// 人数结构：在职口径六维聚合。桶序随 depts/levels 主数据（确定性输出）；学历按高→低固定序
// （博士/硕士/本科/大专），其余学历值按字典序排后；司龄=入职至今整月、年龄=出生至今周岁。
export function headcountStructure(args: {
  employees: HrEmployee[];
  depts: HrDept[];
  levels: HrJobLevel[];
  now?: string;
}): HeadcountStructure {
  const now = args.now ?? localToday();
  const active = args.employees.filter(isActive);
  const levelMap = new Map(args.levels.map(l => [l.id, l]));
  const eduOrder = ['博士', '硕士', '本科', '大专'];
  const extraEdu = [...new Set(active.map(e => e.education).filter(v => v !== '' && !eduOrder.includes(v)))].sort();
  return {
    byDept: bucketsOf({
      active,
      order: args.depts.map(d => ({ key: d.id, name: d.name })),
      keyOf: e => e.deptId,
      unknownName: '未知部门'
    }),
    bySequence: bucketsOf({
      active,
      order: [...new Set(args.levels.map(l => l.sequence))].map(s => ({ key: s, name: s })),
      keyOf: e => levelMap.get(e.levelId)?.sequence ?? '',
      unknownName: '未知序列'
    }),
    byLevel: bucketsOf({
      active,
      order: args.levels.map(l => ({ key: l.id, name: l.name })),
      keyOf: e => e.levelId,
      unknownName: '未知职级'
    }),
    tenureBands: bandOf(active, TENURE_BANDS, e => (isDate(e.entryDate) ? monthDiff(e.entryDate, now) : null)),
    ageBands: bandOf(active, AGE_BANDS, e => (isDate(e.birthday) ? Math.floor(monthDiff(e.birthday, now) / 12) : null)),
    education: bucketsOf({
      active,
      order: [...eduOrder, ...extraEdu].map(v => ({ key: v, name: v })),
      keyOf: e => e.education,
      unknownName: '未知'
    })
  };
}

// 离职率：rate=当月离职人数/月平均在职×100（round2），avg=(月初在职+月末在职)/2。
// 在职按日期重建：入职≤当日且（无离职日或离职日>当日）——离职日当天起不再在职（末日离职不计月末）；
// 退休无离职日期投影，整段排除（计入会虚增分母）；入职日期缺失同样排除不臆造。
// 分子只认 empStatus=left 且离职日落在当月；avg≤0 时 rate=null（零分母不臆造 0%）。
export function turnoverRate(args: { employees: HrEmployee[]; month: string }): {
  rate: number | null;
  left: number;
  avg: number;
} {
  const monthEndDay = new Date(
    Date.UTC(Number(args.month.slice(0, 4)), Number(args.month.slice(5, 7)), 0)
  ).getUTCDate();
  const begin = `${args.month}-01`;
  const end = `${args.month}-${String(monthEndDay).padStart(2, '0')}`;
  const activeOn = (date: string) =>
    args.employees.filter(
      e =>
        e.empStatus !== 'retired' &&
        isDate(e.entryDate) &&
        e.entryDate <= date &&
        (e.leaveDate === '' || e.leaveDate > date)
    ).length;
  const left = args.employees.filter(e => e.empStatus === 'left' && e.leaveDate.slice(0, 7) === args.month).length;
  const avg = (activeOn(begin) + activeOn(end)) / 2;
  return { rate: avg > 0 ? round2((left / avg) * 100) : null, left, avg };
}

// 编制使用率：消费 headcountUsage（dept+post 键、在职占用口径唯一）。同键多年度只取最新年度
// （跨年编制行累加会重复计数）；无编制行的岗位不计 used（无编制约束）；over=Σ按键超编钳 0 累加
// （部门间余缺不互抵，互抵会掩盖单键超编）；total≤0 时 rate=null。
export function headcountUtilization(args: { headcounts: HrHeadcount[]; employees: HrEmployee[] }): {
  used: number;
  total: number;
  rate: number | null;
  over: number;
} {
  const latest = new Map<string, HrHeadcount>();
  args.headcounts.forEach(h => {
    const k = `${h.deptId}|${h.postId}`;
    const cur = latest.get(k);
    if (!cur || h.year > cur.year) latest.set(k, h);
  });
  let used = 0;
  let total = 0;
  let over = 0;
  latest.forEach(h => {
    const u = headcountUsage([h], args.employees, { deptId: h.deptId, postId: h.postId });
    used += u.onboard;
    total += num(h.count);
    over += Math.max(0, u.onboard - num(h.count));
  });
  return { used, total, rate: total > 0 ? round2((used / total) * 100) : null, over };
}

// 考勤异常率：异常日（late/early/absent/missing）/应出勤日×100（round2）。
// 分母=当月日汇总中 status≠rest 的行（休息日无出勤义务；leave 是应出勤但请假，计分母不计分子）；
// 分母为 0 返回 null（无考勤事实不臆造 0%）。
export function attendanceAnomalyRate(args: { daily: HrAttendanceDaily[]; month: string }): number | null {
  const rows = args.daily.filter(d => d.date.slice(0, 7) === args.month);
  const should = rows.filter(d => d.status !== 'rest').length;
  const anomaly = rows.filter(d => ['late', 'early', 'absent', 'missing'].includes(d.status)).length;
  return should > 0 ? round2((anomaly / should) * 100) : null;
}

// 人力成本趋势：逐月消费 monthlyCost 的净 pay 合计（paid/archived 计入口径唯一，不建第二份聚合）。
// 只取总额 net，部门/序列桶与总额无关，故主数据传空数组即可；无 paid/archived 核算的月份 cost=0
// （月份轴由调用方给定，不丢月）。边界逐条净化脏 net（NaN/Infinity 按 0 参与，num 先例「单人脏
// 数据不传染整批」）：monthlyCost 的 round2 只对合计兜底，一条脏 net 会把整月合法明细清成 0。
export function laborCostTrend(args: {
  runs: HrPayrollRun[];
  details: HrPayrollDetail[];
  months: string[];
}): { month: string; cost: number }[] {
  const details = args.details.map(d => (Number.isFinite(d.net) ? d : { ...d, net: 0 }));
  return args.months.map(m => ({
    month: m,
    cost: monthlyCost({ month: m, runs: args.runs, details, employees: [], depts: [], levels: [] }).net
  }));
}

// 绩效等级分布：按 period 过滤后计各等级任务数。未评级（grade 空串）不计入分布（校准期未评
// 不是等级事实）；输出按 S/A/B/C/D 规范序（seed-talent gradeRatios 冻结序），未知等级按字典序排后；
// 只输出有数据的等级，无匹配任务返回空数组（空态由展示侧承担）。
export function perfDistribution(args: { tasks: HrPerfTask[]; period: string }): { grade: string; count: number }[] {
  const counts = new Map<string, number>();
  args.tasks
    .filter(t => t.period === args.period && t.grade !== '')
    .forEach(t => counts.set(t.grade, (counts.get(t.grade) ?? 0) + 1));
  const canonical = ['S', 'A', 'B', 'C', 'D'].filter(g => counts.has(g));
  const extra = [...counts.keys()].filter(g => !canonical.includes(g)).sort();
  return [...canonical, ...extra].map(g => ({ grade: g, count: counts.get(g)! }));
}

// 培训覆盖：covered=有 completed 报名的在职员工去重人数（enrolled/attended 未完成不算覆盖，
// cancelled 更不算）；rate=covered/在职人数×100；avgCredits=学分合计/covered（record.vue 人均学分
// 口径，学分消费 creditsSum 只计 completed）。离职员工的报名整段排除（覆盖与学分同口径，
// 否则分子含离职者会虚高）；在职 0 → rate=null，covered 0 → avgCredits=null。
export function trainingCoverage(args: { enrollments: HrTrainingEnrollment[]; employees: HrEmployee[] }): {
  covered: number;
  rate: number | null;
  avgCredits: number | null;
} {
  const activeIds = new Set(args.employees.filter(isActive).map(e => e.id));
  const scoped = args.enrollments.filter(e => activeIds.has(e.userId));
  const covered = new Set(scoped.filter(e => e.status === 'completed').map(e => e.userId)).size;
  const totalCredits = creditsSum(scoped);
  return {
    covered,
    rate: activeIds.size > 0 ? round2((covered / activeIds.size) * 100) : null,
    avgCredits: covered > 0 ? round2(totalCredits / covered) : null
  };
}

// 招聘漏斗：需求人数（Σ需求 headcount）→候选人→面试（候选人去重，多轮只计一次）→Offer→入职。
// 演示期单据量口径：各集合全量计入不做状态门（状态过滤由各列表页承担，漏斗展示招聘全链路存量）；
// 转化率消费 funnelRates（首阶段/零分母 null、人数回升可超 100 不钳位，口径唯一）。
export function recruitFunnel(args: {
  demands: HrRecruitDemand[];
  candidates: HrCandidate[];
  interviews: HrInterview[];
  offers: HrOffer[];
  onboardings: HrOnboarding[];
}): { name: string; count: number; rate: number | null }[] {
  return funnelRates([
    { name: '需求人数', count: args.demands.reduce((s, d) => s + num(d.headcount), 0) },
    { name: '候选人', count: args.candidates.length },
    { name: '面试', count: new Set(args.interviews.map(i => i.candidateId)).size },
    { name: 'Offer', count: args.offers.length },
    { name: '入职', count: args.onboardings.length }
  ]);
}

// 卡片矩阵：聚合值透传+下钻路由映射（Task 5 页面先算各聚合再喂卡片，卡片层不重复聚合）。
// null 原样透传（零分母展示侧落「—」）；非有限值收敛 null 不上卡片。drillPath 映射 /hr 既有
// 列表路由：成本卡落 bank-export（薪酬报表是其 tab，不另立路由）；预警卡落 reminder（P0 提醒中心）。
export function dashboardCards(args: {
  activeCount: number;
  turnoverRate: number | null;
  utilizationRate: number | null;
  anomalyRate: number | null;
  monthCost: number;
  trainingRate: number | null;
  alertCount: number;
}): DashboardCard[] {
  const val = (v: number | null): number | null => (v !== null && Number.isFinite(v) ? v : null);
  return [
    { key: 'headcount', label: '在职人数', value: val(args.activeCount), drillPath: '/hr/core/roster' },
    { key: 'turnover', label: '当月离职率（%）', value: val(args.turnoverRate), drillPath: '/hr/core/offboarding' },
    { key: 'utilization', label: '编制使用率（%）', value: val(args.utilizationRate), drillPath: '/hr/core/org' },
    { key: 'anomaly', label: '考勤异常率（%）', value: val(args.anomalyRate), drillPath: '/hr/attendance/exception' },
    { key: 'laborCost', label: '当月人力成本（元）', value: val(args.monthCost), drillPath: '/hr/payroll/bank-export' },
    { key: 'training', label: '培训覆盖率（%）', value: val(args.trainingRate), drillPath: '/hr/training/record' },
    { key: 'alert', label: '合同证照到期预警', value: val(args.alertCount), drillPath: '/hr/core/reminder' }
  ];
}
