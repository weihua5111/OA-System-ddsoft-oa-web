// src/views/hr/demo/__tests__/recalc-daily.spec.ts
// 20261116-chenweihua：日汇总重算引擎单测（P1 Task 9，FR-ATT-04/09 / TC-ATT-01/08/09）：
// T2 交接中点反例（09:00+13:00 → late=0/early=300，不得误判迟到 240）；首卡晚于中点的对称修正；
// 迟到阈值 29/31（TC-ATT-02 经引擎复验）；单卡缺卡/无卡旷工/周末休息；已生效请假/出差/外出覆盖
// （整日/半天，未生效不覆盖）；补卡生效→重算闭环（TC-ATT-08）；请假生效多日覆盖触发；
// 幂等替换保留行 id；月报锁定跳过（TC-ATT-09）；排班/组班次解析；幽灵员工/后台态零写入。
// 基准日相对种子年度构造（attendance-effects.spec.ts 同口径）：6 月第一个周一 MON，星期确定。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hrList } from '@/service/api/hr';
import { hrRecalcDaily } from '@/service/api/hr-actions';
import type { HrAttRequest, HrAttendanceDaily } from '@/types/api/hr/attendance';
import { effectAttRequest, recalcDaily } from '../attendance-effects';
import { hdb, nextId } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode } from '../mode';
import { SEED_TODAY } from '../seed';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：日汇总重算专用端点替身
vi.mock('@/service/api/hr-actions', () => ({
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined)
}));
// T10 起 attendance-effects 引 core/perms（月报锁定/刷新守卫），模块级 useAuth→auth store→@/router
// 链须截断（hr-effects.spec.ts 先例）；演示态鉴权走角色集，hasAuth 不参与。
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

