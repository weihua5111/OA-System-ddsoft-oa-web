// src/views/hr/demo/__tests__/payroll-effects.spec.ts
// 20261116-chenweihua：月度核算流水线单测（P2 Task 7，FR-PAY-05/06 / TC-PAY-04/05/06/08/09/13 / TC-ATT-10）：
// 新建幂等（同月同 scope 唯一有效 run，范围集合等价判定）+草稿 id 一次生成复用；
// 锁定门（未锁定/无月报阻断整批零写入）；异常分级（无定薪阻断/无参保警告/缺基本工资行警告）；
// P2-R4 累计口径（历史 paid/calculated run 明细取数+无 run 月份按生效定薪版本推补 gross 投影+
// prepaid 取最近 paid 明细 taxProcess.cumulativeTax 非明细 tax 求和+任职月数 PAYROLL_ENTRY_OVERRIDES 投影）；
// T2 加班费口径（月报 overtimeHours 已含倍率，消费 payHours 不得再乘 1.5/2/3）；
// 跨档累计（3%→10%）/≤0 不退税/中途入职月数/reviewed 扣除/当月 effected 奖惩；
// 状态机 draft→calculated→approved（预留）→paid→archived，重算留痕，paid 后重算阻断；
// T7 审查：archived 月仍作 prepaid 取数源（C1）+跨月顺序 warn 门（I1）+scope 重复 id 去重判等（M1）；
// R31 越权零写入；后台态 syncFailed 回填数组身份判定+R44 in-flight；175 人≈200 人规模全量核算。
// vi.mock 置于 import 之后（vitest 自动提升，attendance-effects.spec.ts 先例）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrUpdate } from '@/service/api/hr';
import { hrCreateRun, hrRunPayroll } from '@/service/api/hr-actions';
import type { HrPayrollDetail, HrSalaryProfileVersion } from '@/types/api/hr/payroll';
import type { HrRewardPunishment } from '@/types/api/hr/core';
import { approveRun, archiveRun, createRun, payRun, runPayroll } from '../payroll-effects';
import { round2 } from '../logic-payroll';
import { hdb, localTimestamp, nextId, toasts } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode, setDemoRole } from '../mode';
import { SEED_TODAY } from '../seed';
import { PAYROLL_ENTRY_OVERRIDES } from '../seed-payroll';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：核算流水线专用端点替身
vi.mock('@/service/api/hr-actions', () => ({
  hrCreateRun: vi.fn(),
  hrRunPayroll: vi.fn(),
  hrApproveRun: vi.fn().mockResolvedValue(undefined),
  hrArchiveRun: vi.fn().mockResolvedValue(undefined),
  hrPayRun: vi.fn().mockResolvedValue(undefined)
}));
// perms.ts 模块级 useAuth→auth store→@/router 链须截断（attendance-effects.spec.ts 先例）；
// 演示态鉴权走角色集，后台态用例以 authMock.allow 放行。
const authMock = vi.hoisted(() => ({ allow: false }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => authMock.allow }) }));

const YEAR = Number(SEED_TODAY.slice(0, 4));
const M = (n: number) => `${YEAR}-${String(n).padStart(2, '0')}`;

beforeEach(async () => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  authMock.allow = false;
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  await reloadHrData();
});
afterEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  authMock.allow = false;
});

