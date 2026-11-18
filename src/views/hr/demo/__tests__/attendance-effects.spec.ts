// src/views/hr/demo/__tests__/attendance-effects.spec.ts
// 20261116-chenweihua：假勤单据生效联动单测（P1 Task 8，FR-ATT-07 / TC-ATT-04/05/06/07）：
// 时长自动（leaveHours 扣休息/周末 + 最小单位取整 / 加班原始时长）；请假提交冻结（freeze 流水）→
// 生效扣减（deduct+unfreeze 流水）；余额不足拒绝提交（TC-ATT-05）；冻结占用额度使第二笔在途被拒
// （TC-ATT-06 演示态顺序执行口径，后端乐观锁）；驳回/撤销解冻幂等（账本净额对账）；
// 加班折算 1.5/2/3 + 休息日调休 grant 入账 + 法定假 compensatory 强制 false；补卡写 manual 打卡；
// effectAttRequest 幂等短路 + 状态门；单据模型校验（datetime 格式/事由/证明材料）。
// T10 追加（FR-ATT-08 / TC-ATT-09/10/12）：月报聚合 refreshMonthly（加班 payHours 回填/锁定跳过/
// upsert 保 id）、lockMonthly/unlockMonthly（ATT_LOCK 守卫+留痕+幂等+后台 syncFailed 判定）、
// 锁定→补卡→重算跳过→解锁刷新全-loop、离职结算联动 settleAnnualOnLeave（settle 流水+quota 收敛）。
// vi.mock 置于 import 之后（vitest 自动提升，与 onboarding-effect.spec.ts 同口径）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrUpdate } from '@/service/api/hr';
import { hrLockMonthly, hrRefreshMonthly } from '@/service/api/hr-actions';
import type { HrAttRequest, HrAttendanceDaily } from '@/types/api/hr/attendance';
import {
  balanceOf,
  dayKindOf,
  effectAttRequest,
  freezeLeave,
  lockMonthly,
  normalizeDatetime,
  overtimeRateOf,
  recalcDaily,
  refreshMonthly,
  requestHours,
  requestModelError,
  shiftOfUser,
  unfreezeLeave,
  unlockMonthly
} from '../attendance-effects';
import { effectOffboarding } from '../hr-effects';
import { settleAnnual } from '../logic-attendance';
import { hdb, localTimestamp, nextId } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode, setDemoRole } from '../mode';
import { SEED_TODAY } from '../seed';
import { seedAttRequests } from '../seed-attendance';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：月报刷新/锁定/解锁专用端点替身
vi.mock('@/service/api/hr-actions', () => ({
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null)
}));
// T10 起 attendance-effects 引 core/perms（锁定/刷新守卫），模块级 useAuth→auth store→@/router
// 链须截断（hr-effects.spec.ts 先例）；演示态鉴权走角色集，后台态用例以 authMock.allow 放行。
const authMock = vi.hoisted(() => ({ allow: false }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => authMock.allow }) }));

