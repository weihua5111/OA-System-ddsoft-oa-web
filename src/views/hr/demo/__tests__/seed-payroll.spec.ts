// src/views/hr/demo/__tests__/seed-payroll.spec.ts
// 20261116-chenweihua：P2 Task 1 种子验收——规模/边界（U7 跨档/U8 下限/U9 上限/U10 三月入职）/
// 引用完整性/确定性，期望值全部由 SEED_TODAY 推导，保证任何运行日可复现（与 seed-attendance.spec 同口径）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as seed from '../seed';
import * as att from '../seed-attendance';
import * as pay from '../seed-payroll';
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
const SEED_YEAR = Number(seed.SEED_TODAY.slice(0, 4));
const SALES_DEPTS = ['D8', 'D9', 'D10'];

function monthOf(offset: number): string {
  const d = new Date(Date.UTC(SEED_YEAR, Number(seed.SEED_TODAY.slice(5, 7)) - 1 - offset, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function entryOf(e: (typeof active)[number]): string {
  return pay.PAYROLL_ENTRY_OVERRIDES[e.id] ?? e.entryDate;
}
// 任职月数口径：入职年起算，跨年取当年已历月数；入职月晚于核算月→0（未入职无明细）。
function monthsWorked(entry: string, month: string): number {
  const ey = Number(entry.slice(0, 4));
  const ry = Number(month.slice(0, 4));
  const rm = Number(month.slice(5, 7));
  if (ey > ry) return 0;
  if (ey < ry) return rm;
  return rm - Number(entry.slice(5, 7)) + 1;
}
function profileOf(userId: string) {
  return pay.seedSalaryProfiles.find(p => p.userId === userId)!;
}
function versionsOf(userId: string) {
  const p = profileOf(userId);
  return pay.seedSalaryProfileVersions.filter(v => v.profileId === p.id);
}
function currentVersionOf(userId: string) {
  const p = profileOf(userId);
  return pay.seedSalaryProfileVersions.find(v => v.id === p.currentVersionId)!;
}
function structureItemsOf(userId: string) {
  return pay.seedSalaryItems.filter(item => item.structureId === profileOf(userId).structureId);
}
function baseSalaryOf(userId: string): number {
  const baseItem = structureItemsOf(userId).find(item => item.name === '基本工资')!;
  return currentVersionOf(userId).items.find(x => x.itemId === baseItem.id)!.amount;
}
function enrollmentOf(userId: string) {
  return pay.seedSocialEnrollments.find(en => en.userId === userId)!;
}
function schemeOf(userId: string) {
  const en = enrollmentOf(userId);
  return pay.seedSocialSchemes.find(s => s.id === en.schemeId)!;
}
function specialOf(userId: string, year: number): number {
  return pay.seedTaxDeductions
    .filter(d => d.userId === userId && d.reviewed && d.year === year)
    .reduce((s, d) => s + d.monthlyAmount, 0);
}
function personalOf(userId: string): { social: number; fund: number } {
  const en = enrollmentOf(userId);
  const s = schemeOf(userId);
  return {
    social: round2(en.base * (s.pension.personal + s.medical.personal + s.unemployment.personal)),
    fund: round2(en.base * s.housingFund.personal)
  };
}
// U7 边界推导：月应纳税所得额 = 应税收入 − 5000 − 三险一金个人 − 专项附加（reviewed）。
function monthlyTaxableOf(userId: string): number {
  const taxableIds = new Set(
    structureItemsOf(userId)
      .filter(item => item.kind === 'earning' && item.taxable)
      .map(item => item.id)
  );
  const gross = currentVersionOf(userId)
    .items.filter(x => taxableIds.has(x.itemId))
    .reduce((s, x) => s + x.amount, 0);
  const { social, fund } = personalOf(userId);
  return round2(gross - 5000 - social - fund - specialOf(userId, SEED_YEAR));
}
const TAX_ROWS: [number, number, number][] = [
  [36000, 0.03, 0],
  [144000, 0.1, 2520],
  [300000, 0.2, 16920],
  [420000, 0.25, 31920],
  [660000, 0.3, 52920],
  [960000, 0.35, 85920],
  [Number.POSITIVE_INFINITY, 0.45, 181920]
];
function bracketOf(taxable: number): [number, number, number] {
  return TAX_ROWS.find(([upTo]) => taxable <= upTo)!;
}
function detailsOf(runId: string) {
  return pay.seedPayrollDetails.filter(d => d.runId === runId);
}
function expectedUserIds(month: string): Set<string> {
  return new Set(active.filter(e => monthsWorked(entryOf(e), month) >= 1).map(e => e.id));
}

describe('hr payroll seed 规模', () => {
  it('结构 2：标准 7 项（基本工资/岗位工资/绩效工资/加班费/津贴/社保扣款/个税扣款），销售 8 项含提成', () => {
    expect(pay.seedSalaryStructures.length).toBe(2);
    expect(pay.seedSalaryItems.length).toBe(15);
    const std = pay.seedSalaryStructures.find(s => s.id === 'ST1')!;
    const sales = pay.seedSalaryStructures.find(s => s.id === 'ST2')!;
    const namesOf = (ids: string[]) => ids.map(id => pay.seedSalaryItems.find(item => item.id === id)!.name);
    expect(namesOf(std.itemIds)).toEqual([
      '基本工资',
      '岗位工资',
      '绩效工资',
      '加班费',
      '津贴',
      '社保扣款',
      '个税扣款'
    ]);
    expect(namesOf(sales.itemIds)).toEqual([
      '基本工资',
      '岗位工资',
      '绩效工资',
      '加班费',
      '津贴',
      '提成',
      '社保扣款',
      '个税扣款'
    ]);
    // 项↔结构双向一致：item.structureId 与 structure.itemIds 互为镜像
    pay.seedSalaryStructures.forEach(s => {
      s.itemIds.forEach(id => {
        expect(pay.seedSalaryItems.find(item => item.id === id)!.structureId).toBe(s.id);
      });
    });
    pay.seedSalaryItems.forEach(item => {
      const s = pay.seedSalaryStructures.find(x => x.id === item.structureId)!;
      expect(s.itemIds).toContain(item.id);
    });
    const baseItems = pay.seedSalaryItems.filter(item => item.name === '基本工资');
    baseItems.forEach(item => expect(item.socialBase).toBe(true));
    pay.seedSalaryItems.filter(item => item.kind === 'deduction').forEach(item => expect(item.taxable).toBe(false));
  });
  it('定薪 = 在职 175 人 × 2 版本链（入职定薪 + 年度调薪），currentVersion 指向生效最新版', () => {
    // 钉死 P0 在职口径规模，防上游种子漂移导致薪酬种子静默缩水
    expect(active.length).toBe(175);
    expect(pay.seedSalaryProfiles.length).toBe(active.length);
    expect(pay.seedSalaryProfileVersions.length).toBe(active.length * 2);
    expect(new Set(pay.seedSalaryProfiles.map(p => p.userId))).toEqual(activeIds);
    active.forEach(e => {
      const p = profileOf(e.id);
      const expectedStructure = SALES_DEPTS.includes(e.deptId) ? 'ST2' : 'ST1';
      expect(p.structureId).toBe(expectedStructure);
      const [v1, v2] = versionsOf(e.id);
      expect(v1.sourceDoc).toBe('入职定薪');
      expect(v2.sourceDoc).toBe('年度调薪');
      expect(v1.effectDate).toBe(entryOf(e));
      expect(v2.effectDate > v1.effectDate).toBe(true);
      const latest = v2.effectDate <= seed.SEED_TODAY ? v2 : v1;
      expect(p.currentVersionId).toBe(latest.id);
      // 版本明细覆盖结构全部薪资项
      const itemIds = new Set(structureItemsOf(e.id).map(item => item.id));
      [v1, v2].forEach(v => {
        expect(new Set(v.items.map(x => x.itemId))).toEqual(itemIds);
      });
      // 调薪只动基本工资 +1000（与 P0 salaryHistory 双投影金额口径对齐）
      const baseItem = structureItemsOf(e.id).find(item => item.name === '基本工资')!;
      const b1 = v1.items.find(x => x.itemId === baseItem.id)!.amount;
      const b2 = v2.items.find(x => x.itemId === baseItem.id)!.amount;
      expect(b2 - b1).toBe(1000);
    });
  });
  it('社保方案 2（北京/上海，年度=种子年）：比例 0-1、基数上下限合法、公积金单位=个人', () => {
    expect(pay.seedSocialSchemes.length).toBe(2);
    expect(pay.seedSocialSchemes.map(s => s.city)).toEqual(['北京', '上海']);
    pay.seedSocialSchemes.forEach(s => {
      expect(s.year).toBe(SEED_YEAR);
      expect(s.baseMin).toBeGreaterThan(0);
      expect(s.baseMax).toBeGreaterThan(s.baseMin);
      const rates = [
        s.pension.unit,
        s.pension.personal,
        s.medical.unit,
        s.medical.personal,
        s.unemployment.unit,
        s.unemployment.personal,
        s.injury.unit,
        s.maternity.unit,
        s.housingFund.unit,
        s.housingFund.personal
      ];
      rates.forEach(r => {
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(1);
      });
      expect(s.pension.personal).toBe(0.08);
      expect(s.housingFund.unit).toBe(s.housingFund.personal);
    });
  });
  it('参保 = 在职 175 人 × 方案，基数 = 当前定薪基本工资钳位，起月 = 入职月', () => {
    expect(pay.seedSocialEnrollments.length).toBe(active.length);
    expect(new Set(pay.seedSocialEnrollments.map(en => en.userId))).toEqual(activeIds);
    active.forEach(e => {
      const en = enrollmentOf(e.id);
      const s = schemeOf(e.id);
      const expected = Math.min(Math.max(baseSalaryOf(e.id), s.baseMin), s.baseMax);
      expect(en.base).toBe(expected);
      expect(en.base).toBeGreaterThanOrEqual(s.baseMin);
      expect(en.base).toBeLessThanOrEqual(s.baseMax);
      expect(en.startMonth).toBe(entryOf(e).slice(0, 7));
      expect(en.endMonth).toBe('');
    });
  });
  it('专项扣除抽样 30 人 × 1-2 项：7 类合法、同人同类同年不重复、审核态混合、边界四人不抽样', () => {
    const users = new Set(pay.seedTaxDeductions.map(d => d.userId));
    expect(users.size).toBe(30);
    const kinds = ['子女教育', '继续教育', '大病医疗', '住房贷款利息', '住房租金', '赡养老人', '3岁以下婴幼儿照护'];
    const seen = new Set<string>();
    pay.seedTaxDeductions.forEach(d => {
      expect(activeIds.has(d.userId)).toBe(true);
      expect(kinds).toContain(d.kind);
      expect(d.monthlyAmount).toBeGreaterThan(0);
      expect(d.year).toBe(SEED_YEAR);
      const key = `${d.userId}|${d.kind}|${d.year}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    });
    users.forEach(id => {
      const count = pay.seedTaxDeductions.filter(d => d.userId === id).length;
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(2);
    });
    expect(pay.seedTaxDeductions.some(d => d.reviewed)).toBe(true);
    expect(pay.seedTaxDeductions.some(d => !d.reviewed)).toBe(true);
    ['U7', 'U8', 'U9', 'U10'].forEach(id => expect(users.has(id)).toBe(false));
  });
  it('核算单 3 个月（前 2 paid 含明细签收，当月 draft 无明细），明细覆盖核算月已入职在职员工', () => {
    expect(pay.seedPayrollRuns.length).toBe(3);
    expect(pay.seedPayrollRuns.map(r => r.month)).toEqual([monthOf(2), monthOf(1), monthOf(0)]);
    expect(pay.seedPayrollRuns.map(r => r.status)).toEqual(['paid', 'paid', 'draft']);
    const [r1, r2, r3] = pay.seedPayrollRuns;
    expect(r3.paidTime).toBe('');
    expect(detailsOf(r3.id).length).toBe(0);
    [r1, r2].forEach(r => {
      expect(r.paidTime).not.toBe('');
      expect(r.paidTime.slice(0, 10) <= seed.SEED_TODAY).toBe(true);
      const rows = detailsOf(r.id);
      expect(new Set(rows.map(d => d.userId))).toEqual(expectedUserIds(r.month));
      expect(rows.some(d => d.receipt)).toBe(true);
      expect(rows.some(d => !d.receipt)).toBe(true);
      rows.forEach(d => {
        if (d.receipt) expect(d.receiptTime).not.toBe('');
        else expect(d.receiptTime).toBe('');
      });
    });
    pay.seedPayrollDetails.forEach(d => expect([r1.id, r2.id]).toContain(d.runId));
  });
});

describe('hr payroll seed 边界', () => {
  it('U7 月应纳税所得额 >12000：累计 2 月 ≤36000、3 月 >36000（3%→10% 跨档构造）', () => {
    const t = monthlyTaxableOf('U7');
    expect(t).toBeGreaterThan(12000);
    expect(t * 2).toBeLessThanOrEqual(36000);
    expect(t * 3).toBeGreaterThan(36000);
  });
  it('U8 基本工资低于方案下限，参保基数钳位到下限', () => {
    const s = schemeOf('U8');
    expect(baseSalaryOf('U8')).toBeLessThan(s.baseMin);
    expect(enrollmentOf('U8').base).toBe(s.baseMin);
  });
  it('U9 基本工资高于方案上限，参保基数钳位到上限', () => {
    const s = schemeOf('U9');
    expect(baseSalaryOf('U9')).toBeGreaterThan(s.baseMax);
    expect(enrollmentOf('U9').base).toBe(s.baseMax);
  });
  it('U10 三月入职：入职投影=当年 3 月，首版生效日/参保起月一致，累计减除按任职月数', () => {
    expect(pay.PAYROLL_ENTRY_OVERRIDES.U10).toBe(`${SEED_YEAR}-03-01`);
    expect(versionsOf('U10')[0].effectDate).toBe(`${SEED_YEAR}-03-01`);
    expect(enrollmentOf('U10').startMonth).toBe(`${SEED_YEAR}-03`);
    pay.seedPayrollRuns
      .filter(r => r.status === 'paid')
      .forEach(r => {
        const months = monthsWorked(`${SEED_YEAR}-03-01`, r.month);
        const d = detailsOf(r.id).find(x => x.userId === 'U10');
        if (months < 1) {
          expect(d).toBeUndefined();
          return;
        }
        expect(d).toBeDefined();
        const { social, fund } = personalOf('U10');
        const special = specialOf('U10', Number(r.month.slice(0, 4)));
        expect(d!.taxProcess.cumulativeIncome).toBe(round2(d!.gross * months));
        expect(d!.taxProcess.cumulativeDeduction).toBe(round2((5000 + social + fund + special) * months));
      });
  });
});

describe('hr payroll seed 引用完整性', () => {
  it('外键全部真实存在：定薪/版本/参保/扣除/核算单/明细', () => {
    const structureIds = new Set(pay.seedSalaryStructures.map(s => s.id));
    const profileIds = new Set(pay.seedSalaryProfiles.map(p => p.id));
    const versionIds = new Set(pay.seedSalaryProfileVersions.map(v => v.id));
    const schemeIds = new Set(pay.seedSocialSchemes.map(s => s.id));
    const runIds = new Set(pay.seedPayrollRuns.map(r => r.id));
    const deptIds = new Set(seed.seedDepts.map(d => d.id));
    pay.seedSalaryProfiles.forEach(p => {
      expect(activeIds.has(p.userId)).toBe(true);
      expect(structureIds.has(p.structureId)).toBe(true);
      expect(versionIds.has(p.currentVersionId)).toBe(true);
    });
    pay.seedSalaryProfileVersions.forEach(v => {
      expect(profileIds.has(v.profileId)).toBe(true);
      const itemIds = new Set(pay.seedSalaryItems.map(item => item.id));
      v.items.forEach(x => expect(itemIds.has(x.itemId)).toBe(true));
    });
    pay.seedSocialEnrollments.forEach(en => {
      expect(activeIds.has(en.userId)).toBe(true);
      expect(schemeIds.has(en.schemeId)).toBe(true);
    });
    pay.seedPayrollRuns.forEach(r => r.scopeDeptIds.forEach(id => expect(deptIds.has(id)).toBe(true)));
    pay.seedPayrollDetails.forEach(d => {
      expect(runIds.has(d.runId)).toBe(true);
      expect(activeIds.has(d.userId)).toBe(true);
    });
  });
  it('明细金额自洽：net=应发−三险一金−个税−其他；items 合计=应发−社保公积金−个税（扣款为负）', () => {
    pay.seedPayrollDetails.forEach(d => {
      expect(d.net).toBe(round2(d.gross - d.socialPersonal - d.housingFundPersonal - d.tax - d.otherDeduction));
      const sum = round2(d.items.reduce((s, x) => s + x.amount, 0));
      expect(sum).toBe(round2(d.gross - d.socialPersonal - d.housingFundPersonal - d.tax));
      d.items
        .filter(x => x.name === '社保扣款' || x.name === '个税扣款')
        .forEach(x => {
          expect(x.amount).toBeLessThanOrEqual(0);
        });
      const socialLine = d.items.find(x => x.name === '社保扣款')!;
      expect(socialLine.amount).toBe(-round2(d.socialPersonal + d.housingFundPersonal));
    });
  });
  it('计税过程自洽：七级距税率/速算扣除、累计税、本期=累计−已预缴（钳 0）、同年逐月预缴链', () => {
    pay.seedPayrollDetails.forEach(d => {
      const tp = d.taxProcess;
      expect(tp.cumulativeTaxable).toBe(Math.max(0, round2(tp.cumulativeIncome - tp.cumulativeDeduction)));
      const [, rate, quick] = bracketOf(tp.cumulativeTaxable);
      expect(tp.rate).toBe(rate);
      expect(tp.quickDeduction).toBe(quick);
      expect(tp.cumulativeTax).toBe(round2(tp.cumulativeTaxable * rate - quick));
      expect(d.tax).toBe(Math.max(0, round2(tp.cumulativeTax - tp.prepaid)));
    });
    const [r1, r2] = pay.seedPayrollRuns;
    const sameYear = r1.month.slice(0, 4) === r2.month.slice(0, 4);
    detailsOf(r2.id).forEach(d => {
      const prev = detailsOf(r1.id).find(x => x.userId === d.userId);
      if (sameYear && prev) expect(d.taxProcess.prepaid).toBe(prev.taxProcess.cumulativeTax);
      else expect(d.taxProcess.prepaid).toBe(0);
    });
  });
  it('各集合 id 全局唯一', () => {
    const collections = [
      pay.seedSalaryItems,
      pay.seedSalaryStructures,
      pay.seedSalaryProfiles,
      pay.seedSalaryProfileVersions,
      pay.seedSocialSchemes,
      pay.seedSocialEnrollments,
      pay.seedTaxDeductions,
      pay.seedPayrollRuns,
      pay.seedPayrollDetails
    ];
    collections.forEach(rows => {
      const ids = rows.map(r => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });
  it('跨集合主键不撞车：payrollRuns 与 punchRecords 同入 hdb，id 不得相交（P2-T1 审查 I1）', () => {
    const punchIds = new Set(att.seedPunchRecords.map(r => r.id));
    const overlap = pay.seedPayrollRuns.filter(r => punchIds.has(r.id));
    expect(overlap).toEqual([]);
  });
});

describe('hr payroll seed 确定性', () => {
  it('禁用 Math.random：屏蔽后重新加载模块，全部集合与首次深相等', async () => {
    vi.resetModules();
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('种子生成不得使用 Math.random');
    });
    const again = await import('../seed-payroll');
    spy.mockRestore();
    expect(again.seedSalaryItems).toEqual(pay.seedSalaryItems);
    expect(again.seedSalaryStructures).toEqual(pay.seedSalaryStructures);
    expect(again.seedSalaryProfiles).toEqual(pay.seedSalaryProfiles);
    expect(again.seedSalaryProfileVersions).toEqual(pay.seedSalaryProfileVersions);
    expect(again.seedSocialSchemes).toEqual(pay.seedSocialSchemes);
    expect(again.seedSocialEnrollments).toEqual(pay.seedSocialEnrollments);
    expect(again.seedTaxDeductions).toEqual(pay.seedTaxDeductions);
    expect(again.seedPayrollRuns).toEqual(pay.seedPayrollRuns);
    expect(again.seedPayrollDetails).toEqual(pay.seedPayrollDetails);
    expect(again.PAYROLL_ENTRY_OVERRIDES).toEqual(pay.PAYROLL_ENTRY_OVERRIDES);
  });
});

describe('hr payroll 演示层扩展（store/source 仅追加）', () => {
  beforeEach(() => {
    setDemoMode(true);
  });
  it('hdb 追加 9 集合并按种子播种；resourceOf 映射到约定资源名', async () => {
    await reloadHrData();
    const pairs: [keyof typeof hdb, string, unknown[]][] = [
      ['salaryItems', 'salaryItem', pay.seedSalaryItems],
      ['salaryStructures', 'salaryStructure', pay.seedSalaryStructures],
      ['salaryProfiles', 'salaryProfile', pay.seedSalaryProfiles],
      ['salaryProfileVersions', 'salaryProfileVersion', pay.seedSalaryProfileVersions],
      ['socialSchemes', 'socialScheme', pay.seedSocialSchemes],
      ['socialEnrollments', 'socialEnrollment', pay.seedSocialEnrollments],
      ['taxDeductions', 'taxDeduction', pay.seedTaxDeductions],
      ['payrollRuns', 'payrollRun', pay.seedPayrollRuns],
      ['payrollDetails', 'payrollDetail', pay.seedPayrollDetails]
    ];
    pairs.forEach(([key, resource, seedRows]) => {
      expect((hdb[key] as unknown[]).length).toBe(seedRows.length);
      expect(resourceOf(hdb[key] as unknown[])).toBe(resource);
    });
  });
  it('演示态 reload：薪酬集合被种子整体覆盖（Object.keys(seedMap) 遍历自动生效）', async () => {
    await reloadHrData();
    hdb.salaryItems = [];
    hdb.payrollDetails = [];
    await reloadHrData();
    expect(hdb.salaryItems.length).toBe(pay.seedSalaryItems.length);
    expect(hdb.payrollDetails.length).toBe(pay.seedPayrollDetails.length);
  });
});