// 单人密闭场景：只留 T1 一名在职员工，清参保/扣除/奖惩/月报/核算单，金额与月数完全受控。
// 核算单/明细数组原位清空（保持数组身份，resourceOf 后台映射不失效）。
function solo(entry: string, base: number, userId = 'T1'): void {
  hdb.employees = [
    {
      ...hdb.employees[0],
      id: userId,
      name: '核算甲',
      employeeNo: 'T001',
      deptId: 'D1',
      empStatus: 'regular',
      entryDate: entry
    }
  ];
  hdb.salaryProfiles = [{ id: 'SPX', userId, structureId: 'ST1', currentVersionId: 'SPVX1' }];
  hdb.salaryProfileVersions = [soloVersion({ id: 'SPVX1', profileId: 'SPX', effectDate: entry, base })];
  hdb.socialEnrollments = [];
  hdb.taxDeductions = [];
  hdb.rewardPunishments = [];
  hdb.attendanceMonthly = [];
  hdb.payrollRuns.length = 0;
  hdb.payrollDetails.length = 0;
}
function soloVersion(v: { id: string; profileId: string; effectDate: string; base: number }): HrSalaryProfileVersion {
  const { id, profileId, effectDate, base } = v;
  return {
    id,
    profileId,
    effectDate,
    items: hdb.salaryItems
      .filter(i => i.structureId === 'ST1')
      .map(i => ({ itemId: i.id, amount: i.name === '基本工资' ? base : 0 })),
    sourceDoc: '入职定薪'
  };
}
function lockMonth(userId: string, month: string, overtimeHours = 0): void {
  hdb.attendanceMonthly.push({
    id: nextId('AM'),
    userId,
    month,
    shouldDays: 21,
    actualDays: 21,
    lateCount: 0,
    earlyCount: 0,
    absentCount: 0,
    leaveHours: 0,
    overtimeHours,
    locked: true,
    lockedBy: 'HR',
    lockedTime: `${month}-01 10:00:00`
  });
}
async function makeRun(month: string, scope: string[] = ['D1']): Promise<string> {
  const r = await createRun(month, scope);
  expect(r.ok, r.msg).toBe(true);
  return hdb.payrollRuns[hdb.payrollRuns.length - 1].id;
}
function detailOf(runId: string, userId = 'T1'): HrPayrollDetail {
  return hdb.payrollDetails.find(d => d.runId === runId && d.userId === userId)!;
}
function mkRp(patch: Partial<HrRewardPunishment>): HrRewardPunishment {
  return {
    id: nextId('RP'),
    status: 'effected',
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: M(1),
    userId: 'T1',
    kind: 'reward',
    category: '季度之星',
    amount: 500,
    level: '',
    reason: '业绩突出',
    effectDate: `${M(1)}-10`,
    attachments: [],
    ...patch
  };
}

describe('新建核算单（TC-PAY-09 幂等）', () => {
  it('创建 draft 入库+留痕；同月同 scope（含乱序等价）重复拒绝，异 scope 放行', async () => {
    const r = await createRun(M(1), ['D1', 'D4']);
    expect(r.ok).toBe(true);
    const run = hdb.payrollRuns[hdb.payrollRuns.length - 1];
    expect(run.status).toBe('draft');
    expect(run.month).toBe(M(1));
    expect(run.scopeDeptIds).toEqual(['D1', 'D4']);
    expect(run.paidTime).toBe('');
    expect(hdb.changeLogs.some(l => l.entity === 'payrollRun' && l.entityId === run.id && l.field === '新增')).toBe(
      true
    );
    const dup = await createRun(M(1), ['D4', 'D1']);
    expect(dup.ok).toBe(false);
    expect(dup.msg).toContain('已有核算单');
    const other = await createRun(M(1), ['D1']);
    expect(other.ok).toBe(true);
    const nextMonth = await createRun(M(2), ['D1', 'D4']);
    expect(nextMonth.ok).toBe(true);
  });
  it('坏月份/空范围/不存在部门拒绝零写入；草稿 id 传入即复用（一次生成防重试幻影）', async () => {
    const before = hdb.payrollRuns.length;
    expect((await createRun('2026-13', ['D1'])).ok).toBe(false);
    expect((await createRun(M(1), [])).ok).toBe(false);
    expect((await createRun(M(1), ['D999'])).ok).toBe(false);
    expect(hdb.payrollRuns.length).toBe(before);
    const r = await createRun(M(1), ['D1'], 'PYRDRAFT1');
    expect(r.ok).toBe(true);
    expect(hdb.payrollRuns[hdb.payrollRuns.length - 1].id).toBe('PYRDRAFT1');
  });
  it('scope 重复部门 id 去重后判等：不得绕过同月同 scope 幂等门（T7 审查 M1）', async () => {
    const before = hdb.payrollRuns.length;
    expect((await createRun(M(1), ['D1', 'D4'])).ok).toBe(true);
    const dup = await createRun(M(1), ['D4', 'D1', 'D4']);
    expect(dup.ok).toBe(false);
    expect(dup.msg).toContain('已有核算单');
    // 反向：先建含重复 id 的 scope，干净 scope 同样命中幂等门
    expect((await createRun(M(2), ['D1', 'D1', 'D4'])).ok).toBe(true);
    expect((await createRun(M(2), ['D4', 'D1'])).ok).toBe(false);
    expect(hdb.payrollRuns).toHaveLength(before + 2);
  });
});

