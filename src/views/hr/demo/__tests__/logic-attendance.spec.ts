// src/views/hr/demo/__tests__/logic-attendance.spec.ts
// 20261116-chenweihua：全部用例锚定固定基准日 2026-11-16（周一），不依赖运行时钟——
// 考勤规则对「今天」敏感，用运行日会让周末/节假日用例随运行日漂移（R45 同根因）。
import { describe, expect, it } from 'vitest';
import type { HrAttendanceDaily, HrLeaveBalance, HrShift } from '@/types/api/hr/attendance';
import {
  aggregateDaily,
  annualQuotaBySeniority,
  deductBalance,
  judgePunch,
  leaveHours,
  monthlyKey,
  overtimeConvert,
  settleAnnual
} from '../logic-attendance';

// 与 seed-attendance SH1/SH2 同构（标准班弹性 30/早晚班无弹性阈值 10），
// 不 import 种子：规则层用例与种子数据解耦，种子改动不应击穿规则口径。
const standard: HrShift = {
  id: 'SH1',
  name: '标准班',
  workStart: '09:00',
  workEnd: '18:00',
  flexMinutes: 30,
  breakStart: '12:00',
  breakEnd: '13:00',
  lateThreshold: 30,
  earlyThreshold: 30
};
const earlyShift: HrShift = {
  id: 'SH2',
  name: '早班',
  workStart: '07:00',
  workEnd: '16:00',
  flexMinutes: 0,
  breakStart: '11:30',
  breakEnd: '12:30',
  lateThreshold: 10,
  earlyThreshold: 10
};
const MON = '2026-11-16';

describe('judgePunch 弹性迟到/早退判定（TC-ATT-02）', () => {
  it('弹性 30 分钟：晚到 29 不算迟到、31 算（迟到分钟按上班时刻起算全量）', () => {
    expect(judgePunch(standard, '09:29', MON)).toEqual({ late: 0, early: 0 });
    expect(judgePunch(standard, '09:31', MON)).toEqual({ late: 31, early: 0 });
  });
  it('恰好压弹性边界 30 分钟不算迟到（阈值含等号）', () => {
    expect(judgePunch(standard, '09:30', MON)).toEqual({ late: 0, early: 0 });
  });
  it('准点与早到不产生迟到/早退', () => {
    expect(judgePunch(standard, '09:00', MON)).toEqual({ late: 0, early: 0 });
    expect(judgePunch(standard, '08:55', MON)).toEqual({ late: 0, early: 0 });
  });
  it('早退按 earlyThreshold：早走 31 分记 31、恰好 30 分不记、晚走不记', () => {
    expect(judgePunch(standard, '17:29', MON)).toEqual({ late: 0, early: 31 });
    expect(judgePunch(standard, '17:30', MON)).toEqual({ late: 0, early: 0 });
    expect(judgePunch(standard, '18:05', MON)).toEqual({ late: 0, early: 0 });
  });
  it('单卡按班次中点区分上/下班：上班卡不产生早退、下班卡不产生迟到', () => {
    expect(judgePunch(standard, '09:31', MON).early).toBe(0);
    expect(judgePunch(standard, '17:29', MON).late).toBe(0);
  });
  it('无弹性班次以 lateThreshold 为判定边界（早班 10 分含等号）', () => {
    expect(judgePunch(earlyShift, '07:10', MON)).toEqual({ late: 0, early: 0 });
    expect(judgePunch(earlyShift, '07:11', MON)).toEqual({ late: 11, early: 0 });
    expect(judgePunch(earlyShift, '15:49', MON)).toEqual({ late: 0, early: 11 });
    expect(judgePunch(earlyShift, '15:50', MON)).toEqual({ late: 0, early: 0 });
  });
  it('兼容完整打卡时间串 YYYY-MM-DD HH:mm:ss（种子/导入同格式）', () => {
    expect(judgePunch(standard, `${MON} 09:31:00`, MON)).toEqual({ late: 31, early: 0 });
    expect(judgePunch(standard, `${MON} 18:05:00`, MON)).toEqual({ late: 0, early: 0 });
  });
});