// 基准日相对种子年度构造（余额年度=SEED_TODAY 年，固定 2026 会在跨年运行时失配）：
// 取种子年 6 月 1 日起的第一个周一为 MON（避开年初跨年周），周六=MON-2，星期确定不受运行日影响。
const YEAR = Number(SEED_TODAY.slice(0, 4));
function shiftFrom(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const ANCHOR = `${YEAR}-06-01`;
const MON = shiftFrom(ANCHOR, (1 - new Date(`${ANCHOR}T00:00:00Z`).getUTCDay() + 7) % 7);
const SAT = shiftFrom(MON, -2);
const FRI = shiftFrom(MON, 4);
function mkDoc(patch: Partial<HrAttRequest> = {}): HrAttRequest {
  const doc: HrAttRequest = {
    id: nextId('AR'),
    status: 'draft',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: MON,
    kind: 'leave',
    userId: 'U3',
    leaveTypeId: 'LT1',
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
function logsOf(docId: string, kind: string) {
  return hdb.leaveBalanceLogs.filter(l => l.sourceDoc === docId && l.kind === kind);
}

beforeEach(async () => {
  setDemoMode(true);
  await reloadHrData();
});
// T10 越权用例改角色后必须复位（hr-effects.spec.ts 先例），避免污染同文件后续用例。
afterEach(() => {
  setDemoRole('hrAdmin');
  authMock.allow = false;
});

describe('时长自动计算（TC-ATT-04）', () => {
  it('请假整日扣午休=8h；跨午休只扣重叠；周末 0；倒挂 0', () => {
    expect(requestHours(mkDoc())).toBe(8);
    expect(requestHours(mkDoc({ leaveTypeId: 'LT2', startTime: `${MON} 11:00:00`, endTime: `${MON} 14:00:00` }))).toBe(
      2
    );
    expect(requestHours(mkDoc({ startTime: `${SAT} 09:00:00`, endTime: `${SAT} 18:00:00` }))).toBe(0);
    expect(requestHours(mkDoc({ startTime: `${MON} 18:00:00`, endTime: `${MON} 09:00:00` }))).toBe(0);
  });
  it('最小单位取整：hour 类型 20 分钟进 1h；halfDay 类型 3h 进半天 4h', () => {
    expect(requestHours(mkDoc({ leaveTypeId: 'LT2', startTime: `${MON} 10:00:00`, endTime: `${MON} 10:20:00` }))).toBe(
      1
    );
    expect(requestHours(mkDoc({ startTime: `${MON} 09:00:00`, endTime: `${MON} 12:00:00` }))).toBe(4);
  });
  it('加班按原始时长不扣休息；补卡时长 0；出差/外出同请假口径扣休息', () => {
    expect(
      requestHours(
        mkDoc({ kind: 'overtime', leaveTypeId: '', startTime: `${MON} 11:00:00`, endTime: `${MON} 14:00:00` })
      )
    ).toBe(3);
    expect(requestHours(mkDoc({ kind: 'punchFix', leaveTypeId: '', endTime: `${MON} 09:00:00` }))).toBe(0);
    expect(requestHours(mkDoc({ kind: 'businessTrip', leaveTypeId: '' }))).toBe(8);
  });
  it('shiftOfUser：排班成员取排班班次，固定班成员取组班次，无归属默认标准班', () => {
    const scheduled = hdb.schedules[0];
    expect(shiftOfUser(scheduled.userId, scheduled.date)?.id).toBe(scheduled.shiftId);
    const fixed = hdb.attendanceGroups.find(g => g.kind === 'fixed')!;
    expect(shiftOfUser(fixed.memberIds[0], MON)?.id).toBe('SH1');
    expect(shiftOfUser('U1', MON)?.id).toBe('SH1');
  });
  it('dayKindOf：工作日/周末/节假日三态；倍率映射 1.5/2/3', () => {
    expect(dayKindOf(MON)).toBe('workday');
    expect(dayKindOf(SAT)).toBe('restday');
    expect(dayKindOf(MON, [MON])).toBe('holiday');
    expect(overtimeRateOf('workday')).toBe(1.5);
    expect(overtimeRateOf('restday')).toBe(2);
    expect(overtimeRateOf('holiday')).toBe(3);
  });
});

describe('请假余额冻结→扣减闭环（TC-ATT-05/06）', () => {
  it('提交冻结：U3 余额 5 天请 5 天成功，frozen+5 写 freeze 流水', async () => {
    const doc = mkDoc({ endTime: `${FRI} 18:00:00` });
    const r = await freezeLeave(doc);
    expect(r.ok).toBe(true);
    const b = balanceOf('U3', 'LT1', YEAR)!;
    expect(b.frozen).toBe(5);
    expect(b.used).toBe(0);
    const freeze = logsOf(doc.id, 'freeze');
    expect(freeze).toHaveLength(1);
    expect(freeze[0].amount).toBe(5);
    expect(freeze[0].balanceId).toBe(b.id);
  });
  it('余额不足拒绝：U2 余额 0 提交被拒，零冻结零流水（TC-ATT-05）', async () => {
    const doc = mkDoc({ userId: 'U2' });
    const logsBefore = hdb.leaveBalanceLogs.length;
    const r = await freezeLeave(doc);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('余额不足');
    expect(balanceOf('U2', 'LT1', YEAR)!.frozen).toBe(0);
    expect(hdb.leaveBalanceLogs).toHaveLength(logsBefore);
  });
  it('冻结占用额度：余额仅够一笔时第二笔在途被拒（TC-ATT-06 顺序执行口径）', async () => {
    const first = mkDoc({ endTime: `${FRI} 18:00:00` });
    expect((await freezeLeave(first)).ok).toBe(true);
    const second = mkDoc({ startTime: `${shiftFrom(MON, 1)} 09:00:00`, endTime: `${shiftFrom(MON, 1)} 18:00:00` });
    const r = await freezeLeave(second);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('余额不足');
    expect(balanceOf('U3', 'LT1', YEAR)!.frozen).toBe(5);
  });
  it('非账本类型（事假）不占额度直接放行；年假无该年度余额拒绝', async () => {
    expect((await freezeLeave(mkDoc({ leaveTypeId: 'LT2' }))).ok).toBe(true);
    const r = await freezeLeave(
      mkDoc({ startTime: `${YEAR - 6}-06-01 09:00:00`, endTime: `${YEAR - 6}-06-01 18:00:00` })
    );
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('余额');
  });
  it('冻结幂等：submit 状态写失败重试二次 freeze 不叠加（净额守卫短路）', async () => {
    const doc = mkDoc(); // 整日 8h=1 天
    expect((await freezeLeave(doc)).ok).toBe(true);
    // 模拟冻结成功但 submit 状态写失败后的重试：doc 仍 draft，二次 freeze 不得叠加
    expect((await freezeLeave(doc)).ok).toBe(true);
    expect(balanceOf('U3', 'LT1', YEAR)!.frozen).toBe(1);
    expect(logsOf(doc.id, 'freeze')).toHaveLength(1);
  });
  it('跨账本循环：冻结→驳回解冻→改类型重提冻结→撤销，解冻落新账本旧账本不受影响', async () => {
    const doc = mkDoc(); // U3 LT1 整日 1 天
    const b1 = balanceOf('U3', 'LT1', YEAR)!;
    const b2 = balanceOf('U3', 'LT8', YEAR)!; // 调休 quota 1 天，恰够第二笔
    expect((await freezeLeave(doc)).ok).toBe(true);
    expect(b1.frozen).toBe(1);
    expect((await unfreezeLeave(doc)).ok).toBe(true); // 驳回：旧账本解冻
    expect(b1.frozen).toBe(0);
    doc.leaveTypeId = 'LT8'; // 重提改类型：再冻结落新账本
    expect((await freezeLeave(doc)).ok).toBe(true);
    expect(b2.frozen).toBe(1);
    expect((await unfreezeLeave(doc)).ok).toBe(true); // 撤销：须解冻新账本而非首条 freeze 的旧账本
    expect(b2.frozen).toBe(0);
    expect(b1.frozen).toBe(0);
    const unfreezes = logsOf(doc.id, 'unfreeze');
    expect(unfreezes).toHaveLength(2);
    expect(unfreezes[0].balanceId).toBe(b1.id);
    expect(unfreezes[1].balanceId).toBe(b2.id);
    // 净额归零：freeze 合计 = unfreeze 合计
    const sum = (k: string) => logsOf(doc.id, k).reduce((s, l) => s + l.amount, 0);
    expect(sum('freeze')).toBe(sum('unfreeze'));
  });
  it('解冻幂等：freeze→unfreeze 净额归零，重复解冻不重复写流水', async () => {
    const doc = mkDoc({ endTime: `${FRI} 18:00:00` });
    await freezeLeave(doc);
    expect((await unfreezeLeave(doc)).ok).toBe(true);
    const b = balanceOf('U3', 'LT1', YEAR)!;
    expect(b.frozen).toBe(0);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
    expect(logsOf(doc.id, 'unfreeze')[0].amount).toBe(5);
    await unfreezeLeave(doc);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
    expect(b.frozen).toBe(0);
  });
  it('生效扣减：approved 单生效 used+5/frozen-5，写 deduct+unfreeze 流水', async () => {
    const doc = mkDoc({ endTime: `${FRI} 18:00:00` });
    await freezeLeave(doc);
    doc.status = 'approved';
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    const b = balanceOf('U3', 'LT1', YEAR)!;
    expect(b.used).toBe(5);
    expect(b.frozen).toBe(0);
    expect(logsOf(doc.id, 'deduct')).toHaveLength(1);
    expect(logsOf(doc.id, 'deduct')[0].amount).toBe(5);
    expect(logsOf(doc.id, 'unfreeze')).toHaveLength(1);
    expect(doc.status).toBe('effected');
  });
  it('生效时额度已被他用拒绝扣减，状态保持 approved 零流水', async () => {
    const doc = mkDoc({ endTime: `${FRI} 18:00:00` });
    await freezeLeave(doc);
    doc.status = 'approved';
    const b = balanceOf('U3', 'LT1', YEAR)!;
    b.quota = 1; // 审批期间额度被结算/调整收窄
    const logsBefore = hdb.leaveBalanceLogs.length;
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('余额不足');
    expect(doc.status).toBe('approved');
    expect(b.used).toBe(0);
    expect(hdb.leaveBalanceLogs).toHaveLength(logsBefore);
  });
});

describe('加班折算与调休入账（TC-ATT-07）', () => {
  it('工作日加班 3h → 1.5 倍计薪 4.5h，无调休流水', () => {
    const doc = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${MON} 18:00:00`,
      endTime: `${MON} 21:00:00`,
      hours: 3,
      status: 'approved'
    });
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    expect(doc.overtimeRate).toBe(1.5);
    expect(r.msg).toContain('4.5');
    expect(hdb.leaveBalanceLogs.some(l => l.sourceDoc === doc.id)).toBe(false);
  });
  it('休息日加班 8h 选调休 → 调休余额 grant +1 天，倍率 2', () => {
    const doc = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${SAT} 09:00:00`,
      endTime: `${SAT} 17:00:00`,
      hours: 8,
      compensatory: true,
      status: 'approved'
    });
    const quotaBefore = balanceOf('U3', 'LT8', YEAR)!.quota;
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    expect(doc.overtimeRate).toBe(2);
    expect(doc.compensatory).toBe(true);
    const b = balanceOf('U3', 'LT8', YEAR)!;
    expect(b.quota).toBe(quotaBefore + 1);
    const grant = logsOf(doc.id, 'grant');
    expect(grant).toHaveLength(1);
    expect(grant[0].amount).toBe(1);
    expect(grant[0].balanceId).toBe(b.id);
  });
  it('休息日加班不选调休 → 2 倍计薪 16h，无 grant 流水', () => {
    const doc = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${SAT} 09:00:00`,
      endTime: `${SAT} 17:00:00`,
      hours: 8,
      status: 'approved'
    });
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    expect(r.msg).toContain('16');
    expect(logsOf(doc.id, 'grant')).toHaveLength(0);
  });
  it('法定假加班 3h → 3 倍计薪 9h，compensatory 强制 false 不入调休', () => {
    const doc = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${MON} 18:00:00`,
      endTime: `${MON} 21:00:00`,
      hours: 3,
      compensatory: true,
      status: 'approved'
    });
    const r = effectAttRequest(doc, [MON]);
    expect(r.ok).toBe(true);
    expect(doc.overtimeRate).toBe(3);
    expect(doc.compensatory).toBe(false);
    expect(r.msg).toContain('9');
    expect(logsOf(doc.id, 'grant')).toHaveLength(0);
  });
  it('调休余额不存在时自动建账入账（非额度类型由单据联动建账）', () => {
    const doc = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      userId: 'U1',
      startTime: `${SAT} 09:00:00`,
      endTime: `${SAT} 13:00:00`,
      hours: 4,
      compensatory: true,
      status: 'approved'
    });
    hdb.leaveBalances = hdb.leaveBalances.filter(b => !(b.userId === 'U1' && b.leaveTypeId === 'LT8'));
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    const b = balanceOf('U1', 'LT8', YEAR)!;
    expect(b.quota).toBe(0.5);
    expect(logsOf(doc.id, 'grant')[0].balanceId).toBe(b.id);
  });
});