describe('锁定门与异常分级（TC-ATT-10 / TC-PAY-08）', () => {
  it('月报未锁定/无月报阻断整批：零明细零状态变更，异常清单逐人给因', async () => {
    solo(`${YEAR}-01-01`, 20000);
    const runId = await makeRun(M(1));
    // 无月报 → 阻断
    const r1 = await runPayroll(runId);
    expect(r1.ok).toBe(false);
    expect(r1.issues.some(i => i.userId === 'T1' && i.level === 'block' && i.reason.includes('月报'))).toBe(true);
    expect(hdb.payrollDetails).toHaveLength(0);
    expect(hdb.payrollRuns[0].status).toBe('draft');
    // 有月报但未锁定 → 仍阻断
    lockMonth('T1', M(1));
    hdb.attendanceMonthly[0].locked = false;
    const r2 = await runPayroll(runId);
    expect(r2.ok).toBe(false);
    expect(r2.issues.some(i => i.level === 'block' && i.reason.includes('未锁定'))).toBe(true);
    expect(hdb.payrollDetails).toHaveLength(0);
  });
  it('无定薪阻断/无参保警告：混合异常整批中止；补齐定薪后放行且无参保者社保按 0', async () => {
    solo(`${YEAR}-01-01`, 20000);
    hdb.employees.push({ ...hdb.employees[0], id: 'T2', name: '核算乙', employeeNo: 'T002' });
    lockMonth('T1', M(1));
    lockMonth('T2', M(1));
    const runId = await makeRun(M(1));
    const r1 = await runPayroll(runId);
    expect(r1.ok).toBe(false);
    expect(r1.issues.some(i => i.userId === 'T2' && i.level === 'block' && i.reason.includes('定薪'))).toBe(true);
    expect(r1.issues.some(i => i.userId === 'T1' && i.level === 'warn' && i.reason.includes('参保'))).toBe(true);
    expect(hdb.payrollDetails).toHaveLength(0);
    // 补齐 T2 定薪 → 放行，警告保留，T2 社保公积金 0
    hdb.salaryProfiles.push({ id: 'SPY', userId: 'T2', structureId: 'ST1', currentVersionId: 'SPVY1' });
    hdb.salaryProfileVersions.push(
      soloVersion({ id: 'SPVY1', profileId: 'SPY', effectDate: `${YEAR}-01-01`, base: 20000 })
    );
    const r2 = await runPayroll(runId);
    expect(r2.ok, r2.msg).toBe(true);
    expect(r2.issues.every(i => i.level === 'warn')).toBe(true);
    expect(hdb.payrollDetails.filter(d => d.runId === runId)).toHaveLength(2);
    const t2 = detailOf(runId, 'T2');
    expect(t2.socialPersonal).toBe(0);
    expect(t2.housingFundPersonal).toBe(0);
  });
});