describe('leaveHours 请假时长（TC-ATT-04：扣休息时段/周末/节假日）', () => {
  it('整日 09:00-18:00 扣午休 1h = 8h', () => {
    expect(leaveHours(`${MON} 09:00:00`, `${MON} 18:00:00`, standard, [])).toBe(8);
  });
  it('跨休息时段只扣重叠部分：11:00-14:00 = 3h 窗口 − 1h 午休 = 2h', () => {
    expect(leaveHours(`${MON} 11:00:00`, `${MON} 14:00:00`, standard, [])).toBe(2);
  });
  it('上午半天 09:00-12:00 = 3h；不足 1h 按小时小数返回（20 分钟≈0.33）', () => {
    expect(leaveHours(`${MON} 09:00:00`, `${MON} 12:00:00`, standard, [])).toBe(3);
    expect(leaveHours(`${MON} 10:00:00`, `${MON} 10:20:00`, standard, [])).toBe(0.33);
  });
  it('周末不计时长：周六→周日整段为 0', () => {
    expect(leaveHours('2026-11-14 09:00:00', '2026-11-15 18:00:00', standard, [])).toBe(0);
  });
  it('跨周末只数工作日：周五 09:00 → 周一 18:00 = 16h', () => {
    expect(leaveHours('2026-11-13 09:00:00', `${MON} 18:00:00`, standard, [])).toBe(16);
  });
  it('holidays 入参剔除节假日：周一列入节假日则当日 0、跨段只剩周五 8h', () => {
    expect(leaveHours(`${MON} 09:00:00`, `${MON} 18:00:00`, standard, [MON])).toBe(0);
    expect(leaveHours('2026-11-13 09:00:00', `${MON} 18:00:00`, standard, [MON])).toBe(8);
  });
  it('跨日分段各扣本班次窗口：周一 14:00 → 周二 11:00 = 4 + 2 = 6h', () => {
    expect(leaveHours(`${MON} 14:00:00`, '2026-11-17 11:00:00', standard, [])).toBe(6);
  });
  it('早班不同休息时段同口径：07:00-16:00 扣 11:30-12:30 = 8h', () => {
    expect(leaveHours(`${MON} 07:00:00`, `${MON} 16:00:00`, earlyShift, [])).toBe(8);
  });
  it('止早于起返回 0（防御倒挂区间）', () => {
    expect(leaveHours(`${MON} 18:00:00`, `${MON} 09:00:00`, standard, [])).toBe(0);
  });
});

describe('overtimeConvert 加班折算（TC-ATT-07：1.5/2 或调休/3）', () => {
  it('工作日 2h → 1.5 倍计薪 3h，无调休', () => {
    expect(overtimeConvert(2, 'workday', false)).toEqual({ payHours: 3, compHours: 0 });
  });
  it('休息日 8h → 2 倍计薪 16h；选择调休则按实际时长 1:1 计 8h、不计薪', () => {
    expect(overtimeConvert(8, 'restday', false)).toEqual({ payHours: 16, compHours: 0 });
    expect(overtimeConvert(8, 'restday', true)).toEqual({ payHours: 0, compHours: 8 });
  });
  it('法定假 3h → 3 倍计薪 9h；法定假不得以调休替代（toComp 被忽略）', () => {
    expect(overtimeConvert(3, 'holiday', false)).toEqual({ payHours: 9, compHours: 0 });
    expect(overtimeConvert(3, 'holiday', true)).toEqual({ payHours: 9, compHours: 0 });
  });
  it('工作日调休开关不生效（调休仅休息日可选）', () => {
    expect(overtimeConvert(2, 'workday', true)).toEqual({ payHours: 3, compHours: 0 });
  });
  it('零/负时长按 0 处理', () => {
    expect(overtimeConvert(0, 'restday', true)).toEqual({ payHours: 0, compHours: 0 });
    expect(overtimeConvert(-2, 'workday', false)).toEqual({ payHours: 0, compHours: 0 });
  });
});

describe('annualQuotaBySeniority 年假司龄阶梯（TC-ATT-11）', () => {
  it('累计工作 <1 年不发放（含 0 与负数防御）', () => {
    expect(annualQuotaBySeniority(0)).toBe(0);
    expect(annualQuotaBySeniority(0.99)).toBe(0);
    expect(annualQuotaBySeniority(-1)).toBe(0);
  });
  it('1≤y<10 → 5 天（边界 1 与 9.99）', () => {
    expect(annualQuotaBySeniority(1)).toBe(5);
    expect(annualQuotaBySeniority(9.99)).toBe(5);
  });
  it('10≤y<20 → 10 天（边界 10 与 19.99）', () => {
    expect(annualQuotaBySeniority(10)).toBe(10);
    expect(annualQuotaBySeniority(19.99)).toBe(10);
  });
  it('≥20 → 15 天（边界 20）', () => {
    expect(annualQuotaBySeniority(20)).toBe(15);
    expect(annualQuotaBySeniority(35)).toBe(15);
  });
});

function balanceOf(patch: Partial<HrLeaveBalance>): HrLeaveBalance {
  return { id: 'LB1', userId: 'U3', leaveTypeId: 'LT1', year: 2026, quota: 5, used: 0, frozen: 0, ...patch };
}

describe('deductBalance 余额校验（TC-ATT-05：5 天成功/5.5 天拒绝）', () => {
  it('余额 5 天请 5 天（40h）成功；5.5 天（44h）拒绝并提示余额不足', () => {
    expect(deductBalance(balanceOf({}), 40).ok).toBe(true);
    const rejected = deductBalance(balanceOf({}), 44);
    expect(rejected.ok).toBe(false);
    expect(rejected.msg).toContain('余额不足');
  });
  it('余额口径 = quota − used − frozen：冻结中同样占用额度', () => {
    const b = balanceOf({ used: 1, frozen: 1 });
    expect(deductBalance(b, 24).ok).toBe(true);
    expect(deductBalance(b, 24.5).ok).toBe(false);
  });
  it('余额 0（U2 边界）任何正时长都拒绝', () => {
    expect(deductBalance(balanceOf({ quota: 0 }), 1).ok).toBe(false);
  });
  it('非正时长拒绝（防御 0/负数提交）', () => {
    expect(deductBalance(balanceOf({}), 0).ok).toBe(false);
    expect(deductBalance(balanceOf({}), -8).ok).toBe(false);
  });
  it('纯函数不改入参（冻结对象上调用不抛错、字段原值）', () => {
    const b = Object.freeze(balanceOf({ used: 1 }));
    const before = JSON.stringify(b);
    deductBalance(b, 40);
    deductBalance(b, 999);
    expect(JSON.stringify(b)).toBe(before);
  });
});

