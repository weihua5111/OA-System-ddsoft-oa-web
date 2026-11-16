// 20261116-chenweihua：人事 P1 考勤纯函数规则层（Task 2，签名冻结自 P1 实施计划，逐字采用）。
// 依赖：types/api/hr/attendance。被依赖：后续 attendance-effects（Task 8/9/10）与考勤各页。
// 口径：日期运算全 UTC（logic.ts addMonths 同根因——本地 getter 在负偏移时区会跨日）；
// 余额账本以「天」为统一单位、8 小时折算 1 天（Task 1 DTO 冻结口径），故入参 hours 一律 /8 对账。
import type { HrAttendanceDaily, HrAttendanceMonthly, HrLeaveBalance, HrShift } from '@/types/api/hr/attendance';

const HOURS_PER_DAY = 8;
const DAY_MS = 86400000;
const MIN_MS = 60000;

function toMinutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function dayStartUtc(date: string): number {
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}
// 'YYYY-MM-DD HH:mm:ss'（HrPunchRecord.time/HrAttRequest 起止同格式）→ UTC 毫秒，秒参与时长计算
function tsOf(datetime: string): number {
  return (
    dayStartUtc(datetime.slice(0, 10)) +
    toMinutes(datetime.slice(11, 16)) * MIN_MS +
    Number(datetime.slice(17, 19) || 0) * 1000
  );
}
function isRestDay(date: string, holidays: string[]): boolean {
  const dow = new Date(dayStartUtc(date)).getUTCDay();
  return dow === 0 || dow === 6 || holidays.includes(date);
}

// 20261116-chenweihua：单卡判定——一次调用只有一张卡，按班次中点区分上/下班卡，
// 上班卡只产迟到、下班卡只产早退，避免 09:31 的上班卡被误判「早退 8 小时」。
// 迟到宽限取 max(flexMinutes, lateThreshold)：弹性班次以弹性为准（TC-ATT-02），
// 无弹性班次（flex=0）以迟到阈值为准（种子早晚班阈值 10 的判定边界）；分钟数按上班时刻起算全量。
export function judgePunch(shift: HrShift, punchTime: string, date: string): { late: number; early: number } {
  // 纯时刻串（HH:mm[:ss]）锚定到 date；完整时间串自带日期，date 仅作锚定缺省
  const full = punchTime.length <= 8 ? `${date} ${punchTime}` : punchTime;
  const punch = toMinutes(full.slice(11, 16));
  const start = toMinutes(shift.workStart);
  const end = toMinutes(shift.workEnd);
  if (punch <= (start + end) / 2) {
    const diff = punch - start;
    const grace = Math.max(shift.flexMinutes, shift.lateThreshold);
    return { late: diff > grace ? diff : 0, early: 0 };
  }
  const diff = end - punch;
  return { late: 0, early: diff > shift.earlyThreshold ? diff : 0 };
}

// 20261116-chenweihua：签名冻结为 4 参（start/end/shift/holidays），超出 max-params≤3 规范属
// 计划冻结豁免，不改对象入参以免与冻结签名漂移。逐日取「请假区间 ∩ 班次工作窗口 − 午休重叠」，
// 周末/节假日整日剔除；最小请假单位（半天/小时）取整是 Task 8 单据层职责，此处返回原始小时。
// eslint-disable-next-line max-params
export function leaveHours(start: string, end: string, shift: HrShift, holidays: string[]): number {
  const startTs = tsOf(start);
  const endTs = tsOf(end);
  if (endTs <= startTs) return 0;
  const workStart = toMinutes(shift.workStart) * MIN_MS;
  const workEnd = toMinutes(shift.workEnd) * MIN_MS;
  const breakStart = toMinutes(shift.breakStart) * MIN_MS;
  const breakEnd = toMinutes(shift.breakEnd) * MIN_MS;
  let minutes = 0;
  for (let day = dayStartUtc(start.slice(0, 10)); day <= endTs; day += DAY_MS) {
    const date = new Date(day).toISOString().slice(0, 10);
    if (!isRestDay(date, holidays)) {
      const s = Math.max(startTs, day + workStart);
      const e = Math.min(endTs, day + workEnd);
      if (e > s) {
        const breakOverlap = Math.max(0, Math.min(e, day + breakEnd) - Math.max(s, day + breakStart));
        minutes += (e - s - breakOverlap) / MIN_MS;
      }
    }
  }
  return round2(minutes / 60);
}

const OVERTIME_RATE: Record<'workday' | 'restday' | 'holiday', number> = { workday: 1.5, restday: 2, holiday: 3 };

