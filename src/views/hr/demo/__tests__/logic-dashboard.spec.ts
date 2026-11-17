// src/views/hr/demo/__tests__/logic-dashboard.spec.ts
// 20261117-chenweihua：P4 Task 1 驾驶舱聚合纯函数用例。定值断言分两轨：日期无关维度用种子实算
// 硬编码期望（人数结构/编制/绩效分布/培训覆盖/漏斗在任何运行日值恒定）；日期相关维度（司龄/年龄/
// 考勤异常/成本趋势）种子值随运行日漂移，改用固定夹具钉死期望，种子侧只做独立重算对账与不变量
// （合计=175 等），避免用例随运行日假失败（logic-talent.spec 钉时钟同精神）。
import { describe, expect, it, vi } from 'vitest';
import type { HrDept, HrEmployee, HrHeadcount, HrJobLevel } from '@/types/api/hr/core';
import type { HrAttendanceDaily } from '@/types/api/hr/attendance';
import type { HrPayrollDetail, HrPayrollRun } from '@/types/api/hr/payroll';
import type { HrCandidate, HrPerfTask, HrTrainingEnrollment } from '@/types/api/hr/talent';
import {
  attendanceAnomalyRate,
  dashboardCards,
  headcountStructure,
  headcountUtilization,
  laborCostTrend,
  perfDistribution,
  recruitFunnel,
  trainingCoverage,
  turnoverRate
} from '../logic-dashboard';
import { SEED_TODAY, seedDepts, seedEmployees, seedHeadcounts, seedLevels, seedOnboardings } from '../seed';
import { seedAttendanceDaily } from '../seed-attendance';
import { seedPayrollDetails, seedPayrollRuns } from '../seed-payroll';
import {
  seedCandidates,
  seedInterviews,
  seedOffers,
  seedPerfTasks,
  seedRecruitDemands,
  seedTrainingEnrollments
} from '../seed-talent';

// 最小员工夹具：默认在职正式，字段按需覆盖（只填聚合消费字段，其余取合法空值）。
function emp(p: Partial<HrEmployee> & { id: string }): HrEmployee {
  return {
    employeeNo: '',
    name: p.id,
    sex: '1',
    deptId: 'D1',
    postId: 'P1',
    otherPostIds: [],
    levelId: 'L1',
    empStatus: 'regular',
    entryDate: '2020-01-01',
    formalDate: '',
    probationMonths: 3,
    phone: '',
    email: '',
    idCard: '',
    bankCard: '',
    education: '本科',
    address: '',
    birthday: '1990-01-01',
    workStartDate: '2010-01-01',
    avatar: '',
    accountActive: true,
    leaveDate: '',
    leaveReason: '',
    ...p
  };
}
function run(p: Partial<HrPayrollRun> & { id: string; month: string }): HrPayrollRun {
  return {
    scopeDeptIds: [],
    status: 'paid',
    processInstanceId: '',
    createBy: 'HR',
    createTime: '',
    paidTime: '',
    ...p
  };
}
function detail(p: Partial<HrPayrollDetail> & { id: string; runId: string; net: number }): HrPayrollDetail {
  return {
    userId: 'U1',
    gross: 0,
    socialPersonal: 0,
    housingFundPersonal: 0,
    tax: 0,
    otherDeduction: 0,
    taxProcess: {
      cumulativeIncome: 0,
      cumulativeDeduction: 0,
      cumulativeTaxable: 0,
      rate: 0,
      quickDeduction: 0,
      cumulativeTax: 0,
      prepaid: 0
    },
    items: [],
    receipt: false,
    receiptTime: '',
    ...p
  };
}
function daily(p: Partial<HrAttendanceDaily> & { id: string; date: string }): HrAttendanceDaily {
  return {
    userId: 'U1',
    shiftId: 'SH1',
    status: 'normal',
    workHours: 8,
    lateMinutes: 0,
    earlyMinutes: 0,
    ...p
  };
}
function task(p: Partial<HrPerfTask> & { id: string; period: string; grade: string }): HrPerfTask {
  return {
    planId: 'PP1',
    userId: 'U1',
    items: [],
    selfScore: 0,
    managerScore: 0,
    status: 'confirmed',
    okrRef: '',
    ...p
  };
}
function enrollment(
  p: Partial<HrTrainingEnrollment> & { id: string; userId: string; status: HrTrainingEnrollment['status'] }
): HrTrainingEnrollment {
  return { planId: 'TP1', courseId: 'CO1', score: 0, credits: 0, certificate: [], ...p };
}
function candidate(id: string): HrCandidate {
  return {
    id,
    name: id,
    phone: '',
    email: '',
    channel: '',
    tags: [],
    resumeUrl: '',
    blacklistHit: false,
    talentId: '',
    createTime: ''
  };
}