describe('settleAnnual 离职年假折算（TC-ATT-12：按当年已过天数/365，向下取整半天）', () => {
  it('quota10 used2 至 2026-11-16（第 320 天）：10×320/365−2≈6.77 → 6.5', () => {
    expect(settleAnnual(balanceOf({ quota: 10, used: 2 }), MON)).toBe(6.5);
  });
  it('年末离职折算满额：quota5 至 12-31（365 天）→ 5', () => {
    expect(settleAnnual(balanceOf({ quota: 5 }), '2026-12-31')).toBe(5);
  });
  it('恰为半天整数倍时不缩水：quota10 used0.5 至 03-14（73 天）= 2−0.5 = 1.5', () => {
    expect(settleAnnual(balanceOf({ quota: 10, used: 0.5 }), '2026-03-14')).toBe(1.5);
  });
  it('年初离职不足半天 → 0；已用超折算额不倒扣（多休不扣回，钳到 0）', () => {
    expect(settleAnnual(balanceOf({ quota: 5 }), '2026-01-01')).toBe(0);
    expect(settleAnnual(balanceOf({ quota: 5, used: 5 }), '2026-03-14')).toBe(0);
  });
  it('纯函数不改入参', () => {
    const b = Object.freeze(balanceOf({ quota: 10, used: 2 }));
    const before = JSON.stringify(b);
    settleAnnual(b, MON);
    expect(JSON.stringify(b)).toBe(before);
  });
});

function dailyOf(patch: Partial<HrAttendanceDaily>): HrAttendanceDaily {
  return {
    id: 'AD1',
    userId: 'U1',
    date: MON,
    shiftId: 'SH1',
    status: 'normal',
    workHours: 8,
    lateMinutes: 0,
    earlyMinutes: 0,
    ...patch
  };
}

describe('aggregateDaily 月报聚合（FR-ATT-08）', () => {
  it('全状态混合：应出勤剔除休息日，实出勤按工时/8，请假时长=8−当日工时', () => {
    const rows = [
      dailyOf({ id: 'A1' }),
      dailyOf({ id: 'A2' }),
      dailyOf({ id: 'A3', status: 'late', lateMinutes: 12 }),
      dailyOf({ id: 'A4', status: 'early', earlyMinutes: 15 }),
      dailyOf({ id: 'A5', status: 'absent', workHours: 0 }),
      dailyOf({ id: 'A6', status: 'missing', workHours: 0 }),
      dailyOf({ id: 'A7', status: 'leave', workHours: 0 }),
      dailyOf({ id: 'A8', status: 'leave', workHours: 4 }),
      dailyOf({ id: 'A9', status: 'rest', workHours: 0, date: '2026-11-15' })
    ];
    expect(aggregateDaily(rows)).toEqual({
      shouldDays: 8,
      actualDays: 4.5,
      lateCount: 1,
      earlyCount: 1,
      absentCount: 1,
      leaveHours: 12,
      overtimeHours: 0
    });
  });
  it('缺卡不算旷工（missing 与 absent 分开计数）', () => {
    const agg = aggregateDaily([dailyOf({ status: 'missing', workHours: 0 })]);
    expect(agg.absentCount).toBe(0);
    expect(agg.shouldDays).toBe(1);
    expect(agg.actualDays).toBe(0);
  });
  it('空集合全 0（新月无日汇总行）', () => {
    expect(aggregateDaily([])).toEqual({
      shouldDays: 0,
      actualDays: 0,
      lateCount: 0,
      earlyCount: 0,
      absentCount: 0,
      leaveHours: 0,
      overtimeHours: 0
    });
  });
  it('纯函数不改入参行', () => {
    const rows = [Object.freeze(dailyOf({ status: 'leave', workHours: 4 }))];
    const before = JSON.stringify(rows);
    aggregateDaily(rows);
    expect(JSON.stringify(rows)).toBe(before);
  });
});

describe('monthlyKey 月报唯一键', () => {
  it('人×月拼接，不同人/不同月不碰撞', () => {
    expect(monthlyKey('U1', '2026-11')).toBe('U1|2026-11');
    expect(monthlyKey('U1', '2026-11')).not.toBe(monthlyKey('U2', '2026-11'));
    expect(monthlyKey('U1', '2026-11')).not.toBe(monthlyKey('U1', '2026-12'));
  });
});
