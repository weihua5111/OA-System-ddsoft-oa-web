/**
 * cycle.ts · 周次/时间进度/总周数纯函数单测
 *
 * 20261106-chenweihua：三组断言分别对着后端的三处实现写，不是对着前端旧口径写 ——
 * - `CheckinReminderJob.currentWeek`：`days < 0 ? 1 : floor(days/7) + 1`（第一天算第 1 周）；
 * - `HealthChecker.expectedPercent`：`total<=0 → 0`，周次封顶到 `[1,total]` 后 round；
 * - `CycleApplicationService.calcWeekCount`：`ceil((daysBetween+1)/7)`，最短 1 周。
 *
 * 周次口径必须与后端一致：中期干预页把「第几周」喂给后端的 scan 接口，
 * 前端若比后端少算一周，期望进度就低一档，本该被干预的 KR 会漏网。
 */
import { describe, expect, it } from 'vitest';
import {
  calcCurrentWeek,
  calcTimeProgressPercent,
  calcWeekCount,
  clampedCycleWeek,
  cycleTimeProgress,
  toIsoDay
} from '../cycle';

/** 本地日历日构造，避免 `new Date('YYYY-MM-DD')` 被按 UTC 解析而整体偏一天 */
function localDay(day: string, hour = 12, minute = 0): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year as number, (month as number) - 1, date as number, hour, minute);
}

describe('calcCurrentWeek（镜像 CheckinReminderJob.currentWeek）', () => {
  it('周期第一天就是第 1 周，不是第 0 周', () => {
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-01'))).toBe(1);
  });

  it('第 1~7 天为第 1 周，第 8~14 天为第 2 周', () => {
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-07'))).toBe(1);
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-08'))).toBe(2);
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-14'))).toBe(2);
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-15'))).toBe(3);
  });

  it('🔴 按本地日历日取「今天」：凌晨 00:30 算当天、前一天 23:30 不算跨天', () => {
    // 东八区下若按 UTC 取值，01-08 00:30 会被读成 01-07 → 少算一整周
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-08', 0, 30))).toBe(2);
    expect(calcCurrentWeek('2026-01-01', localDay('2026-01-07', 23, 30))).toBe(1);
  });

  it('未来周期返回第 1 周，不返回 0 或负数', () => {
    expect(calcCurrentWeek('2026-03-01', localDay('2026-01-01'))).toBe(1);
  });

  it('起始日缺失或格式非法回落第 1 周（后端 cycleWeek 恒 ≥ 1，打卡才不会因 0 周被拒）', () => {
    expect(calcCurrentWeek(null, localDay('2026-01-10'))).toBe(1);
    expect(calcCurrentWeek(undefined, localDay('2026-01-10'))).toBe(1);
    expect(calcCurrentWeek('', localDay('2026-01-10'))).toBe(1);
    expect(calcCurrentWeek('2026-1-10', localDay('2026-01-20'))).toBe(1);
    expect(calcCurrentWeek('not-a-date', localDay('2026-01-20'))).toBe(1);
  });

  it('跨月的周次不漂移：90 天周期的最后一天是第 13 周', () => {
    expect(calcCurrentWeek('2026-01-01', localDay('2026-03-31'))).toBe(13);
  });

  it('容忍后端可能下发的完整时间戳（只取前 10 位日期）', () => {
    expect(calcCurrentWeek('2026-01-01 09:00:00', localDay('2026-01-22'))).toBe(4);
  });
});

describe('calcTimeProgressPercent（镜像 HealthChecker.expectedPercent）', () => {
  it('整周期按比例取整', () => {
    expect(calcTimeProgressPercent(6, 12)).toBe(50);
    expect(calcTimeProgressPercent(8, 12)).toBe(67);
    expect(calcTimeProgressPercent(12, 12)).toBe(100);
  });

  it('.5 进位与 Java Math.round 同向（1/8 = 12.5 → 13）', () => {
    expect(calcTimeProgressPercent(1, 8)).toBe(13);
  });

  it('🔴 周次封顶到总周数：逾期外推不会出现 >100% 的期望进度', () => {
    expect(calcTimeProgressPercent(20, 12)).toBe(100);
  });

  it('周次 0 或负数封顶到第 1 周：开跑前的时间进度不是 0%', () => {
    expect(calcTimeProgressPercent(0, 12)).toBe(8);
    expect(calcTimeProgressPercent(-5, 12)).toBe(8);
  });

  it('总周数 ≤ 0 返回 0（脏数据不产生除零）', () => {
    expect(calcTimeProgressPercent(3, 0)).toBe(0);
    expect(calcTimeProgressPercent(3, -4)).toBe(0);
  });
});