describe('补卡/出差/外出与幂等状态门', () => {
  it('补卡生效写 punchRecord(source=manual)，重复生效不重复写', () => {
    const doc = mkDoc({
      kind: 'punchFix',
      leaveTypeId: '',
      endTime: `${MON} 09:00:00`,
      hours: 0,
      reason: '忘打卡',
      status: 'approved'
    });
    const before = hdb.punchRecords.length;
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    expect(hdb.punchRecords).toHaveLength(before + 1);
    const rec = hdb.punchRecords[hdb.punchRecords.length - 1];
    expect(rec.source).toBe('manual');
    expect(rec.time).toBe(`${MON} 09:00:00`);
    expect(rec.userId).toBe('U3');
    expect(rec.remark).toBe('忘打卡');
    expect(effectAttRequest(doc).msg).toBe('已生效');
    expect(hdb.punchRecords).toHaveLength(before + 1);
  });
  it('补卡时间非法拒绝生效零写入', () => {
    const doc = mkDoc({ kind: 'punchFix', leaveTypeId: '', startTime: `${MON} 9:00`, status: 'approved' });
    const before = hdb.punchRecords.length;
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(false);
    expect(hdb.punchRecords).toHaveLength(before);
    expect(doc.status).toBe('approved');
  });
  it('出差/外出生效仅状态流转，不写余额不写打卡', () => {
    const doc = mkDoc({ kind: 'businessTrip', leaveTypeId: '', status: 'approved' });
    const logsBefore = hdb.leaveBalanceLogs.length;
    const punchBefore = hdb.punchRecords.length;
    expect(effectAttRequest(doc).ok).toBe(true);
    expect(doc.status).toBe('effected');
    expect(hdb.leaveBalanceLogs).toHaveLength(logsBefore);
    expect(hdb.punchRecords).toHaveLength(punchBefore);
  });
  it('状态门：draft/pending 拒生效；effected 幂等短路不重复扣减', async () => {
    const draft = mkDoc();
    expect(effectAttRequest(draft).ok).toBe(false);
    expect(draft.status).toBe('draft');
    const pending = mkDoc({ status: 'pending' });
    expect(effectAttRequest(pending).ok).toBe(false);
    const doc = mkDoc();
    await freezeLeave(doc);
    doc.status = 'approved';
    effectAttRequest(doc);
    const used = balanceOf('U3', 'LT1', YEAR)!.used;
    const r = effectAttRequest(doc);
    expect(r.ok).toBe(true);
    expect(r.msg).toBe('已生效');
    expect(balanceOf('U3', 'LT1', YEAR)!.used).toBe(used);
  });
});

