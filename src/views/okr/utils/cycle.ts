/**
 * OKR · 周期周次与时间进度纯函数
 *
 * 20261106-chenweihua：后端 `fe_okr_cycle` 只有 `start_date / end_date / week_count`，
 * **没有 current_week 列**（旧前端把它当成实体的既有字段，是 mock 层的遗留）。
 * 周次一律由起始日现算，且必须与后端同一口径，否则界面显示「第 8 周」、
 * 后端按第 9 周算期望进度，中期干预页会出现两边对不上的落后值。
 *
 * 对齐的后端实现：
 * - `CheckinReminderJob.currentWeek`（向上取整 + 最小 1，未来周期返回 1）
 * - `HealthChecker.expectedPercent`（周次封顶到总周数，再 round(week*100/total)）
 */
import type { OkrCycle } from '@/types/api/okr';

/** `YYYY-MM-DD` → 距今天属于周期第几周（1 起）；日期缺失或非法返回 1 */
export function calcCurrentWeek(startDate?: string | null, today: Date = new Date()): number {
  if (!startDate) return 1;
  const start = parseDay(startDate);
  if (start === null) return 1;
  const now = parseDay(toIsoDay(today));
  if (now === null) return 1;
  const days = Math.floor((now - start) / 86400000);
  // 与后端一致：周期第一天即第 1 周；用 floor 会让第一天算成第 0 周，
  // 而打卡接口的校验是 cycleWeek >= 1，两边会直接冲突
  if (days < 0) return 1;
  return Math.floor(days / 7) + 1;
}

/**
 * 时间进度（0-100 整数），镜像 `HealthChecker.expectedPercent`。
 *
 * 🔴 周次超出总周数时封顶到 100：逾期周次继续线性外推会算出 >100% 的期望值，
 * 把一个已经完成的 KR 判成危险。
 */
export function calcTimeProgressPercent(cycleWeek: number, totalWeeks: number): number {
  if (totalWeeks <= 0) return 0;
  const week = Math.max(1, Math.min(cycleWeek, totalWeeks));
  return Math.round((week * 100) / totalWeeks);
}

/**
 * 周期的周次与时间进度（列表页与看板共用，避免两处各算各的）。
 *
 * `today` 只为单测可注入而存在：不注入就得靠 fake timers 冻结系统时钟，
 * 而周次是跨天边界的算术，冻结时钟反而测不到边界。生产调用一律不传。
 */
export function cycleTimeProgress(
  cycle: Pick<OkrCycle, 'startDate' | 'weekCount'>,
  today: Date = new Date()
): {
  cycleWeek: number;
  timeProgress: number;
} {
  const cycleWeek = calcCurrentWeek(cycle.startDate, today);
  return { cycleWeek, timeProgress: calcTimeProgressPercent(cycleWeek, cycle.weekCount) };
}

/**
 * 打卡提交用的周次：🔴 与 `cycleTimeProgress` 的差别就在「封顶到总周数」这一步。
 *
 * 后端 `CheckinApplicationService` 校验 `1 <= cycleWeek <= weekCount`，超出直接抛
 * 「打卡周次超出周期范围」；而 `calcCurrentWeek` 算的是真实日历周，一个 13 周的季度
 * 在第 14 周打开详情页，不钳就会每次都提交失败 —— 界面上的「第 14/13 周」同样不该存在。
 */
export function clampedCycleWeek(
  cycle: Pick<OkrCycle, 'startDate' | 'weekCount'>,
  today: Date = new Date()
): {
  cycleWeek: number;
  totalWeeks: number;
  timeProgress: number;
} {
  const totalWeeks = Math.max(1, cycle.weekCount || 1);
  const cycleWeek = Math.min(calcCurrentWeek(cycle.startDate, today), totalWeeks);
  return { cycleWeek, totalWeeks, timeProgress: calcTimeProgressPercent(cycleWeek, totalWeeks) };
}

/**
 * 总周数，镜像 `CycleApplicationService.calcWeekCount`（表单里只做预览，落库值由后端算）。
 *
 * 向上取整且最短 1 周：「13 周 + 2 天」的季度必须报 14 周，报 13 周会让最后一周的打卡
 * 落在周期之外；单日周期算 1 周而不是 0 周。
 */
export function calcWeekCount(startDate?: string | null, endDate?: string | null): number | null {
  const start = startDate ? parseDay(startDate) : null;
  const end = endDate ? parseDay(endDate) : null;
  if (start === null || end === null) return null;
  const days = Math.floor((end - start) / 86400000) + 1;
  if (days <= 0) return null;
  return Math.max(1, Math.ceil(days / 7));
}

/** `YYYY-MM-DD`（或带时间的完整串）→ 当日 0 点的 UTC 毫秒；非法返回 null */
function parseDay(value: string): number | null {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const [year, month, date] = day.split('-').map(Number);
  const ts = Date.UTC(year as number, (month as number) - 1, date as number);
  return Number.isNaN(ts) ? null : ts;
}

/**
 * Date → 本地日历日 `YYYY-MM-DD`（不能用 toISOString，它按 UTC 取值会把当天算成前一天）。
 *
 * 打卡日历页的「今天 / 未来 / 周内 7 天」全靠这个口径，UTC 偏移会让当天在凌晨被算成昨天。
 */
export function toIsoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