describe('calcWeekCount（镜像 CycleApplicationService.calcWeekCount）', () => {
  it('含首尾共 90 天 = 13 周；再多 2 天必须报 14 周', () => {
    expect(calcWeekCount('2026-01-01', '2026-03-31')).toBe(13);
    expect(calcWeekCount('2026-01-01', '2026-04-02')).toBe(14);
  });

  it('🔴 单日周期算 1 周而不是 0 周（否则时间进度恒为 0%、打卡永远落在周期外）', () => {
    expect(calcWeekCount('2026-01-01', '2026-01-01')).toBe(1);
  });

  it('结束早于开始 / 日期缺失 / 格式非法返回 null，由表单提示拦下', () => {
    expect(calcWeekCount('2026-01-10', '2026-01-01')).toBeNull();
    expect(calcWeekCount(null, '2026-01-10')).toBeNull();
    expect(calcWeekCount('2026-01-10', undefined)).toBeNull();
    expect(calcWeekCount('', '')).toBeNull();
    expect(calcWeekCount('2026-1-10', '2026-01-20')).toBeNull();
  });

  it('与周次口径自洽：周期内每一天推出来的周次都落在 [1, 总周数]', () => {
    const start = '2026-01-01';
    const total = calcWeekCount(start, '2026-04-02') as number;
    for (let offset = 0; offset <= 92; offset += 1) {
      const week = calcCurrentWeek(start, new Date(2026, 0, 1 + offset, 12));
      expect(week).toBeGreaterThanOrEqual(1);
      expect(week).toBeLessThanOrEqual(total);
    }
  });
});

describe('cycleTimeProgress', () => {
  it('第 15 天落在 12 周周期的第 3 周，时间进度 25%', () => {
    const progress = cycleTimeProgress({ startDate: '2026-01-01', weekCount: 12 }, localDay('2026-01-15'));
    expect(progress).toEqual({ cycleWeek: 3, timeProgress: 25 });
  });

  it('还没开跑的周期：第 1 周、时间进度按第 1 周计（不是 0%）', () => {
    const progress = cycleTimeProgress({ startDate: '2027-01-01', weekCount: 12 }, localDay('2026-01-01'));
    expect(progress).toEqual({ cycleWeek: 1, timeProgress: 8 });
  });

  it('已逾期的周期：周次按真实天数外推，时间进度封顶 100%', () => {
    const progress = cycleTimeProgress({ startDate: '2026-01-01', weekCount: 12 }, localDay('2026-12-01'));
    expect(progress.cycleWeek).toBe(48);
    expect(progress.timeProgress).toBe(100);
  });
});

/**
 * 打卡页与日历页用的是这一组，不是上面那个「外推」版本：
 * `CheckinApplicationService.submit` 拿 KR 自己的周期校验 `cycleWeek <= weekCount`，
 * 前端把逾期周次原样提交必报「打卡周次超出周期范围」，逾期周期就永远打不进卡。
 */
describe('clampedCycleWeek（打卡/日历口径：周次封顶到总周数）', () => {
  it('周期内不封顶：第 15 天仍是第 3 周，时间进度 25%', () => {
    expect(clampedCycleWeek({ startDate: '2026-01-01', weekCount: 12 }, localDay('2026-01-15'))).toEqual({
      cycleWeek: 3,
      totalWeeks: 12,
      timeProgress: 25
    });
  });

  it('🔴 逾期周期封顶到总周数：真实第 48 周提交的是第 12 周', () => {
    expect(clampedCycleWeek({ startDate: '2026-01-01', weekCount: 12 }, localDay('2026-12-01'))).toEqual({
      cycleWeek: 12,
      totalWeeks: 12,
      timeProgress: 100
    });
  });

  it('还没开跑：第 1 周而不是 0 周（后端校验 cycleWeek ≥ 1，0 周会被直接拒）', () => {
    expect(clampedCycleWeek({ startDate: '2027-01-01', weekCount: 12 }, localDay('2026-01-01'))).toEqual({
      cycleWeek: 1,
      totalWeeks: 12,
      timeProgress: 8
    });
  });

  it('脏数据 weekCount=0 按 1 周处理：不出现除零，也不出现 0 周', () => {
    expect(clampedCycleWeek({ startDate: '2026-01-01', weekCount: 0 }, localDay('2026-03-01'))).toEqual({
      cycleWeek: 1,
      totalWeeks: 1,
      timeProgress: 100
    });
  });
});

describe('toIsoDay（本地日历日；日历页的当天/未来/周末判定全靠它）', () => {
  it('一天之内两端都算当天：00:30 与 23:59 都是 15 号', () => {
    expect(toIsoDay(new Date(2026, 0, 15, 0, 30))).toBe('2026-01-15');
    expect(toIsoDay(new Date(2026, 0, 15, 23, 59))).toBe('2026-01-15');
  });

  it('月与日补零：9 月 1 号是 2026-09-01 而不是 2026-9-1（否则日历格对不上后端的日期串）', () => {
    expect(toIsoDay(new Date(2026, 8, 1, 12, 0))).toBe('2026-09-01');
  });

  it('跨月不串：1 月 31 号的下一天是 2 月 1 号', () => {
    const next = new Date(2026, 0, 31, 12, 0);
    next.setDate(next.getDate() + 1);
    expect(toIsoDay(next)).toBe('2026-02-01');
  });
});