describe('种子加班样本（T1 审查 Minor-1 携带修正）', () => {
  it('倍率按出现序取 1.5/2，compensatory 仅倍率 2（休息日）时 true，无法定+调休非法组合', () => {
    const ot = seedAttRequests.filter(r => r.kind === 'overtime');
    expect(ot.map(r => r.overtimeRate)).toEqual([1.5, 2]);
    ot.forEach(r => expect(r.compensatory).toBe(r.overtimeRate === 2));
  });
});

describe('单据模型校验（datetime 格式/事由/证明材料）', () => {
  it('normalizeDatetime：秒可选补 :00，非法格式/历法不存在返回空串', () => {
    expect(normalizeDatetime(`${MON} 09:00`)).toBe(`${MON} 09:00:00`);
    expect(normalizeDatetime(`${MON} 09:00:30`)).toBe(`${MON} 09:00:30`);
    expect(normalizeDatetime(`${MON} 9:00`)).toBe('');
    expect(normalizeDatetime(`${YEAR}-02-30 09:00`)).toBe('');
    expect(normalizeDatetime('')).toBe('');
  });
  it('合法单据通过；员工不存在/类型不存在/事由缺失/时间倒挂均拒绝', () => {
    expect(requestModelError(mkDoc())).toBe('');
    expect(requestModelError(mkDoc({ userId: 'U999' }))).toContain('员工');
    expect(requestModelError(mkDoc({ leaveTypeId: 'LT99' }))).toContain('假期类型');
    expect(requestModelError(mkDoc({ reason: '' }))).toContain('事由');
    expect(requestModelError(mkDoc({ endTime: `${MON} 08:00:00` }))).toContain('晚于');
    expect(requestModelError(mkDoc({ startTime: `${MON} 9:00` }))).toContain('格式');
  });
  it('需证明材料的假期类型缺附件拒绝；周末请假时长 0 拒绝', () => {
    expect(requestModelError(mkDoc({ leaveTypeId: 'LT3' }))).toContain('证明');
    expect(
      requestModelError(mkDoc({ leaveTypeId: 'LT3', attachments: [{ name: '病假条.pdf', url: 'demo://病假条.pdf' }] }))
    ).toBe('');
    expect(requestModelError(mkDoc({ startTime: `${SAT} 09:00:00`, endTime: `${SAT} 18:00:00` }))).toContain('大于 0');
  });
  it('加班时长须大于 0；补卡时间格式门；出差事由必填', () => {
    expect(
      requestModelError(
        mkDoc({ kind: 'overtime', leaveTypeId: '', startTime: `${MON} 18:00:00`, endTime: `${MON} 18:00:00` })
      )
    ).toContain('大于 0');
    expect(requestModelError(mkDoc({ kind: 'punchFix', leaveTypeId: '', startTime: `${MON} 25:00` }))).toContain(
      '格式'
    );
    expect(requestModelError(mkDoc({ kind: 'outing', leaveTypeId: '', reason: '' }))).toContain('事由');
  });
});
// ===== P1 Task 10：月报聚合/锁定/离职结算联动（FR-ATT-08，TC-ATT-09/10/12）=====

