/**
 * 考勤汇总条 / 统计面板的取数
 *
 * 20261030-chenweihua：原型的「工作时长 / 平均每天」是**小时**，
 * 后端 `/attendance/statistics` 只给了天数与累计分钟数，
 * 所以工作时长按打卡记录里「上班签到 → 下班签退」的时长自己算，
 * 平均每天 = 工作时长 ÷ 实到天数。算不出来就显示「—」，不拿天数冒充小时。
 */
import type { AttendanceMonthRecord } from '@/service/api/modules/attendance';

/** 「上班签到」的记录类型（后端 checkInType：'1' 签到 / '2' 签退） */
const CHECK_IN_TYPE = '1';

/** 'HH:mm' → 当天的分钟数 */
function toMinutes(time: string): number | null {
  const parts = time.split(':').map(part => Number(part));
  if (parts.length < 2) return null;
  const hour = parts[0];
  const minute = parts[1];
  if (hour === undefined || minute === undefined) return null;
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;
  return hour * 60 + minute;
}

/** 打卡记录 → 总工作时长（小时） */
export function attendanceWorkHours(records: AttendanceMonthRecord[]): number {
  const checkIns = new Map<string, number>();
  let total = 0;
  records.forEach(record => {
    const minutes = toMinutes(record.checkInTime);
    if (minutes === null) return;
    if (record.checkInType === CHECK_IN_TYPE) {
      checkIns.set(record.checkInDate, minutes);
      return;
    }
    const start = checkIns.get(record.checkInDate);
    if (start === undefined) return;
    const span = minutes - start;
    if (span > 0) total += span;
  });
  return Math.round((total / 60) * 10) / 10;
}

/**
 * 累计分钟 → 小时（整小时不带小数）。
 *
 * 20261104-chenweihua：null / undefined 是**缺数**（这个数根本没算出来）⇒ 显示「—」；
 * 0 是「查过但没有」⇒ 显示「0」。两者混成一个会让「缺数」看起来像「没迟到」。
 */
export function attendanceMinutesToHours(minutes: number | undefined | null): string {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes === 0) return '0';
  return String(Math.round((minutes / 60) * 10) / 10);
}