describe('P2-R4 累计口径（TC-PAY-04/05/06）', () => {
  it('跨档累计：1-3 月连续 paid，第 3 月累计应纳税所得额跨 36000 落 10% 档，taxProcess 七字段留痕', async () => {
    solo(`${YEAR}-01-01`, 20000);
    [1, 2, 3].forEach(n => lockMonth('T1', M(n)));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    expect(detailOf(r1).tax).toBe(450); // 15000×3%
    await payRun(r1);
    const r2 = await makeRun(M(2));
    await runPayroll(r2);
    expect(detailOf(r2).tax).toBe(450); // 累计 30000 仍 3% 档
    await payRun(r2);
    const r3 = await makeRun(M(3));
    await runPayroll(r3);
    const d = detailOf(r3);
    expect(d.taxProcess).toEqual({
      cumulativeIncome: 60000,
      cumulativeDeduction: 15000,
      cumulativeTaxable: 45000,
      rate: 0.1,
      quickDeduction: 2520,
      cumulativeTax: 1980,
      prepaid: 900
    });
    expect(d.tax).toBe(1080);
  });
  it('prepaid 取最近 paid 明细 cumulativeTax 而非明细 tax 求和；本期钳 0 不退税', async () => {
    solo(`${YEAR}-01-01`, 20000);
    // 2 月起降薪到 1000：累计税 330 < 已预缴 450 → 本期 0（不退税），cumulativeTax 留痕 330
    hdb.salaryProfileVersions.push(
      soloVersion({ id: 'SPVX2', profileId: 'SPX', effectDate: `${M(2)}-01`, base: 1000 })
    );
    // 3 月回升 20000：prepaid 须取 2 月 paid 明细 cumulativeTax=330（Σtax=450 是错误口径）
    hdb.salaryProfileVersions.push(
      soloVersion({ id: 'SPVX3', profileId: 'SPX', effectDate: `${M(3)}-01`, base: 20000 })
    );
    [1, 2, 3].forEach(n => lockMonth('T1', M(n)));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    await payRun(r1);
    const r2 = await makeRun(M(2));
    await runPayroll(r2);
    const d2 = detailOf(r2);
    expect(d2.tax).toBe(0);
    expect(d2.taxProcess.cumulativeTax).toBe(330);
    expect(d2.taxProcess.prepaid).toBe(450);
    await payRun(r2);
    const r3 = await makeRun(M(3));
    await runPayroll(r3);
    const d3 = detailOf(r3);
    expect(d3.taxProcess.prepaid).toBe(330);
    expect(d3.taxProcess.cumulativeTax).toBe(780);
    expect(d3.tax).toBe(450); // 若误用 Σtax=450 会算成 330
  });
  it('M1 paid→archived（正常终态）仍作次月 prepaid 取数源：M2 prepaid=450、税 450（T7 审查 C1）', async () => {
    solo(`${YEAR}-01-01`, 20000);
    [1, 2].forEach(n => lockMonth('T1', M(n)));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    await payRun(r1);
    expect((await archiveRun(r1)).ok).toBe(true);
    const r2 = await makeRun(M(2));
    const r = await runPayroll(r2);
    expect(r.ok, r.msg).toBe(true);
    const d = detailOf(r2);
    expect(d.taxProcess.prepaid).toBe(450); // archived 被跳过会得 0
    expect(d.tax).toBe(450); // 误丢 prepaid 会得 900 多扣税
  });
  it('无 run 月份按生效定薪版本推补 gross 投影：仅 3 月有 run 仍累计 1-3 月收入', async () => {
    solo(`${YEAR}-01-01`, 20000);
    lockMonth('T1', M(3));
    const r3 = await makeRun(M(3));
    const r = await runPayroll(r3);
    expect(r.ok, r.msg).toBe(true);
    const d = detailOf(r3);
    expect(d.taxProcess.cumulativeIncome).toBe(60000);
    expect(d.taxProcess.cumulativeDeduction).toBe(15000);
    expect(d.taxProcess.prepaid).toBe(0);
    expect(d.tax).toBe(1980);
    // 投影不落库：不产生 1/2 月明细
    expect(hdb.payrollDetails).toHaveLength(1);
  });
  it('任职月数按入职月起（中途入职）；PAYROLL_ENTRY_OVERRIDES 投影同口径；未来入职不产生明细', async () => {
    solo(`${YEAR}-03-15`, 20000);
    lockMonth('T1', M(5));
    const r5 = await makeRun(M(5));
    await runPayroll(r5);
    const d = detailOf(r5);
    expect(d.taxProcess.cumulativeDeduction).toBe(15000); // 3 个月×5000 而非 5 个月
    expect(d.taxProcess.cumulativeIncome).toBe(60000);
    // U10：主数据 entryDate 2020 年，但薪酬域投影当年 3 月入职（种子边界口径）
    solo('2020-01-01', 20000, 'U10');
    expect(PAYROLL_ENTRY_OVERRIDES.U10).toBe(`${YEAR}-03-01`);
    lockMonth('U10', M(5));
    const ru = await makeRun(M(5));
    await runPayroll(ru);
    expect(detailOf(ru, 'U10').taxProcess.cumulativeDeduction).toBe(15000);
    // 入职月晚于核算月 → 无薪酬义务，范围内无可核算员工
    solo(`${YEAR}-06-01`, 20000);
    lockMonth('T1', M(5));
    const rf = await makeRun(M(5));
    const r = await runPayroll(rf);
    expect(r.ok).toBe(false);
    expect(hdb.payrollDetails).toHaveLength(0);
  });
  it('reviewed 专项扣除进累计减除，未审核不进；参保钳位+个人比例进明细与累计', async () => {
    solo(`${YEAR}-01-01`, 20000);
    hdb.taxDeductions.push(
      { id: 'TDX1', userId: 'T1', kind: '子女教育', monthlyAmount: 2000, year: YEAR, reviewed: true },
      { id: 'TDX2', userId: 'T1', kind: '住房租金', monthlyAmount: 1000, year: YEAR, reviewed: false }
    );
    // 参保基数 100 低于 SS1 下限 → 钳到下限计缴（TC-PAY-03 消费口径）
    hdb.socialEnrollments.push({ id: 'SEX', userId: 'T1', schemeId: 'SS1', base: 100, startMonth: M(1), endMonth: '' });
    lockMonth('T1', M(1));
    const r1 = await makeRun(M(1));
    const r = await runPayroll(r1);
    expect(r.ok, r.msg).toBe(true);
    expect(r.issues).toHaveLength(0);
    const d = detailOf(r1);
    const ss1 = hdb.socialSchemes.find(s => s.id === 'SS1')!;
    expect(d.socialPersonal).toBe(round2(ss1.baseMin * 0.105));
    expect(d.housingFundPersonal).toBe(round2(ss1.baseMin * 0.12));
    expect(d.taxProcess.cumulativeDeduction).toBe(round2(5000 + 2000 + d.socialPersonal + d.housingFundPersonal));
  });
});