// 20261116-chenweihua：调休仅休息日可选且按实际时长 1:1 入账（劳动法 §44：休息日可安排补休替代 2 倍工资）；
// 法定假 3 倍工资不得以调休替代，toComp 在 holiday/workday 下忽略，防止单据层开关误配漏薪。
export function overtimeConvert(
  hours: number,
  dayKind: 'workday' | 'restday' | 'holiday',
  toComp: boolean
): { payHours: number; compHours: number } {
  const h = Math.max(0, hours);
  if (dayKind === 'restday' && toComp) return { payHours: 0, compHours: round2(h) };
  return { payHours: round2(h * OVERTIME_RATE[dayKind]), compHours: 0 };
}

// 法定累计工作年限阶梯（FR-ATT-05）：<1 不发放；1-10 → 5；10-20 → 10；≥20 → 15（天）
export function annualQuotaBySeniority(cumulativeYears: number): number {
  if (cumulativeYears < 1) return 0;
  if (cumulativeYears < 10) return 5;
  if (cumulativeYears < 20) return 10;
  return 15;
}

// 20261116-chenweihua：纯函数只校验不写入（调用方负责 used/frozen 落账，Task 8 冻结→扣减闭环）；
// frozen 是审批中预留同样占用额度，否则两笔在途单据会超扣（TC-ATT-05/06）。
// 入参 hours 为小时、账本为天，按 8h=1 天折算对账；1e-9 容差吸收浮点噪声防恰足额被误拒。
export function deductBalance(balance: HrLeaveBalance, hours: number): { ok: boolean; msg: string } {
  if (hours <= 0) return { ok: false, msg: '请假时长必须大于 0' };
  const need = hours / HOURS_PER_DAY;
  const remain = balance.quota - balance.used - balance.frozen;
  if (need > remain + 1e-9) {
    return { ok: false, msg: `余额不足：剩余 ${round2(remain)} 天，本次需 ${round2(need)} 天` };
  }
  return { ok: true, msg: '' };
}

// 20261116-chenweihua：离职折算（TC-ATT-12）——quota×(当年已过天数/365)−used，向下取整半天（0.5 步长）。
// 已过天数含离职当日（第 N 天）；分母固定 365 为计划冻结口径。已用超折算额钳到 0 不倒扣：
// 《企业职工带薪年休假实施办法》§12 已安排年假多于折算应休天数的不再扣回。
export function settleAnnual(balance: HrLeaveBalance, lastWorkDate: string): number {
  const year = Number(lastWorkDate.slice(0, 4));
  const passedDays = (dayStartUtc(lastWorkDate) - Date.UTC(year, 0, 1)) / DAY_MS + 1;
  const prorated = balance.quota * (passedDays / 365) - balance.used;
  return Math.max(0, Math.floor(prorated * 2) / 2);
}

export type MonthlyAggregate = Omit<
  HrAttendanceMonthly,
  'id' | 'userId' | 'month' | 'locked' | 'lockedBy' | 'lockedTime'
>;

// 20261116-chenweihua：应出勤剔除 rest 日；实出勤按工时/8 折天（半天假 workHours=4 → 0.5 天，
// 与种子月报 actualDays=shouldDays−leaveHours/8 同口径）；请假日时长=8−当日工时（半天假计 4h）。
// missing（缺卡）不计旷工——补卡后可消除（TC-ATT-08），与 absent 分开计数。
// overtimeHours 恒 0：日汇总 DTO 无加班字段，加班时长由 Task 10 从加班单据聚合回填，此处不臆造。
export function aggregateDaily(rows: HrAttendanceDaily[]): MonthlyAggregate {
  const out: MonthlyAggregate = {
    shouldDays: 0,
    actualDays: 0,
    lateCount: 0,
    earlyCount: 0,
    absentCount: 0,
    leaveHours: 0,
    overtimeHours: 0
  };
  rows.forEach(r => {
    if (r.status === 'rest') return;
    out.shouldDays += 1;
    out.actualDays += r.workHours / HOURS_PER_DAY;
    if (r.status === 'late') out.lateCount += 1;
    if (r.status === 'early') out.earlyCount += 1;
    if (r.status === 'absent') out.absentCount += 1;
    if (r.status === 'leave') out.leaveHours += HOURS_PER_DAY - r.workHours;
  });
  out.actualDays = round2(out.actualDays);
  out.leaveHours = round2(out.leaveHours);
  return out;
}

// 月报唯一键：人×月（与种子 shiftOfDay 的 '|' 分隔键同风格），供 upsert 去重
export function monthlyKey(userId: string, month: string): string {
  return `${userId}|${month}`;
}