const JUNE = MON.slice(0, 7);
const TUE = shiftFrom(MON, 1);
// MON 可能落在 6 月 1 日（SAT=MON-2 会跨到 5 月），月内周六取 MON+5 保证归属 JUNE。
const SAT_IN = shiftFrom(MON, 5);
// 月报用例密闭化：清空目标月的日汇总/月报/打卡/单据/排班，隔离种子当月数据（运行月=6 月时不串扰）。
function clearMonth(month: string) {
  hdb.attendanceDaily = hdb.attendanceDaily.filter(r => !r.date.startsWith(month));
  hdb.attendanceMonthly = hdb.attendanceMonthly.filter(m => m.month !== month);
  hdb.punchRecords = hdb.punchRecords.filter(p => !p.time.startsWith(month));
  hdb.attRequests = hdb.attRequests.filter(r => r.startTime.slice(0, 7) !== month);
  hdb.schedules = hdb.schedules.filter(s => !s.date.startsWith(month));
}
function mkDaily(userId: string, date: string, patch: Partial<HrAttendanceDaily> = {}) {
  const row: HrAttendanceDaily = {
    id: nextId('AD'),
    userId,
    date,
    shiftId: 'SH1',
    status: 'normal',
    workHours: 8,
    lateMinutes: 0,
    earlyMinutes: 0,
    ...patch
  };
  hdb.attendanceDaily.push(row);
  return row;
}
function monthlyOf(userId: string, month: string) {
  return hdb.attendanceMonthly.find(m => m.userId === userId && m.month === month);
}
function dailyOf(userId: string, date: string) {
  return hdb.attendanceDaily.find(r => r.userId === userId && r.date === date);
}
function settleLogsOf(balanceId: string) {
  return hdb.leaveBalanceLogs.filter(l => l.balanceId === balanceId && l.kind === 'settle');
}