describe('跨月顺序门（T7 审查 I1：同年逐月链式，warn 不阻断）', () => {
  it('同年更早月已核算未发放（calculated/approved）：warn 提示先发放上游；发放后重算警告消失 prepaid 闭合', async () => {
    solo(`${YEAR}-01-01`, 20000);
    [1, 2].forEach(n => lockMonth('T1', M(n)));
    const r1 = await makeRun(M(1));
    await runPayroll(r1); // calculated 未发放
    const r2 = await makeRun(M(2));
    const r = await runPayroll(r2);
    expect(r.ok, r.msg).toBe(true); // warn 级不阻断
    expect(r.issues.some(i => i.level === 'warn' && i.reason.includes('先发放') && i.reason.includes(M(1)))).toBe(true);
    expect(detailOf(r2).taxProcess.prepaid).toBe(0); // 上游未发放，prepaid 取数未定
    // approved 同样属「已核算未发放」，仍提示
    expect((await approveRun(r1)).ok).toBe(true);
    const ra = await runPayroll(r2);
    expect(ra.issues.some(i => i.level === 'warn' && i.reason.includes('先发放'))).toBe(true);
    // 发放上游后重算：警告消失，prepaid 闭合
    await payRun(r1);
    const again = await runPayroll(r2);
    expect(again.ok, again.msg).toBe(true);
    expect(again.issues.some(i => i.reason.includes('先发放'))).toBe(false);
    expect(detailOf(r2).taxProcess.prepaid).toBe(450);
  });
  it('重算时同年更晚月已有非 draft 核算单：warn 提示下游需重算；draft 下游不提示', async () => {
    solo(`${YEAR}-01-01`, 20000);
    [1, 2, 3].forEach(n => lockMonth('T1', M(n)));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    const r2 = await makeRun(M(2));
    await runPayroll(r2);
    await makeRun(M(3)); // draft 下游不触发提示
    const again = await runPayroll(r1); // 重算
    expect(again.ok, again.msg).toBe(true);
    expect(again.issues.some(i => i.level === 'warn' && i.reason.includes('重算下游') && i.reason.includes(M(2)))).toBe(
      true
    );
    expect(again.issues.some(i => i.reason.includes(M(3)))).toBe(false);
  });
});