const DEPTS: HrDept[] = [
  { id: 'D1', parentId: '0', name: '研发', leader: '', orderNum: 1, status: '0' },
  { id: 'D2', parentId: '0', name: '测试', leader: '', orderNum: 2, status: '0' }
];
const LEVELS: HrJobLevel[] = [
  { id: 'L1', code: 'P1', name: '专业P1', sequence: '专业', salaryMin: 0, salaryMax: 0 },
  { id: 'L2', code: 'M1', name: '管理M1', sequence: '管理', salaryMin: 0, salaryMax: 0 }
];
const NOW = '2026-11-17';

describe('headcountStructure 人数结构（在职=regular+probation）', () => {
  const employees = [
    emp({ id: 'a1', deptId: 'D1', levelId: 'L1', entryDate: '2020-03-15', birthday: '1990-06-01', education: '本科' }),
    emp({
      id: 'a2',
      empStatus: 'probation',
      deptId: 'D1',
      levelId: 'L2',
      entryDate: '2026-09-01',
      birthday: '2000-12-31',
      education: '硕士'
    }),
    emp({ id: 'a3', deptId: 'D2', levelId: 'L1', entryDate: '2023-11-17', birthday: '1985-11-17', education: '本科' }),
    emp({ id: 'a4', empStatus: 'left', leaveDate: '2026-10-01' }),
    emp({ id: 'a5', empStatus: 'retired' })
  ];

  it('夹具定值：部门/序列/职级/学历只计在职，桶序随主数据', () => {
    const s = headcountStructure({ employees, depts: DEPTS, levels: LEVELS, now: NOW });
    expect(s.byDept).toEqual([
      { name: '研发', count: 2 },
      { name: '测试', count: 1 }
    ]);
    expect(s.bySequence).toEqual([
      { name: '专业', count: 2 },
      { name: '管理', count: 1 }
    ]);
    expect(s.byLevel).toEqual([
      { name: '专业P1', count: 2 },
      { name: '管理M1', count: 1 }
    ]);
    expect(s.education).toEqual([
      { name: '硕士', count: 1 },
      { name: '本科', count: 2 }
    ]);
  });

  it('夹具定值：司龄/年龄分档（整月/周岁口径，固定轴全档输出含 0）', () => {
    const s = headcountStructure({ employees, depts: DEPTS, levels: LEVELS, now: NOW });
    // a1 司龄 80 月→5-10年、36 岁→36-40；a2 司龄 2 月→<1年、25 岁（生日未到）→25-30；
    // a3 司龄恰 36 月→3-5年下界含等号、恰 41 岁→41-50下界。
    expect(s.tenureBands).toEqual([
      { name: '<1年', count: 1 },
      { name: '1-3年', count: 0 },
      { name: '3-5年', count: 1 },
      { name: '5-10年', count: 1 },
      { name: '≥10年', count: 0 }
    ]);
    expect(s.ageBands).toEqual([
      { name: '<25', count: 0 },
      { name: '25-30', count: 1 },
      { name: '31-35', count: 0 },
      { name: '36-40', count: 1 },
      { name: '41-50', count: 1 },
      { name: '>50', count: 0 }
    ]);
  });

  it('司龄整月边界：差 1 天不满 12 整月落 <1年，满 12/60/120 整月归高档', () => {
    const mk = (entryDate: string) =>
      headcountStructure({
        employees: [emp({ id: 'b', entryDate })],
        depts: DEPTS,
        levels: LEVELS,
        now: NOW
      }).tenureBands.find(b => b.count > 0)!.name;
    expect(mk('2025-11-18')).toBe('<1年');
    expect(mk('2025-11-17')).toBe('1-3年');
    expect(mk('2021-11-17')).toBe('5-10年');
    expect(mk('2016-11-17')).toBe('≥10年');
  });

  it('周岁边界：生日当天进新档，前一天仍留旧档', () => {
    const mk = (birthday: string) =>
      headcountStructure({
        employees: [emp({ id: 'b', birthday })],
        depts: DEPTS,
        levels: LEVELS,
        now: NOW
      }).ageBands.find(b => b.count > 0)!.name;
    expect(mk('2001-11-18')).toBe('<25');
    expect(mk('2001-11-17')).toBe('25-30');
  });

  it('未来入职/生日（差值为负）入未知档，不误归最高档（非法入未知口径）', () => {
    const s = headcountStructure({
      employees: [emp({ id: 'f', entryDate: '2026-11-18', birthday: '2027-01-01' })],
      depts: DEPTS,
      levels: LEVELS,
      now: NOW
    });
    expect(s.tenureBands.find(b => b.name === '≥10年')!.count).toBe(0);
    expect(s.tenureBands.at(-1)).toEqual({ name: '未知', count: 1 });
    expect(s.ageBands.find(b => b.name === '>50')!.count).toBe(0);
    expect(s.ageBands.at(-1)).toEqual({ name: '未知', count: 1 });
  });

  it('归属/日期缺失入未知桶不丢人数：未知部门/序列/职级/学历/司龄/年龄', () => {
    const s = headcountStructure({
      employees: [emp({ id: 'x', deptId: 'DX', levelId: 'LX', education: '', entryDate: '', birthday: '' })],
      depts: DEPTS,
      levels: LEVELS,
      now: NOW
    });
    expect(s.byDept).toEqual([{ name: '未知部门', count: 1 }]);
    expect(s.bySequence).toEqual([{ name: '未知序列', count: 1 }]);
    expect(s.byLevel).toEqual([{ name: '未知职级', count: 1 }]);
    expect(s.education).toEqual([{ name: '未知', count: 1 }]);
    expect(s.tenureBands.at(-1)).toEqual({ name: '未知', count: 1 });
    expect(s.ageBands.at(-1)).toEqual({ name: '未知', count: 1 });
  });

  it('空数据：维度桶为空，分档轴仍全档输出 0（空态不塌陷）', () => {
    const s = headcountStructure({ employees: [], depts: DEPTS, levels: LEVELS, now: NOW });
    expect(s.byDept).toEqual([]);
    expect(s.bySequence).toEqual([]);
    expect(s.byLevel).toEqual([]);
    expect(s.education).toEqual([]);
    expect(s.tenureBands).toHaveLength(5);
    expect(s.tenureBands.every(b => b.count === 0)).toBe(true);
    expect(s.ageBands).toHaveLength(6);
    expect(s.ageBands.every(b => b.count === 0)).toBe(true);
  });

  it('now 缺省取本地今日（与 SEED_TODAY/localTimestamp 同口径）', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 17, 12, 0, 0));
    try {
      const s = headcountStructure({
        employees: [emp({ id: 'b', entryDate: '2025-11-18' })],
        depts: DEPTS,
        levels: LEVELS
      });
      expect(s.tenureBands[0]).toEqual({ name: '<1年', count: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('种子实算（日期无关维度）：200 人中在职 175，部门/序列/职级/学历定值', () => {
    const s = headcountStructure({ employees: seedEmployees, depts: seedDepts, levels: seedLevels, now: SEED_TODAY });
    expect(s.byDept).toEqual([
      { name: '总经办', count: 15 },
      { name: '人力资源部', count: 15 },
      { name: '财务部', count: 15 },
      { name: '研发中心', count: 15 },
      { name: '测试部', count: 15 },
      { name: '产品部', count: 15 },
      { name: '市场部', count: 15 },
      { name: '销售部', count: 14 },
      { name: '华东销售部', count: 14 },
      { name: '华南销售部', count: 14 },
      { name: '运营部', count: 14 },
      { name: '行政部', count: 14 }
    ]);
    expect(s.bySequence).toEqual([
      { name: '专业', count: 75 },
      { name: '管理', count: 44 },
      { name: '技术', count: 42 },
      { name: '操作', count: 14 }
    ]);
    expect(s.byLevel).toEqual([
      { name: '专业P1', count: 15 },
      { name: '专业P2', count: 15 },
      { name: '专业P3', count: 15 },
      { name: '专业P4', count: 15 },
      { name: '专业P5', count: 15 },
      { name: '管理M1', count: 15 },
      { name: '管理M2', count: 15 },
      { name: '管理M3', count: 14 },
      { name: '技术T1', count: 14 },
      { name: '技术T2', count: 14 },
      { name: '技术T3', count: 14 },
      { name: '操作O1', count: 14 }
    ]);
    expect(s.education).toEqual([
      { name: '博士', count: 43 },
      { name: '硕士', count: 44 },
      { name: '本科', count: 44 },
      { name: '大专', count: 44 }
    ]);
  });

  it('种子实算（日期相关维度）：试用期 25 人必落 <1年，司龄/年龄合计闭合 175', () => {
    const s = headcountStructure({ employees: seedEmployees, depts: seedDepts, levels: seedLevels, now: SEED_TODAY });
    // 试用期入职 -60..-31 天恒 <1 年；正式最早入职上年 1 月 1 日，任何运行日都已满 1 整年。
    expect(s.tenureBands.find(b => b.name === '<1年')!.count).toBe(25);
    expect(s.tenureBands.reduce((sum, b) => sum + b.count, 0)).toBe(175);
    expect(s.ageBands.reduce((sum, b) => sum + b.count, 0)).toBe(175);
  });
});

describe('turnoverRate 离职率（当月离职/月平均在职）', () => {
  it('夹具定值：月初/月末在职均值做分母，当月离职做分子', () => {
    const employees = [
      emp({ id: 'e1', entryDate: '2020-01-01' }),
      emp({ id: 'e2', empStatus: 'left', entryDate: '2021-01-01', leaveDate: '2026-10-15' }),
      emp({ id: 'e3', empStatus: 'left', entryDate: '2026-10-10', leaveDate: '2026-10-20' }),
      emp({ id: 'e4', entryDate: '2026-10-05' }),
      emp({ id: 'e5', empStatus: 'retired', entryDate: '2010-01-01' })
    ];
    // 月初在职 e1/e2=2，月末在职 e1/e4=2，avg=2；当月离职 e2/e3=2 → 100%。
    expect(turnoverRate({ employees, month: '2026-10' })).toEqual({ rate: 100, left: 2, avg: 2 });
  });

  it('月末边界：离职日=月末当天不计月末在职，次月 1 日仍计；avg 允许 .5', () => {
    const employees = [
      emp({ id: 'e1', entryDate: '2020-01-01' }),
      emp({ id: 'e2', empStatus: 'left', entryDate: '2020-01-01', leaveDate: '2026-10-31' })
    ];
    expect(turnoverRate({ employees, month: '2026-10' })).toEqual({ rate: 66.67, left: 1, avg: 1.5 });
    const next = [
      emp({ id: 'e1', entryDate: '2020-01-01' }),
      emp({ id: 'e2', empStatus: 'left', entryDate: '2020-01-01', leaveDate: '2026-11-01' })
    ];
    expect(turnoverRate({ employees: next, month: '2026-10' })).toEqual({ rate: 0, left: 0, avg: 2 });
  });

  it('零分母：无人在职 rate=null 不臆造 0%；当月入离职 avg=0 仍计数 left', () => {
    expect(turnoverRate({ employees: [], month: '2026-10' })).toEqual({ rate: null, left: 0, avg: 0 });
    const inOut = [emp({ id: 'e', empStatus: 'left', entryDate: '2026-10-10', leaveDate: '2026-10-20' })];
    expect(turnoverRate({ employees: inOut, month: '2026-10' })).toEqual({ rate: null, left: 1, avg: 0 });
  });

  it('退休不计在职基数（无离职日期投影，计入口径会虚增分母）', () => {
    const employees = [emp({ id: 'r', empStatus: 'retired', entryDate: '2010-01-01' })];
    expect(turnoverRate({ employees, month: '2026-10' })).toEqual({ rate: null, left: 0, avg: 0 });
  });

  it('种子实算：远未来月全员在职（离职者已被离职日排除）→ rate 0/avg 175；远过去月无人入职 → null', () => {
    expect(turnoverRate({ employees: seedEmployees, month: '2099-12' })).toEqual({ rate: 0, left: 0, avg: 175 });
    expect(turnoverRate({ employees: seedEmployees, month: '2000-01' })).toEqual({ rate: null, left: 0, avg: 0 });
  });

  it('种子对账：当月离职数与独立过滤一致（离职日随运行日漂移，不硬编码）', () => {
    const month = SEED_TODAY.slice(0, 7);
    const left = seedEmployees.filter(e => e.empStatus === 'left' && e.leaveDate.slice(0, 7) === month).length;
    const r = turnoverRate({ employees: seedEmployees, month });
    expect(r.left).toBe(left);
    expect(r.avg).toBeGreaterThanOrEqual(175);
  });
});

describe('headcountUtilization 编制使用率（消费 headcountUsage 口径）', () => {
  const headcounts: HrHeadcount[] = [
    { id: 'HC1', deptId: 'D1', postId: 'P1', year: 2025, count: 5, reason: '' },
    { id: 'HC2', deptId: 'D1', postId: 'P1', year: 2026, count: 2, reason: '' },
    { id: 'HC3', deptId: 'D2', postId: 'P2', year: 2026, count: 1, reason: '' }
  ];
  const employees = [
    emp({ id: 'u1' }),
    emp({ id: 'u2' }),
    emp({ id: 'u3', empStatus: 'probation' }),
    emp({ id: 'u4', deptId: 'D2', postId: 'P2' }),
    emp({ id: 'u5', deptId: 'D3', postId: 'P3' }),
    emp({ id: 'u6', empStatus: 'left', leaveDate: '2026-10-01' })
  ];

  it('夹具定值：同键多年度取最新年度；无编制行岗位不计 used；超编按键钳 0 累加', () => {
    // D1/P1 取 2026 编制 2、在职 3（超 1）；D2/P2 编制 1、在职 1；D3/P3 无编制行不计。
    expect(headcountUtilization({ headcounts, employees })).toEqual({ used: 4, total: 3, rate: 133.33, over: 1 });
  });

  it('零分母：无编制行 total=0 → rate=null，used/over 均为 0', () => {
    expect(headcountUtilization({ headcounts: [], employees })).toEqual({ used: 0, total: 0, rate: null, over: 0 });
  });

  it('种子实算：22 条编制键 total=107，在职占用 used=12，无超编', () => {
    expect(headcountUtilization({ headcounts: seedHeadcounts, employees: seedEmployees })).toEqual({
      used: 12,
      total: 107,
      rate: 11.21,
      over: 0
    });
  });
});

describe('attendanceAnomalyRate 考勤异常率（异常日/应出勤日）', () => {
  it('夹具定值：late/early/absent/missing 计异常，leave 计分母不计分子，rest 与外月不计', () => {
    const rows = [
      ...Array.from({ length: 5 }, (_, i) => daily({ id: `n${i}`, date: '2026-10-10' })),
      daily({ id: 'l1', date: '2026-10-11', status: 'late' }),
      daily({ id: 'e1', date: '2026-10-12', status: 'early' }),
      daily({ id: 'a1', date: '2026-10-13', status: 'absent' }),
      daily({ id: 'm1', date: '2026-10-14', status: 'missing' }),
      daily({ id: 'v1', date: '2026-10-15', status: 'leave' }),
      daily({ id: 'r1', date: '2026-10-17', status: 'rest' }),
      daily({ id: 'r2', date: '2026-10-18', status: 'rest' }),
      daily({ id: 'x1', date: '2026-09-30', status: 'late' })
    ];
    expect(attendanceAnomalyRate({ daily: rows, month: '2026-10' })).toBe(40);
  });

  it('零分母：空数据/全休息日 → null 不臆造 0%', () => {
    expect(attendanceAnomalyRate({ daily: [], month: '2026-10' })).toBeNull();
    expect(
      attendanceAnomalyRate({ daily: [daily({ id: 'r', date: '2026-10-17', status: 'rest' })], month: '2026-10' })
    ).toBeNull();
  });

  it('种子对账：当月异常率与独立过滤重算一致（日汇总随运行日漂移，不硬编码）', () => {
    const month = SEED_TODAY.slice(0, 7);
    const rows = seedAttendanceDaily.filter(d => d.date.slice(0, 7) === month);
    const should = rows.filter(d => d.status !== 'rest').length;
    const anomaly = rows.filter(d => ['late', 'early', 'absent', 'missing'].includes(d.status)).length;
    expect(attendanceAnomalyRate({ daily: seedAttendanceDaily, month })).toBe(
      Math.round((anomaly / should) * 10000) / 100
    );
  });
});

describe('laborCostTrend 人力成本趋势（消费 monthlyCost paid/archived 净 pay 口径）', () => {
  it('夹具定值：同月 paid+archived 累加，draft 不计，无核算月 cost=0，输出序随 months', () => {
    const runs = [
      run({ id: 'r1', month: '2026-09', status: 'paid' }),
      run({ id: 'r2', month: '2026-09', status: 'archived' }),
      run({ id: 'r3', month: '2026-09', status: 'draft' }),
      run({ id: 'r4', month: '2026-10', status: 'paid' })
    ];
    const details = [
      detail({ id: 'd1', runId: 'r1', net: 100.1 }),
      detail({ id: 'd2', runId: 'r2', net: 200.2 }),
      detail({ id: 'd3', runId: 'r3', net: 999 }),
      detail({ id: 'd4', runId: 'r4', net: 50 })
    ];
    expect(laborCostTrend({ runs, details, months: ['2026-09', '2026-10', '2026-11'] })).toEqual([
      { month: '2026-09', cost: 300.3 },
      { month: '2026-10', cost: 50 },
      { month: '2026-11', cost: 0 }
    ]);
  });

  it('NaN 守卫：脏明细 net 非有限不产出 NaN 成本（边界逐条净化按 0 参与）', () => {
    const runs = [run({ id: 'r', month: '2026-09' })];
    const details = [detail({ id: 'd', runId: 'r', net: Number.NaN })];
    const trend = laborCostTrend({ runs, details, months: ['2026-09'] });
    expect(trend).toEqual([{ month: '2026-09', cost: 0 }]);
    expect(Number.isFinite(trend[0].cost)).toBe(true);
  });

  it('NaN 逐条净化：单条脏 net 不吞同月合法明细（100+NaN→100），不改入参', () => {
    const runs = [run({ id: 'r', month: '2026-09' })];
    const dirty = detail({ id: 'd2', runId: 'r', net: Number.NaN });
    const details = [detail({ id: 'd1', runId: 'r', net: 100 }), dirty];
    expect(laborCostTrend({ runs, details, months: ['2026-09'] })).toEqual([{ month: '2026-09', cost: 100 }]);
    expect(Number.isNaN(dirty.net)).toBe(true);
  });

  it('空数据：months 逐月输出 cost=0，不丢月份轴', () => {
    expect(laborCostTrend({ runs: [], details: [], months: ['2026-09', '2026-10'] })).toEqual([
      { month: '2026-09', cost: 0 },
      { month: '2026-10', cost: 0 }
    ]);
    expect(laborCostTrend({ runs: [], details: [], months: [] })).toEqual([]);
  });

  it('种子对账：三个月趋势与独立净 pay 重算一致，当月 draft 无明细 cost=0', () => {
    const months = seedPayrollRuns.map(r => r.month);
    const expected = months.map(m => {
      const ids = new Set(
        seedPayrollRuns.filter(r => r.month === m && (r.status === 'paid' || r.status === 'archived')).map(r => r.id)
      );
      const net = seedPayrollDetails.filter(d => ids.has(d.runId)).reduce((s, d) => s + d.net, 0);
      return { month: m, cost: Math.round(net * 100) / 100 };
    });
    const trend = laborCostTrend({ runs: seedPayrollRuns, details: seedPayrollDetails, months });
    expect(trend).toEqual(expected);
    expect(trend.at(-1)!.cost).toBe(0);
    expect(trend[0].cost).toBeGreaterThan(0);
  });
});

describe('perfDistribution 绩效等级分布（按 period 过滤）', () => {
  it('夹具定值：未评级不计入，S/A/B/C/D 规范序，未知等级排后，外期不计', () => {
    const tasks = [
      task({ id: 't1', period: '2026-Q4', grade: 'B' }),
      task({ id: 't2', period: '2026-Q4', grade: 'A' }),
      task({ id: 't3', period: '2026-Q4', grade: 'S' }),
      task({ id: 't4', period: '2026-Q4', grade: 'A' }),
      task({ id: 't5', period: '2026-Q4', grade: '' }),
      task({ id: 't6', period: '2026-Q4', grade: 'X' }),
      task({ id: 't7', period: '2026-Q3', grade: 'S' })
    ];
    expect(perfDistribution({ tasks, period: '2026-Q4' })).toEqual([
      { grade: 'S', count: 1 },
      { grade: 'A', count: 2 },
      { grade: 'B', count: 1 },
      { grade: 'X', count: 1 }
    ]);
  });

  it('空数据/无匹配期：返回空数组（空态由展示侧承担）', () => {
    expect(perfDistribution({ tasks: [], period: '2026-Q4' })).toEqual([]);
    expect(perfDistribution({ tasks: [task({ id: 't', period: '2026-Q3', grade: 'S' })], period: '2026-Q4' })).toEqual(
      []
    );
  });

  it('种子实算：当季 40 任务已评级 24（校准组 S 超配是 P3 冻结靶），分布定值', () => {
    const period = `${SEED_TODAY.slice(0, 4)}-Q${Math.floor((Number(SEED_TODAY.slice(5, 7)) - 1) / 3) + 1}`;
    expect(perfDistribution({ tasks: seedPerfTasks, period })).toEqual([
      { grade: 'S', count: 9 },
      { grade: 'A', count: 6 },
      { grade: 'B', count: 5 },
      { grade: 'C', count: 2 },
      { grade: 'D', count: 2 }
    ]);
  });
});

describe('trainingCoverage 培训覆盖（completed 去重人数/在职人数，学分消费 creditsSum）', () => {
  const employees = [
    emp({ id: 'u1' }),
    emp({ id: 'u2' }),
    emp({ id: 'u3' }),
    emp({ id: 'u4' }),
    emp({ id: 'u5', empStatus: 'left', leaveDate: '2026-10-01' })
  ];

  it('夹具定值：covered 只计 completed 去重在职，人均学分=学分合计/覆盖人数', () => {
    const enrollments = [
      enrollment({ id: 'te1', userId: 'u1', status: 'completed', credits: 2 }),
      enrollment({ id: 'te2', userId: 'u1', status: 'completed', credits: 3 }),
      enrollment({ id: 'te3', userId: 'u2', status: 'attended' }),
      enrollment({ id: 'te4', userId: 'u3', status: 'cancelled' }),
      enrollment({ id: 'te5', userId: 'u4', status: 'completed' }),
      enrollment({ id: 'te6', userId: 'u5', status: 'completed', credits: 10 })
    ];
    // u1/u4 覆盖（u5 离职不计且其学分不入合计）；rate=2/4=50%；avgCredits=(2+3+0)/2=2.5。
    expect(trainingCoverage({ enrollments, employees })).toEqual({ covered: 2, rate: 50, avgCredits: 2.5 });
  });

  it('零分母：无在职 → rate/avgCredits 均 null；有在职无覆盖 → rate 0、avgCredits null', () => {
    expect(trainingCoverage({ enrollments: [], employees: [] })).toEqual({ covered: 0, rate: null, avgCredits: null });
    expect(trainingCoverage({ enrollments: [], employees })).toEqual({ covered: 0, rate: 0, avgCredits: null });
  });

  it('NaN 学分守卫：creditsSum num 口径按 0 参与，不传染人均', () => {
    const enrollments = [enrollment({ id: 'te', userId: 'u1', status: 'completed', credits: Number.NaN })];
    expect(trainingCoverage({ enrollments, employees })).toEqual({ covered: 1, rate: 25, avgCredits: 0 });
  });

  it('种子实算：20 人报名中 15 人有完成记录，覆盖 175 在职的 8.57%，学分合计 31 人均 2.07', () => {
    expect(trainingCoverage({ enrollments: seedTrainingEnrollments, employees: seedEmployees })).toEqual({
      covered: 15,
      rate: 8.57,
      avgCredits: 2.07
    });
  });
});

describe('recruitFunnel 招聘漏斗（消费 funnelRates）', () => {
  it('种子实算：需求 17→候选 50→面试 10（去重）→Offer 8→入职 5，转化率定值', () => {
    expect(
      recruitFunnel({
        demands: seedRecruitDemands,
        candidates: seedCandidates,
        interviews: seedInterviews,
        offers: seedOffers,
        onboardings: seedOnboardings
      })
    ).toEqual([
      { name: '需求人数', count: 17, rate: null },
      { name: '候选人', count: 50, rate: 294.12 },
      { name: '面试', count: 10, rate: 20 },
      { name: 'Offer', count: 8, rate: 80 },
      { name: '入职', count: 5, rate: 62.5 }
    ]);
  });

  it('空数据：五阶段全 0，转化率全 null（首阶段无前项、前阶段 0 分母）', () => {
    expect(recruitFunnel({ demands: [], candidates: [], interviews: [], offers: [], onboardings: [] })).toEqual([
      { name: '需求人数', count: 0, rate: null },
      { name: '候选人', count: 0, rate: null },
      { name: '面试', count: 0, rate: null },
      { name: 'Offer', count: 0, rate: null },
      { name: '入职', count: 0, rate: null }
    ]);
  });

  it('零分母链：无需求时候选人转化率 null 不臆造；面试按候选人去重', () => {
    const stages = recruitFunnel({
      demands: [],
      candidates: [candidate('c1'), candidate('c2')],
      interviews: [
        {
          id: 'iv1',
          candidateId: 'c1',
          postingId: 'JP1',
          round: 1,
          interviewerId: 'U1',
          time: '',
          location: '',
          status: 'done',
          scores: [],
          comment: ''
        },
        {
          id: 'iv2',
          candidateId: 'c1',
          postingId: 'JP1',
          round: 2,
          interviewerId: 'U1',
          time: '',
          location: '',
          status: 'done',
          scores: [],
          comment: ''
        }
      ],
      offers: [],
      onboardings: []
    });
    expect(stages[1]).toEqual({ name: '候选人', count: 2, rate: null });
    expect(stages[2]).toEqual({ name: '面试', count: 1, rate: 50 });
  });
});

describe('dashboardCards 卡片矩阵（值透传+下钻路由映射）', () => {
  const args = {
    activeCount: 175,
    turnoverRate: 1.14,
    utilizationRate: 11.21,
    anomalyRate: 14.95,
    monthCost: 2466845.35,
    trainingRate: 8.57,
    alertCount: 2
  };

  it('定值：7 张卡固定顺序，drillPath 映射 /hr 既有列表路由', () => {
    expect(dashboardCards(args)).toEqual([
      { key: 'headcount', label: '在职人数', value: 175, drillPath: '/hr/core/roster' },
      { key: 'turnover', label: '当月离职率（%）', value: 1.14, drillPath: '/hr/core/offboarding' },
      { key: 'utilization', label: '编制使用率（%）', value: 11.21, drillPath: '/hr/core/org' },
      { key: 'anomaly', label: '考勤异常率（%）', value: 14.95, drillPath: '/hr/attendance/exception' },
      { key: 'laborCost', label: '当月人力成本（元）', value: 2466845.35, drillPath: '/hr/payroll/bank-export' },
      { key: 'training', label: '培训覆盖率（%）', value: 8.57, drillPath: '/hr/training/record' },
      { key: 'alert', label: '合同证照到期预警', value: 2, drillPath: '/hr/core/reminder' }
    ]);
  });

  it('零分母 null 透传：展示侧落「—」，不在卡片层臆造 0', () => {
    const cards = dashboardCards({
      activeCount: 0,
      turnoverRate: null,
      utilizationRate: null,
      anomalyRate: null,
      monthCost: 0,
      trainingRate: null,
      alertCount: 0
    });
    expect(cards.map(c => c.value)).toEqual([0, null, null, null, 0, null, 0]);
  });

  it('NaN 守卫：非有限值收敛 null，不把 NaN 渲染上卡片', () => {
    const cards = dashboardCards({ ...args, activeCount: Number.NaN, monthCost: Number.POSITIVE_INFINITY });
    expect(cards[0].value).toBeNull();
    expect(cards[4].value).toBeNull();
  });
});
