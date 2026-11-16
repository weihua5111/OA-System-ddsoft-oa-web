// src/views/hr/demo/__tests__/seed-attendance.spec.ts
// 20261116-chenweihua：P1 Task 1 种子验收——规模/边界（TC-ATT-02/05）/引用完整性/确定性，
// 期望值全部由 SEED_TODAY 推导，保证任何运行日可复现（与 seed.spec 同口径）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as seed from '../seed';
import * as att from '../seed-attendance';
import { hdb } from '../store';
import { setDemoMode } from '../mode';
import { reloadHrData, resourceOf } from '../source';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn(),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));

const active = seed.seedEmployees.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation');
const activeIds = new Set(active.map(e => e.id));
const annual = att.seedLeaveTypes.find(t => t.annualQuota)!;
const comp = att.seedLeaveTypes.find(t => t.name === '调休')!;

function dayShift(days: number): string {
  const d = new Date(seed.SEED_TODAY);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function monthOf(offset: number): string {
  const d = new Date(
    Date.UTC(Number(seed.SEED_TODAY.slice(0, 4)), Number(seed.SEED_TODAY.slice(5, 7)) - 1 - offset, 1)
  );
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function isRest(date: string): boolean {
  return [0, 6].includes(new Date(date).getUTCDay());
}
function remaining(userId: string): number {
  const b = att.seedLeaveBalances.find(x => x.userId === userId && x.leaveTypeId === annual.id)!;
  return b.quota - b.used - b.frozen;
}

describe('hr attendance seed 规模', () => {
  it('班次 3（标准班 09:00-18:00 午休 12:00-13:00 弹性 30）/ 考勤组 3 / 假期类型 8', () => {
    expect(att.seedShifts.length).toBe(3);
    const std = att.seedShifts.find(s => s.name === '标准班')!;
    expect(std).toMatchObject({
      workStart: '09:00',
      workEnd: '18:00',
      breakStart: '12:00',
      breakEnd: '13:00',
      flexMinutes: 30
    });
    expect(att.seedAttendanceGroups.length).toBe(3);
    expect(att.seedAttendanceGroups.map(g => g.kind).sort()).toEqual(['fixed', 'free', 'scheduled']);
    expect(att.seedLeaveTypes.length).toBe(8);
    expect(att.seedLeaveTypes.map(t => t.name)).toEqual([
      '年假',
      '事假',
      '病假',
      '婚假',
      '产假',
      '陪产假',
      '丧假',
      '调休'
    ]);
    expect(att.seedLeaveTypes.filter(t => t.annualQuota).map(t => t.name)).toEqual(['年假']);
  });
  it('考勤组按部门圈定在职成员：固定班 D4 / 排班制 D10 / 自由工时 D2', () => {
    const byKind = Object.fromEntries(att.seedAttendanceGroups.map(g => [g.kind, g]));
    expect(byKind.fixed.deptIds).toEqual(['D4']);
    expect(byKind.scheduled.deptIds).toEqual(['D10']);
    expect(byKind.free.deptIds).toEqual(['D2']);
    att.seedAttendanceGroups.forEach(g => {
      const expected = active.filter(e => g.deptIds.includes(e.deptId)).map(e => e.id);
      expect([...g.memberIds].sort()).toEqual(expected.sort());
    });
  });
  it('余额 = 在职员工 ×（年假 + 调休），年度取 SEED_TODAY 年，余额不为负', () => {
    expect(att.seedLeaveBalances.length).toBe(active.length * 2);
    active.forEach(e => {
      const rows = att.seedLeaveBalances.filter(b => b.userId === e.id);
      expect(rows.map(b => b.leaveTypeId).sort()).toEqual([annual.id, comp.id].sort());
    });
    att.seedLeaveBalances.forEach(b => {
      expect(b.year).toBe(Number(seed.SEED_TODAY.slice(0, 4)));
      expect(b.quota - b.used - b.frozen).toBeGreaterThanOrEqual(0);
    });
  });
  it('年假按司龄阶梯发放：整月 <12→0 / <120→5 / <240→10 / ≥240→15', () => {
    const monthsOf = (start: string): number => {
      let m =
        (Number(seed.SEED_TODAY.slice(0, 4)) - Number(start.slice(0, 4))) * 12 +
        (Number(seed.SEED_TODAY.slice(5, 7)) - Number(start.slice(5, 7)));
      if (Number(seed.SEED_TODAY.slice(8, 10)) < Number(start.slice(8, 10))) m -= 1;
      return m;
    };
    const tier = (m: number): number => {
      if (m < 12) return 0;
      if (m < 120) return 5;
      if (m < 240) return 10;
      return 15;
    };
    active.forEach(e => {
      const b = att.seedLeaveBalances.find(x => x.userId === e.id && x.leaveTypeId === annual.id)!;
      expect(b.quota).toBe(tier(monthsOf(e.workStartDate)));
    });
  });
  it('排班 = 排班组成员近 30 天工作日，无重复 (userId,date)', () => {
    const scheduled = att.seedAttendanceGroups.find(g => g.kind === 'scheduled')!;
    const members = new Set(scheduled.memberIds);
    const seen = new Set<string>();
    const covered = new Set<string>();
    att.seedSchedules.forEach(s => {
      expect(members.has(s.userId)).toBe(true);
      expect(s.date >= dayShift(-29) && s.date <= seed.SEED_TODAY).toBe(true);
      expect(isRest(s.date)).toBe(false);
      const key = `${s.userId}|${s.date}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      covered.add(s.userId);
    });
    expect(covered.size).toBe(members.size);
  });
  it('打卡 = 近 7 天固定班成员抽样，时刻落在所属日期内', () => {
    const fixed = att.seedAttendanceGroups.find(g => g.kind === 'fixed')!;
    const members = new Set(fixed.memberIds);
    expect(att.seedPunchRecords.length).toBeGreaterThan(0);
    att.seedPunchRecords.forEach(p => {
      expect(members.has(p.userId)).toBe(true);
      const date = p.time.slice(0, 10);
      expect(date >= dayShift(-6) && date <= seed.SEED_TODAY).toBe(true);
      expect(['manual', 'import', 'device']).toContain(p.source);
    });
  });
  it('日汇总 = 当月 1 日至今日 × 在职员工，周末 rest', () => {
    const dayCount = Number(seed.SEED_TODAY.slice(8, 10));
    expect(att.seedAttendanceDaily.length).toBe(active.length * dayCount);
    expect(new Set(att.seedAttendanceDaily.map(d => d.userId))).toEqual(activeIds);
    att.seedAttendanceDaily.forEach(d => {
      expect(d.date >= `${seed.SEED_TODAY.slice(0, 8)}01` && d.date <= seed.SEED_TODAY).toBe(true);
      if (isRest(d.date)) expect(d.status).toBe('rest');
    });
  });
  it('月报 = 近 6 个月 × 在职员工，恰 1 条已锁定', () => {
    expect(att.seedAttendanceMonthly.length).toBe(active.length * 6);
    const months = new Set(att.seedAttendanceMonthly.map(m => m.month));
    expect([...months].sort()).toEqual([0, 1, 2, 3, 4, 5].map(monthOf).sort());
    expect(att.seedAttendanceMonthly.filter(m => m.locked).length).toBe(1);
  });
});

describe('hr attendance seed 边界', () => {
  it('U2 年假余额 0（TC-ATT-05）、U3 余额 5 天', () => {
    expect(remaining('U2')).toBe(0);
    expect(remaining('U3')).toBe(5);
  });
  it('迟到 29/31 分钟打卡各一条（TC-ATT-02，阈值 30 两侧）', () => {
    const at = (hhmm: string) => att.seedPunchRecords.filter(p => p.time === `${dayShift(-1)} ${hhmm}:00`);
    expect(at('09:29').length).toBe(1);
    expect(at('09:31').length).toBe(1);
  });
  it('缺卡边界：U28 昨日只有上班卡无下班卡', () => {
    const rows = att.seedPunchRecords.filter(p => p.userId === 'U28' && p.time.slice(0, 10) === dayShift(-1));
    expect(rows.length).toBe(1);
    expect(rows[0].time.slice(11, 16) < '12:00').toBe(true);
  });
  it('已锁定月报：lockedBy/lockedTime 非空且锁定日不晚于今日', () => {
    const locked = att.seedAttendanceMonthly.find(m => m.locked)!;
    expect(locked.lockedBy).not.toBe('');
    expect(locked.lockedTime.slice(0, 10) <= seed.SEED_TODAY).toBe(true);
    att.seedAttendanceMonthly
      .filter(m => !m.locked)
      .forEach(m => {
        expect(m.lockedBy).toBe('');
        expect(m.lockedTime).toBe('');
      });
  });
});

describe('hr attendance seed 引用完整性', () => {
  it('组/排班/打卡/日汇总的 shiftId、成员、部门均真实存在', () => {
    const shiftIds = new Set(att.seedShifts.map(s => s.id));
    const deptIds = new Set(seed.seedDepts.map(d => d.id));
    att.seedAttendanceGroups.forEach(g => {
      expect(shiftIds.has(g.shiftId)).toBe(true);
      g.deptIds.forEach(id => expect(deptIds.has(id)).toBe(true));
      g.memberIds.forEach(id => expect(activeIds.has(id)).toBe(true));
    });
    att.seedSchedules.forEach(s => expect(shiftIds.has(s.shiftId)).toBe(true));
    att.seedAttendanceDaily.forEach(d => {
      expect(activeIds.has(d.userId)).toBe(true);
      expect(shiftIds.has(d.shiftId)).toBe(true);
    });
    att.seedAttendanceMonthly.forEach(m => expect(activeIds.has(m.userId)).toBe(true));
  });
  it('余额账本可对账：每条余额 grant 合计=quota、deduct 合计=used，balanceId/leaveTypeId 存在', () => {
    const typeIds = new Set(att.seedLeaveTypes.map(t => t.id));
    const balanceIds = new Set(att.seedLeaveBalances.map(b => b.id));
    att.seedLeaveBalances.forEach(b => expect(typeIds.has(b.leaveTypeId)).toBe(true));
    att.seedLeaveBalanceLogs.forEach(l => expect(balanceIds.has(l.balanceId)).toBe(true));
    att.seedLeaveBalances.forEach(b => {
      const logs = att.seedLeaveBalanceLogs.filter(l => l.balanceId === b.id);
      const sum = (kind: string) => logs.filter(l => l.kind === kind).reduce((s, l) => s + l.amount, 0);
      expect(sum('grant')).toBe(b.quota);
      expect(sum('deduct')).toBe(b.used);
    });
  });
  it('假勤单据：userId 真实存在，请假类型仅 leave 单据携带且真实存在', () => {
    const typeIds = new Set(att.seedLeaveTypes.map(t => t.id));
    expect(att.seedAttRequests.length).toBeGreaterThan(0);
    expect(new Set(att.seedAttRequests.map(r => r.kind))).toEqual(
      new Set(['leave', 'businessTrip', 'outing', 'overtime', 'punchFix'])
    );
    att.seedAttRequests.forEach(r => {
      expect(activeIds.has(r.userId)).toBe(true);
      if (r.kind === 'leave') expect(typeIds.has(r.leaveTypeId)).toBe(true);
      else expect(r.leaveTypeId).toBe('');
    });
  });
  it('各集合 id 全局唯一', () => {
    const collections = [
      att.seedShifts,
      att.seedAttendanceGroups,
      att.seedSchedules,
      att.seedPunchRecords,
      att.seedLeaveTypes,
      att.seedLeaveBalances,
      att.seedLeaveBalanceLogs,
      att.seedAttRequests,
      att.seedAttendanceDaily,
      att.seedAttendanceMonthly
    ];
    collections.forEach(rows => {
      const ids = rows.map(r => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });
});

describe('hr attendance seed 确定性', () => {
  it('禁用 Math.random：屏蔽后重新加载模块，全部集合与首次深相等', async () => {
    vi.resetModules();
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('种子生成不得使用 Math.random');
    });
    const again = await import('../seed-attendance');
    spy.mockRestore();
    expect(again.seedShifts).toEqual(att.seedShifts);
    expect(again.seedAttendanceGroups).toEqual(att.seedAttendanceGroups);
    expect(again.seedSchedules).toEqual(att.seedSchedules);
    expect(again.seedPunchRecords).toEqual(att.seedPunchRecords);
    expect(again.seedLeaveTypes).toEqual(att.seedLeaveTypes);
    expect(again.seedLeaveBalances).toEqual(att.seedLeaveBalances);
    expect(again.seedLeaveBalanceLogs).toEqual(att.seedLeaveBalanceLogs);
    expect(again.seedAttRequests).toEqual(att.seedAttRequests);
    expect(again.seedAttendanceDaily).toEqual(att.seedAttendanceDaily);
    expect(again.seedAttendanceMonthly).toEqual(att.seedAttendanceMonthly);
  });
});

describe('hr attendance 演示层扩展（store/source 仅追加）', () => {
  beforeEach(() => {
    setDemoMode(true);
  });
  it('hdb 追加 10 集合并按种子播种；resourceOf 映射到约定资源名', async () => {
    await reloadHrData();
    const pairs: [keyof typeof hdb, string, unknown[]][] = [
      ['shifts', 'shift', att.seedShifts],
      ['attendanceGroups', 'attendanceGroup', att.seedAttendanceGroups],
      ['schedules', 'schedule', att.seedSchedules],
      ['punchRecords', 'punchRecord', att.seedPunchRecords],
      ['leaveTypes', 'leaveType', att.seedLeaveTypes],
      ['leaveBalances', 'leaveBalance', att.seedLeaveBalances],
      ['leaveBalanceLogs', 'leaveBalanceLog', att.seedLeaveBalanceLogs],
      ['attRequests', 'attRequest', att.seedAttRequests],
      ['attendanceDaily', 'attendanceDaily', att.seedAttendanceDaily],
      ['attendanceMonthly', 'attendanceMonthly', att.seedAttendanceMonthly]
    ];
    pairs.forEach(([key, resource, seedRows]) => {
      expect((hdb[key] as unknown[]).length).toBe(seedRows.length);
      expect(resourceOf(hdb[key] as unknown[])).toBe(resource);
    });
  });
  it('演示态 reload：考勤集合被种子整体覆盖（Object.keys(seedMap) 遍历自动生效）', async () => {
    await reloadHrData();
    hdb.shifts = [];
    hdb.attendanceMonthly = [];
    await reloadHrData();
    expect(hdb.shifts.length).toBe(att.seedShifts.length);
    expect(hdb.attendanceMonthly.length).toBe(att.seedAttendanceMonthly.length);
  });
});