describe('T2 加班费口径（payHours 已含倍率不得再乘）', () => {
  it('加班费=overtimeHours×基本工资/21.75/8，不重乘 1.5/2/3；source 溯源月报', async () => {
    solo(`${YEAR}-01-01`, 17400); // 时薪恰 100
    lockMonth('T1', M(1), 6); // 6 为 overtimeConvert 折算后计薪工时
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    const d = detailOf(r1);
    const ot = d.items.find(i => i.name === '加班费')!;
    expect(ot.amount).toBe(600); // 误乘 1.5 会得 900
    expect(ot.source).toContain('月报');
    expect(d.gross).toBe(18000);
  });
  it('结构缺基本工资行：加班费按 0 并出警告，不臆造基数', async () => {
    solo(`${YEAR}-01-01`, 17400);
    const baseItem = hdb.salaryItems.find(i => i.structureId === 'ST1' && i.name === '基本工资')!;
    hdb.salaryItems = hdb.salaryItems.filter(i => i.id !== baseItem.id);
    const st1 = hdb.salaryStructures.find(s => s.id === 'ST1')!;
    st1.itemIds = st1.itemIds.filter(id => id !== baseItem.id);
    lockMonth('T1', M(1), 6);
    const r1 = await makeRun(M(1));
    const r = await runPayroll(r1);
    expect(r.ok, r.msg).toBe(true);
    expect(r.issues.some(i => i.level === 'warn' && i.reason.includes('基本工资'))).toBe(true);
    expect(detailOf(r1).items.find(i => i.name === '加班费')!.amount).toBe(0);
  });
});

describe('奖惩与明细溯源（FR-PAY-05）', () => {
  it('当月 effected 奖惩入明细：奖励进应发、罚款进其他扣款，逐行 source；非当月/未生效不计', async () => {
    solo(`${YEAR}-01-01`, 20000);
    const reward = mkRp({});
    const fine = mkRp({ kind: 'punishment', category: '警告', amount: 200, effectDate: `${M(1)}-12` });
    hdb.rewardPunishments.push(
      reward,
      fine,
      mkRp({ status: 'draft', amount: 999 }),
      mkRp({ effectDate: `${M(2)}-01`, amount: 888 })
    );
    lockMonth('T1', M(1));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    const d = detailOf(r1);
    expect(d.gross).toBe(20500);
    expect(d.otherDeduction).toBe(200);
    expect(d.tax).toBe(465); // (20500-5000)×3%
    expect(d.net).toBe(round2(20500 - 465 - 200));
    expect(d.items.some(i => i.amount === 500 && i.source === `奖惩单${reward.id}`)).toBe(true);
    expect(d.items.some(i => i.amount === -200 && i.source === `奖惩单${fine.id}`)).toBe(true);
    expect(d.items.some(i => i.source.includes('定薪版本'))).toBe(true);
    expect(d.items.some(i => i.name === '个税扣款' && i.amount === -465)).toBe(true);
    // Σitems = net（扣款以负数入行，seed 同口径）
    expect(round2(d.items.reduce((s, i) => s + i.amount, 0))).toBe(d.net);
    expect(d.receipt).toBe(false);
    expect(d.receiptTime).toBe('');
  });
});