describe('月报聚合与加班回填（T10，FR-ATT-08）', () => {
  it('按在职员工×日汇总生成月报：应出勤/实出勤/迟到计数；无日汇总不臆造零行；离职不生成', async () => {
    clearMonth(JUNE);
    mkDaily('U3', MON);
    mkDaily('U3', TUE, { status: 'late', lateMinutes: 31 });
    const r = await refreshMonthly(JUNE);
    expect(r.ok).toBe(true);
    const row = monthlyOf('U3', JUNE)!;
    expect(row).toMatchObject({
      shouldDays: 2,
      actualDays: 2,
      lateCount: 1,
      earlyCount: 0,
      absentCount: 0,
      leaveHours: 0,
      overtimeHours: 0,
      locked: false,
      lockedBy: '',
      lockedTime: ''
    });
    expect(row.id).toBeTruthy();
    // 无日汇总且无既有月报的在职员工不生成零行
    expect(monthlyOf('U1', JUNE)).toBeUndefined();
    // 离职员工不生成月报（在职口径）
    hdb.employees.find(e => e.id === 'U1')!.empStatus = 'left';
    mkDaily('U1', MON);
    await refreshMonthly(JUNE);
    expect(monthlyOf('U1', JUNE)).toBeUndefined();
  });
  it('刷新幂等 upsert：保留既有行 id，以日汇总为唯一输入重算（无日汇总的既有行归零）', async () => {
    clearMonth(JUNE);
    const daily = mkDaily('U3', MON);
    await refreshMonthly(JUNE);
    const id = monthlyOf('U3', JUNE)!.id;
    daily.status = 'absent';
    daily.workHours = 0;
    await refreshMonthly(JUNE);
    const row = monthlyOf('U3', JUNE)!;
    expect(row.id).toBe(id);
    expect(row.absentCount).toBe(1);
    expect(row.actualDays).toBe(0);
    expect(hdb.attendanceMonthly.filter(m => m.userId === 'U3' && m.month === JUNE)).toHaveLength(1);
    // 既有行但日汇总被清空 → 重算归零（日汇总是唯一输入）
    hdb.attendanceDaily = hdb.attendanceDaily.filter(r => r.id !== daily.id);
    await refreshMonthly(JUNE);
    expect(monthlyOf('U3', JUNE)!.shouldDays).toBe(0);
  });
  it('加班回填（T2 交接）：已生效加班单 payHours 汇总——工作日 1.5/休息日 2/调休 0；未生效不计', async () => {
    clearMonth(JUNE);
    mkDaily('U3', MON);
    const workday = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${MON} 18:00:00`,
      endTime: `${MON} 21:00:00`,
      hours: 3,
      status: 'approved'
    });
    const restPaid = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${SAT_IN} 09:00:00`,
      endTime: `${SAT_IN} 17:00:00`,
      hours: 8,
      status: 'approved'
    });
    const restComp = mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${SAT_IN} 18:00:00`,
      endTime: `${SAT_IN} 22:00:00`,
      hours: 4,
      compensatory: true,
      status: 'approved'
    });
    [workday, restPaid, restComp].forEach(d => expect(effectAttRequest(d).ok).toBe(true));
    // 未生效（approved）加班单不计入
    mkDoc({
      kind: 'overtime',
      leaveTypeId: '',
      startTime: `${MON} 18:00:00`,
      endTime: `${MON} 20:00:00`,
      hours: 2,
      status: 'approved'
    });
    await refreshMonthly(JUNE);
    // 3×1.5 + 8×2 + 调休 4h payHours=0 = 20.5
    expect(monthlyOf('U3', JUNE)!.overtimeHours).toBe(20.5);
  });
  it('非法月份拒绝；幽灵月报锁定/解锁拒绝', async () => {
    expect((await refreshMonthly('2026-13')).ok).toBe(false);
    expect((await refreshMonthly('bad')).ok).toBe(false);
    expect((await lockMonthly('AM-GHOST')).ok).toBe(false);
    expect((await unlockMonthly('AM-GHOST')).ok).toBe(false);
  });
});

describe('月报锁定/解锁（TC-ATT-10）', () => {
  it('锁定：locked=true+lockedBy/lockedTime+留痕；幂等不重复留痕', async () => {
    clearMonth(JUNE);
    mkDaily('U3', MON);
    await refreshMonthly(JUNE);
    const row = monthlyOf('U3', JUNE)!;
    const logs = hdb.changeLogs.length;
    const r = await lockMonthly(row.id);
    expect(r.ok).toBe(true);
    expect(row.locked).toBe(true);
    expect(row.lockedBy).toBe('HR');
    expect(row.lockedTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ entity: 'attendanceMonthly', entityId: row.id, field: '锁定' });
    expect((await lockMonthly(row.id)).ok).toBe(true);
    expect(hdb.changeLogs.slice(logs)).toHaveLength(1);
  });
  it('解锁：留痕+清空锁定标记；未锁定幂等；解锁后刷新可重算', async () => {
    clearMonth(JUNE);
    const daily = mkDaily('U3', MON);
    await refreshMonthly(JUNE);
    const row = monthlyOf('U3', JUNE)!;
    expect((await unlockMonthly(row.id)).msg).toContain('未锁定');
    await lockMonthly(row.id);
    const logs = hdb.changeLogs.length;
    daily.status = 'absent';
    daily.workHours = 0;
    await refreshMonthly(JUNE);
    expect(row.absentCount).toBe(0); // 锁定跳过
    const r = await unlockMonthly(row.id);
    expect(r.ok).toBe(true);
    expect(row.locked).toBe(false);
    expect(row.lockedBy).toBe('');
    expect(row.lockedTime).toBe('');
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ entity: 'attendanceMonthly', entityId: row.id, field: '解锁' });
    await refreshMonthly(JUNE);
    expect(row.absentCount).toBe(1);
  });
  it('已锁定月报跳过刷新（TC-ATT-09）：他人同月正常刷新', async () => {
    clearMonth(JUNE);
    const d3 = mkDaily('U3', MON);
    const d1 = mkDaily('U1', MON);
    await refreshMonthly(JUNE);
    await lockMonthly(monthlyOf('U3', JUNE)!.id);
    d3.status = 'absent';
    d3.workHours = 0;
    d1.status = 'late';
    d1.lateMinutes = 31;
    const r = await refreshMonthly(JUNE);
    expect(r.msg).toContain('跳过锁定');
    expect(monthlyOf('U3', JUNE)!.absentCount).toBe(0);
    expect(monthlyOf('U3', JUNE)!.actualDays).toBe(1);
    expect(monthlyOf('U1', JUNE)!.lateCount).toBe(1);
  });
  it('锁定→补卡生效→重算跳过→月报不变；解锁→重算+刷新变化（TC-ATT-09 全-loop）', async () => {
    clearMonth(JUNE);
    await recalcDaily('U3', MON); // 无卡 → absent
    await refreshMonthly(JUNE);
    const row = monthlyOf('U3', JUNE)!;
    expect(row.absentCount).toBe(1);
    await lockMonthly(row.id);
    hdb.punchRecords.push({ id: nextId('PR'), userId: 'U3', time: `${MON} 09:00:00`, source: 'device', remark: '' });
    const fix = mkDoc({
      kind: 'punchFix',
      leaveTypeId: '',
      status: 'approved',
      startTime: `${MON} 18:00:00`,
      endTime: `${MON} 18:00:00`,
      hours: 0,
      reason: '忘打卡'
    });
    expect(effectAttRequest(fix).ok).toBe(true);
    // 补卡已写入但 recalcDaily 被锁定检查拦截：日汇总与月报均不变
    expect(hdb.punchRecords.some(p => p.userId === 'U3' && p.time === `${MON} 18:00:00`)).toBe(true);
    expect(dailyOf('U3', MON)!.status).toBe('absent');
    await refreshMonthly(JUNE);
    expect(row.absentCount).toBe(1);
    await unlockMonthly(row.id);
    await recalcDaily('U3', MON);
    expect(dailyOf('U3', MON)!.status).toBe('normal');
    await refreshMonthly(JUNE);
    expect(row.absentCount).toBe(0);
    expect(row.actualDays).toBe(1);
  });
  it('R31 越权：employee/deptManager 刷新/锁定/解锁拒绝，零写入零留痕', async () => {
    clearMonth(JUNE);
    mkDaily('U3', MON);
    await refreshMonthly(JUNE);
    const row = monthlyOf('U3', JUNE)!;
    const logs = hdb.changeLogs.length;
    setDemoRole('employee');
    expect((await refreshMonthly(JUNE)).msg).toContain('权限');
    expect((await lockMonthly(row.id)).msg).toContain('权限');
    expect((await unlockMonthly(row.id)).msg).toContain('权限');
    setDemoRole('deptManager');
    expect((await refreshMonthly(JUNE)).ok).toBe(false);
    expect((await lockMonthly(row.id)).ok).toBe(false);
    expect(row.locked).toBe(false);
    expect(hdb.changeLogs).toHaveLength(logs);
  });
});

describe('后台态月报（B4-T2 专用端点 + syncFailed 成功判定，leave-balance 先例）', () => {
  it('刷新走 hrRefreshMonthly+回填；锁定/解锁走 hrLockMonthly，以回填数组身份判定成功，失败可重试', async () => {
    clearMonth(JUNE);
    mkDaily('U3', MON);
    await refreshMonthly(JUNE);
    const id = monthlyOf('U3', JUNE)!.id;
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = { attendanceMonthly: hdb.attendanceMonthly.map(m => ({ ...m })) };
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    vi.mocked(hrLockMonthly).mockImplementation(async (rid: string, lock: boolean) => {
      const row = backendRows.attendanceMonthly.find(m => m.id === rid);
      if (row) row.locked = lock;
    });
    const before = hdb.attendanceMonthly;
    expect((await refreshMonthly(JUNE)).ok).toBe(true);
    expect(hrRefreshMonthly).toHaveBeenCalledWith(JUNE);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(hdb.attendanceMonthly).not.toBe(before); // 后台聚合产出，前端不本地推导
    expect((await lockMonthly(id)).ok).toBe(true);
    expect(hrLockMonthly).toHaveBeenCalledWith(id, true);
    expect(hdb.attendanceMonthly.find(m => m.id === id)!.locked).toBe(true);
    // hrLockMonthly reject → 不回填 → 数组身份未变 → 判定失败可重试
    vi.mocked(hrLockMonthly).mockRejectedValueOnce(new Error('backend down'));
    const fail = await unlockMonthly(id);
    expect(fail.ok).toBe(false);
    expect(fail.msg).toContain('同步失败');
    expect(hdb.attendanceMonthly.find(m => m.id === id)!.locked).toBe(true);
    expect((await unlockMonthly(id)).ok).toBe(true);
    expect(hrLockMonthly).toHaveBeenLastCalledWith(id, false);
    expect(hdb.attendanceMonthly.find(m => m.id === id)!.locked).toBe(false);
    vi.mocked(hrList).mockReset().mockResolvedValue([]);
    vi.mocked(hrLockMonthly).mockReset().mockResolvedValue(undefined);
    vi.mocked(hrRefreshMonthly).mockReset().mockResolvedValue(undefined);
  });
  it('后台态刷新以回填数组身份判定（M1）：hrList 失败不回填 → 可重试错误，重试成功', async () => {
    setDemoMode(false);
    authMock.allow = true;
    const before = hdb.attendanceMonthly;
    // reloadDataset 失败吞错保留原数组 → 身份未变 → 不得无条件 ok:true（与 lock/unlock 同口径）
    vi.mocked(hrList).mockRejectedValueOnce(new Error('backend down'));
    const fail = await refreshMonthly(JUNE);
    expect(fail.ok).toBe(false);
    expect(fail.msg).toContain('同步失败');
    expect(hdb.attendanceMonthly).toBe(before);
    // 重试成功：回填数组替换即判定成功
    vi.mocked(hrList).mockImplementation(async (res: string) =>
      res === 'attendanceMonthly' ? before.map(m => ({ ...m })) : []
    );
    expect((await refreshMonthly(JUNE)).ok).toBe(true);
    expect(hdb.attendanceMonthly).not.toBe(before);
    vi.mocked(hrList).mockReset().mockResolvedValue([]);
  });
  it('后台态冻结/解冻由后端 submit/reject/cancel 单事务承载，前端不双写（B4-T2）', async () => {
    setDemoMode(false);
    authMock.allow = true;
    const doc = { ...seedAttRequests[0], kind: 'leave' } as HrAttRequest;
    const balancesBefore = hdb.leaveBalances;
    const logsBefore = hdb.leaveBalanceLogs;
    expect((await freezeLeave(doc)).ok).toBe(true);
    expect((await unfreezeLeave(doc)).ok).toBe(true);
    expect(hdb.leaveBalances).toBe(balancesBefore);
    expect(hdb.leaveBalanceLogs).toBe(logsBefore);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrCreate).not.toHaveBeenCalled();
  });
});

describe('离职结算联动（TC-ATT-12，P0 effectOffboarding 扩展）', () => {
  it('离职生效自动结算年假：settle 流水+quota 收敛+sourceDoc 溯源；不追加离职留痕台账', () => {
    const doc = hdb.offboardings[0];
    doc.userId = 'U3';
    doc.lastWorkDate = `${YEAR}-07-01`;
    doc.status = 'approved';
    doc.handover.forEach(h => {
      h.done = true;
    });
    const bal = balanceOf('U3', 'LT1', YEAR)!;
    const comp = balanceOf('U3', 'LT8', YEAR)!;
    const compQuota = comp.quota;
    const expected = settleAnnual({ ...bal }, doc.lastWorkDate);
    const r = effectOffboarding(doc);
    expect(r.ok).toBe(true);
    const logs = settleLogsOf(bal.id);
    expect(logs).toHaveLength(1);
    expect(logs[0].amount).toBe(expected);
    expect(logs[0].sourceDoc).toBe(doc.id);
    expect(bal.quota).toBe(bal.used); // 账本关闭剩余归零
    // 调休等非额度账本不受影响
    expect(comp.quota).toBe(compQuota);
    expect(settleLogsOf(comp.id)).toHaveLength(0);
    // 结算留痕以 settle 流水承载：离职生效 changeLogs 逐字段口径（R49）不追加
    expect(hdb.changeLogs.some(l => l.entity === 'leaveBalance' && l.sourceDoc === doc.id)).toBe(false);
    // 幂等：重复生效不重复结算
    effectOffboarding(doc);
    expect(settleLogsOf(bal.id)).toHaveLength(1);
  });
  it('在途冻结账本跳过结算（手动结算兜底）；跨年最后工作日不结算', () => {
    const frozenDoc = hdb.offboardings[0];
    frozenDoc.userId = 'U4';
    frozenDoc.lastWorkDate = `${YEAR}-07-01`;
    frozenDoc.status = 'approved';
    frozenDoc.handover.forEach(h => {
      h.done = true;
    });
    const u4 = balanceOf('U4', 'LT1', YEAR)!;
    u4.frozen = 1;
    const quota = u4.quota;
    expect(effectOffboarding(frozenDoc).ok).toBe(true);
    expect(settleLogsOf(u4.id)).toHaveLength(0);
    expect(u4.quota).toBe(quota);
    const crossYear = hdb.offboardings[1];
    crossYear.userId = 'U5';
    crossYear.lastWorkDate = `${YEAR + 1}-01-15`;
    crossYear.status = 'approved';
    crossYear.handover.forEach(h => {
      h.done = true;
    });
    expect(effectOffboarding(crossYear).ok).toBe(true);
    expect(settleLogsOf(balanceOf('U5', 'LT1', YEAR)!.id)).toHaveLength(0);
  });
});