const YEAR = Number(SEED_TODAY.slice(0, 4));
function shiftFrom(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const ANCHOR = `${YEAR}-06-01`;
const MON = shiftFrom(ANCHOR, (1 - new Date(`${ANCHOR}T00:00:00Z`).getUTCDay() + 7) % 7);
const TUE = shiftFrom(MON, 1);
const SAT = shiftFrom(MON, -2);

function punch(userId: string, time: string): void {
  hdb.punchRecords.push({ id: nextId('PR'), userId, time, source: 'device', remark: '' });
}
function dailyOf(userId: string, date: string): HrAttendanceDaily | undefined {
  return hdb.attendanceDaily.find(r => r.userId === userId && r.date === date);
}
function mkDoc(patch: Partial<HrAttRequest> = {}): HrAttRequest {
  const doc: HrAttRequest = {
    id: nextId('AR'),
    status: 'effected',
    processInstanceId: '',
    approvedBy: 'HR',
    approvedTime: MON,
    approvalComment: '',
    createBy: 'HR',
    createTime: MON,
    kind: 'leave',
    userId: 'U3',
    leaveTypeId: 'LT2',
    startTime: `${MON} 09:00:00`,
    endTime: `${MON} 18:00:00`,
    hours: 8,
    reason: '家中有事',
    agentId: '',
    overtimeRate: 0,
    compensatory: false,
    attachments: [],
    ...patch
  };
  hdb.attRequests.push(doc);
  return doc;
}

beforeEach(async () => {
  setDemoMode(true);
  await reloadHrData();
});

describe('recalcDaily 首末卡判定（T2 交接反例修正）', () => {
  it('中点反例：标准班 09:00+13:00 → late=0/early=300，不得误判迟到 240', async () => {
    punch('U3', `${MON} 09:00:00`);
    punch('U3', `${MON} 13:00:00`);
    const row = await recalcDaily('U3', MON);
    expect(row).toBeTruthy();
    expect(row!.lateMinutes).toBe(0);
    expect(row!.earlyMinutes).toBe(300);
    expect(row!.status).toBe('early');
    // 工时取标准班次窗口小时（种子/aggregateDaily 冻结口径：早退另计分钟列，不减工时）
    expect(row!.workHours).toBe(8);
  });
  it('迟到阈值（TC-ATT-02）：09:29+18:05 不算迟到；09:31+18:10 迟到 31 分', async () => {
    punch('U3', `${MON} 09:29:00`);
    punch('U3', `${MON} 18:05:00`);
    const ok = await recalcDaily('U3', MON);
    expect(ok!.lateMinutes).toBe(0);
    expect(ok!.status).toBe('normal');
    expect(ok!.workHours).toBe(8);
    punch('U1', `${MON} 09:31:00`);
    punch('U1', `${MON} 18:10:00`);
    const late = await recalcDaily('U1', MON);
    expect(late!.lateMinutes).toBe(31);
    expect(late!.status).toBe('late');
    expect(late!.workHours).toBe(8);
  });
  it('首卡晚于中点对称修正：14:00+15:00 → late=300/early=180，状态取迟到', async () => {
    punch('U3', `${MON} 14:00:00`);
    punch('U3', `${MON} 15:00:00`);
    const row = await recalcDaily('U3', MON);
    expect(row!.lateMinutes).toBe(300);
    expect(row!.earlyMinutes).toBe(180);
    expect(row!.status).toBe('late');
  });
  it('迟到早退并存：09:31+17:00 → 状态取迟到，分钟列两者都保留', async () => {
    punch('U3', `${MON} 09:31:00`);
    punch('U3', `${MON} 17:00:00`);
    const row = await recalcDaily('U3', MON);
    expect(row!.lateMinutes).toBe(31);
    expect(row!.earlyMinutes).toBe(60);
    expect(row!.status).toBe('late');
  });
  it('同时刻重复卡去重（T9 审查 Minor-3）：两条 09:00 不得配成首末卡误判早退，仍单卡 missing', async () => {
    punch('U3', `${MON} 09:00:00`);
    punch('U3', `${MON} 09:00:00`);
    const row = await recalcDaily('U3', MON);
    expect(row!.status).toBe('missing');
    expect(row!.earlyMinutes).toBe(0);
    expect(row!.workHours).toBe(0);
    // 首末时刻各重复一条 → 去重后正常配对 normal
    punch('U3', `${MON} 18:00:00`);
    punch('U3', `${MON} 18:00:00`);
    const paired = await recalcDaily('U3', MON);
    expect(paired!.status).toBe('normal');
    expect(paired!.workHours).toBe(8);
  });
  it('单卡日按中点分上/下班：09:31 单卡缺卡迟到 31；15:00 单卡缺卡早退 180', async () => {
    punch('U3', `${MON} 09:31:00`);
    const morning = await recalcDaily('U3', MON);
    expect(morning!.status).toBe('missing');
    expect(morning!.lateMinutes).toBe(31);
    expect(morning!.earlyMinutes).toBe(0);
    expect(morning!.workHours).toBe(0);
    punch('U1', `${MON} 15:00:00`);
    const afternoon = await recalcDaily('U1', MON);
    expect(afternoon!.status).toBe('missing');
    expect(afternoon!.lateMinutes).toBe(0);
    expect(afternoon!.earlyMinutes).toBe(180);
  });
});

describe('recalcDaily 缺卡/旷工/休息与班次解析', () => {
  it('无卡无请假 → absent，工时 0', async () => {
    const row = await recalcDaily('U1', MON);
    expect(row!.status).toBe('absent');
    expect(row!.workHours).toBe(0);
    expect(row!.lateMinutes).toBe(0);
    expect(row!.earlyMinutes).toBe(0);
  });
  it('周末 → rest（有卡也不判迟到早退），工时 0', async () => {
    punch('U3', `${SAT} 10:00:00`);
    const row = await recalcDaily('U3', SAT);
    expect(row!.status).toBe('rest');
    expect(row!.workHours).toBe(0);
    expect(row!.lateMinutes).toBe(0);
  });
  it('班次解析：排班成员取排班行班次，固定班成员取组班次 SH1', async () => {
    const sch = hdb.schedules[0];
    const scheduled = await recalcDaily(sch.userId, sch.date);
    expect(scheduled!.shiftId).toBe(sch.shiftId);
    const fixed = hdb.attendanceGroups.find(g => g.kind === 'fixed')!;
    const fixedRow = await recalcDaily(fixed.memberIds[0], MON);
    expect(fixedRow!.shiftId).toBe('SH1');
  });
  it('幽灵员工不写入；后台态走后端重算端点并回填（B4-T2）', async () => {
    const before = hdb.attendanceDaily.length;
    expect(await recalcDaily('GHOST', MON)).toBeNull();
    expect(hdb.attendanceDaily).toHaveLength(before);
    setDemoMode(false);
    const serverRow = {
      id: 'AD9',
      userId: 'U3',
      date: MON,
      shiftId: 'S1',
      status: 'normal',
      workHours: 8,
      lateMinutes: 0,
      earlyMinutes: 0
    };
    vi.mocked(hrRecalcDaily).mockResolvedValueOnce(serverRow);
    vi.mocked(hrList).mockResolvedValueOnce([serverRow]);
    const row = await recalcDaily('U3', MON);
    expect(hrRecalcDaily).toHaveBeenCalledWith('U3', MON);
    expect(row?.id).toBe('AD9'); // 回填真源行，非本地推导
    expect(hdb.attendanceDaily).toEqual([serverRow]);
    vi.mocked(hrList).mockReset().mockResolvedValue([]);
  });
});

describe('recalcDaily 请假/出差覆盖与生效触发（TC-ATT-01/08）', () => {
  it('已生效整日请假覆盖 → status=leave 工时 0，优先于打卡判定', async () => {
    punch('U3', `${MON} 09:31:00`);
    punch('U3', `${MON} 18:10:00`);
    mkDoc();
    const row = await recalcDaily('U3', MON);
    expect(row!.status).toBe('leave');
    expect(row!.workHours).toBe(0);
  });
  it('半天请假覆盖按实际交集：09:00~13:00 覆盖 3h → 工时 5（最小单位取整是余额扣减口径）', async () => {
    mkDoc({ endTime: `${MON} 13:00:00`, hours: 4 });
    const row = await recalcDaily('U3', MON);
    expect(row!.status).toBe('leave');
    expect(row!.workHours).toBe(5);
  });
  it('重叠单据覆盖合并区间（T9 审查 I1）：半天假 09-13 + 外出 09-12 → 覆盖 3h 工时 5，不重复累计', async () => {
    mkDoc({ endTime: `${MON} 13:00:00`, hours: 4 });
    mkDoc({ kind: 'outing', leaveTypeId: '', endTime: `${MON} 12:00:00`, hours: 3 });
    const row = await recalcDaily('U3', MON);
    expect(row!.status).toBe('leave');
    // 逐单累加会得 3+3=6h（工时 2）；并集 09:00~13:00 扣午休 = 3h → 工时 5
    expect(row!.workHours).toBe(5);
  });
  it('相邻不重叠单据不得过度合并：假 09-12 + 外出 14-18 → 覆盖 7h 工时 1', async () => {
    mkDoc({ endTime: `${MON} 12:00:00`, hours: 3 });
    mkDoc({ kind: 'outing', leaveTypeId: '', startTime: `${MON} 14:00:00`, hours: 4 });
    const row = await recalcDaily('U3', MON);
    expect(row!.status).toBe('leave');
    expect(row!.workHours).toBe(1);
  });
  it('出差/外出生效同样覆盖；未生效（approved）单据不覆盖', async () => {
    mkDoc({ kind: 'businessTrip', leaveTypeId: '' });
    expect((await recalcDaily('U3', MON))!.status).toBe('leave');
    mkDoc({ kind: 'outing', leaveTypeId: '', userId: 'U1' });
    expect((await recalcDaily('U1', MON))!.status).toBe('leave');
    mkDoc({ userId: 'U2', status: 'approved' });
    expect((await recalcDaily('U2', MON))!.status).toBe('absent');
  });
  it('补卡重算闭环（TC-ATT-08）：单卡 missing → 补卡生效 → normal，替换保留行 id', async () => {
    punch('U3', `${MON} 09:00:00`);
    const before = await recalcDaily('U3', MON);
    expect(before!.status).toBe('missing');
    const doc = mkDoc({
      kind: 'punchFix',
      leaveTypeId: '',
      status: 'approved',
      startTime: `${MON} 18:00:00`,
      endTime: `${MON} 18:00:00`,
      hours: 0,
      reason: '忘打卡'
    });
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    await Promise.resolve();
    const after = dailyOf('U3', MON)!;
    expect(after.status).toBe('normal');
    expect(after.workHours).toBe(8);
    expect(after.id).toBe(before!.id);
    expect(hdb.attendanceDaily.filter(x => x.userId === 'U3' && x.date === MON)).toHaveLength(1);
    expect(hdb.punchRecords.some(p => p.userId === 'U3' && p.time === `${MON} 18:00:00` && p.source === 'manual')).toBe(
      true
    );
  });
  it('请假生效触发多日覆盖：周一~周二整日假 → 两日均 leave', async () => {
    const doc = mkDoc({ status: 'approved', endTime: `${TUE} 18:00:00`, hours: 16 });
    expect(effectAttRequest(doc).ok).toBe(true);
    await Promise.resolve();
    expect(dailyOf('U3', MON)!.status).toBe('leave');
    expect(dailyOf('U3', TUE)!.status).toBe('leave');
    expect(dailyOf('U3', MON)!.workHours).toBe(0);
  });
  it('出差生效触发覆盖（非请假 kind 同样接管）', async () => {
    const doc = mkDoc({ kind: 'businessTrip', leaveTypeId: '', status: 'approved' });
    expect(effectAttRequest(doc).ok).toBe(true);
    await Promise.resolve();
    expect(dailyOf('U3', MON)!.status).toBe('leave');
  });
});

describe('recalcDaily 幂等与月报锁定（TC-ATT-09）', () => {
  it('幂等：重复重算替换该人该日单行，保留既有行 id 并刷新字段', async () => {
    hdb.attendanceDaily.push({
      id: 'AD-KEEP',
      userId: 'U3',
      date: MON,
      shiftId: 'SH1',
      status: 'normal',
      workHours: 8,
      lateMinutes: 0,
      earlyMinutes: 0
    });
    const first = await recalcDaily('U3', MON);
    expect(first!.id).toBe('AD-KEEP');
    expect(first!.status).toBe('absent');
    punch('U3', `${MON} 09:00:00`);
    punch('U3', `${MON} 18:00:00`);
    const second = await recalcDaily('U3', MON);
    expect(second!.id).toBe('AD-KEEP');
    expect(second!.status).toBe('normal');
    expect(hdb.attendanceDaily.filter(r => r.userId === 'U3' && r.date === MON)).toHaveLength(1);
  });
  it('月报已锁定 → 跳过重算零写入（锁定后日数据不得变动，T10 聚合口径）', async () => {
    hdb.attendanceMonthly.push({
      id: nextId('AM'),
      userId: 'U3',
      month: MON.slice(0, 7),
      shouldDays: 20,
      actualDays: 20,
      lateCount: 0,
      earlyCount: 0,
      absentCount: 0,
      leaveHours: 0,
      overtimeHours: 0,
      locked: true,
      lockedBy: 'HR',
      lockedTime: `${MON} 10:00:00`
    });
    const before = hdb.attendanceDaily.length;
    expect(await recalcDaily('U3', MON)).toBeNull();
    expect(hdb.attendanceDaily).toHaveLength(before);
    expect(dailyOf('U3', MON)).toBeUndefined();
    // 他人同月不受影响
    expect((await recalcDaily('U1', MON))!.status).toBe('absent');
  });
});