describe('状态机与重算（TC-PAY-09/13）', () => {
  it('draft 首算→calculated；重算替换明细不重复、留痕重算前后值掩码', async () => {
    solo(`${YEAR}-01-01`, 20000);
    lockMonth('T1', M(1));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    expect(hdb.payrollRuns[0].status).toBe('calculated');
    const firstDetailId = hdb.payrollDetails[0].id;
    const again = await runPayroll(r1);
    expect(again.ok, again.msg).toBe(true);
    expect(hdb.payrollDetails).toHaveLength(1);
    expect(hdb.payrollDetails[0].id).not.toBe(firstDetailId);
    const log = hdb.changeLogs.find(l => l.entity === 'payrollRun' && l.entityId === r1 && l.field === '重算')!;
    expect(log).toBeTruthy();
    expect(log.before).toContain('****');
    expect(log.after).toContain('****');
    expect(log.before).not.toContain('20000');
    expect(log.after).not.toContain('20000');
  });
  it('状态机全程：draft 禁发放；calculated→approved（预留）禁重算；paid 后重算阻断；archived 终态', async () => {
    solo(`${YEAR}-01-01`, 20000);
    lockMonth('T1', M(1));
    const r1 = await makeRun(M(1));
    expect((await payRun(r1)).ok).toBe(false);
    await runPayroll(r1);
    expect((await approveRun(r1)).ok).toBe(true);
    expect(hdb.payrollRuns[0].status).toBe('approved');
    const blocked = await runPayroll(r1);
    expect(blocked.ok).toBe(false);
    expect((await payRun(r1, `${M(1)}-28 10:00`, '发放凭证.pdf')).ok).toBe(true);
    expect(hdb.payrollRuns[0].status).toBe('paid');
    expect(hdb.payrollRuns[0].paidTime).toBe(`${M(1)}-28 10:00:00`);
    const payLog = hdb.changeLogs.find(l => l.entity === 'payrollRun' && l.entityId === r1 && l.field === '发放登记')!;
    expect(payLog.after).toContain('发放凭证.pdf');
    const r = await runPayroll(r1);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('已发放');
    expect((await archiveRun(r1)).ok).toBe(true);
    expect(hdb.payrollRuns[0].status).toBe('archived');
    expect((await runPayroll(r1)).ok).toBe(false);
    expect((await payRun(r1)).ok).toBe(false);
  });
  it('calculated 直接发放（跳过预留审定）；坏发放时间拒绝零写入', async () => {
    solo(`${YEAR}-01-01`, 20000);
    lockMonth('T1', M(1));
    const r1 = await makeRun(M(1));
    await runPayroll(r1);
    expect((await payRun(r1, '2026/01/28')).ok).toBe(false);
    expect(hdb.payrollRuns[0].status).toBe('calculated');
    expect((await payRun(r1)).ok).toBe(true);
    // 缺省发放时间=本地当前时刻（断言日期+格式，避免秒级时钟竞态）
    expect(hdb.payrollRuns[0].paidTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    expect(hdb.payrollRuns[0].paidTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });
});

describe('R31 越权 / 后台态 syncFailed / R44', () => {
  it('deptManager/employee 直调新建/核算/发放被拒零写入', async () => {
    solo(`${YEAR}-01-01`, 20000);
    lockMonth('T1', M(1));
    const runId = await makeRun(M(1));
    async function expectRoleDenied(): Promise<void> {
      expect((await createRun(M(2), ['D1'])).msg).toContain('无核算权限');
      expect((await runPayroll(runId)).msg).toContain('无核算权限');
      expect((await payRun(runId)).msg).toContain('无核算权限');
      expect((await archiveRun(runId)).msg).toContain('无核算权限');
    }
    setDemoRole('deptManager');
    await expectRoleDenied();
    setDemoRole('employee');
    await expectRoleDenied();
    expect(hdb.payrollRuns).toHaveLength(1);
    expect(hdb.payrollRuns[0].status).toBe('draft');
    expect(hdb.payrollDetails).toHaveLength(0);
  });
  it('后台态新建失败链：专用端点失败不本地双写，重试成功闭环（B4-T2）', async () => {
    solo(`${YEAR}-01-01`, 20000);
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = { payrollRun: [], payrollDetail: [] };
    let failOnce = true;
    vi.mocked(hrCreateRun).mockImplementation(async (cmd: any) => {
      if (failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      const id = '9001';
      backendRows.payrollRun.push({ id, month: cmd.month, scopeDeptIds: cmd.scopeDeptIds, status: 'draft' });
      return id;
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const r1 = await createRun(M(1), ['D1'], 'PYRDRAFT2');
    expect(r1.ok).toBe(false);
    expect(r1.msg).toBe('同步失败，请重试');
    expect(hdb.payrollRuns).toHaveLength(0);
    const r2 = await createRun(M(1), ['D1'], 'PYRDRAFT2');
    expect(r2.ok, r2.msg).toBe(true);
    expect(hdb.payrollRuns.map(r => r.id)).toEqual(['9001']); // 后端雪花 id 回填，非本地草稿 id
    expect(hrCreate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    // 演示态确定性键草稿 id（PYR*）不发后端（后端生成）；数字雪花 id 透传幂等
    expect(vi.mocked(hrCreateRun).mock.calls.every(c => (c[0] as any).draftId === undefined)).toBe(true);
    vi.mocked(hrCreateRun).mockReset();
    vi.mocked(hrList).mockReset().mockResolvedValue([]);
  });
  it('后台态新建数字草稿 id 透传（雪花幂等键，B4-T2）', async () => {
    solo(`${YEAR}-01-01`, 20000);
    setDemoMode(false);
    authMock.allow = true;
    vi.mocked(hrCreateRun).mockResolvedValue('1990000000000000002');
    vi.mocked(hrList).mockResolvedValue([]);
    const r = await createRun(M(2), ['D1'], '1990000000000000002');
    expect(r.ok, r.msg).toBe(true);
    expect(hrCreateRun).toHaveBeenCalledWith(
      expect.objectContaining({ month: M(2), scopeDeptIds: ['D1'], draftId: '1990000000000000002' })
    );
    vi.mocked(hrCreateRun).mockReset();
    vi.mocked(hrList).mockReset().mockResolvedValue([]);
  });
  it('后台态核算 in-flight：并发第二跑被拒（R44），首跑经 hrRunPayroll+回填数组身份判定成功（B4-T2）', async () => {
    solo(`${YEAR}-01-01`, 20000);
    lockMonth('T1', M(1));
    const runId = await makeRun(M(1));
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: Record<string, any[]> = {
      payrollRun: hdb.payrollRuns.map(r => ({ ...r })),
      payrollDetail: []
    };
    vi.mocked(hrRunPayroll).mockImplementation(async (id: string) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const row = backendRows.payrollRun.find(r => r.id === id);
      if (row) row.status = 'calculated';
      return { ok: true, msg: '核算完成', issues: [], detailCount: 0 };
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const p1 = runPayroll(runId);
    const p2 = runPayroll(runId);
    const [a, b] = await Promise.all([p1, p2]);
    expect(b.ok).toBe(false);
    expect(b.msg).toBe('核算写入进行中');
    expect(a.ok, a.msg).toBe(true);
    expect(hrRunPayroll).toHaveBeenCalledTimes(1);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(hdb.payrollRuns[0].status).toBe('calculated');
    // 明细由后端核算服务产出（前端不双写派生数据），此处后端空明细回填仍判成功
    expect(hdb.payrollDetails).toHaveLength(0);
    vi.mocked(hrRunPayroll).mockReset();
    vi.mocked(hrList).mockReset().mockResolvedValue([]);
  });
  it('后台态核算 block 结果：ok=false 携带 issues 原样透传，不回填不本地写（B4-T2）', async () => {
    solo(`${YEAR}-01-01`, 20000);
    const runId = await makeRun(M(1));
    setDemoMode(false);
    authMock.allow = true;
    vi.mocked(hrRunPayroll).mockResolvedValue({
      ok: false,
      msg: '存在 1 项阻断异常，核算未执行',
      issues: [{ userId: 'U1', userName: '张三', level: 'block', reason: '月报未锁定' }],
      detailCount: 0
    });
    const before = hdb.payrollRuns;
    const r = await runPayroll(runId);
    expect(r.ok).toBe(false);
    expect(r.msg).toBe('存在 1 项阻断异常，核算未执行');
    expect(r.issues).toEqual([{ userId: 'U1', userName: '张三', level: 'block', reason: '月报未锁定' }]);
    expect(hdb.payrollRuns).toBe(before);
    expect(hrList).not.toHaveBeenCalled();
    vi.mocked(hrRunPayroll).mockReset();
  });
});

describe('175 人≈200 人规模全量核算（性能口径：历史明细一次索引查 Map；无 run 月投影路径线性扫描）', () => {
  it('锁定当月全员月报后一键核算：明细逐人恒等式 net=应发−五险一金−税−其他扣款，历史 paid 明细不动', async () => {
    const run = hdb.payrollRuns.find(r => r.status === 'draft')!;
    hdb.attendanceMonthly.forEach(m => {
      if (m.month === run.month) {
        m.locked = true;
        m.lockedBy = 'HR';
        m.lockedTime = `${run.month}-01 10:00:00`;
      }
    });
    const paidDetailCount = hdb.payrollDetails.length;
    const expected = hdb.employees.filter(
      e =>
        (e.empStatus === 'regular' || e.empStatus === 'probation') &&
        (PAYROLL_ENTRY_OVERRIDES[e.id] ?? e.entryDate).slice(0, 7) <= run.month
    ).length;
    const r = await runPayroll(run.id);
    expect(r.ok, r.msg).toBe(true);
    const details = hdb.payrollDetails.filter(d => d.runId === run.id);
    expect(details).toHaveLength(expected);
    expect(hdb.payrollDetails).toHaveLength(paidDetailCount + expected);
    for (const d of details) {
      expect(d.net).toBe(round2(d.gross - d.socialPersonal - d.housingFundPersonal - d.tax - d.otherDeduction));
      expect(round2(d.items.reduce((s, i) => s + i.amount, 0))).toBeCloseTo(d.net, 2);
      expect(d.taxProcess.cumulativeIncome).toBeGreaterThanOrEqual(d.gross);
      expect(d.tax).toBeGreaterThanOrEqual(0);
    }
    expect(run.status).toBe('calculated');
  });
});
