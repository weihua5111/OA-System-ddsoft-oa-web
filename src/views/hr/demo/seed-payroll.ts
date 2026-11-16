// 20261116-chenweihua：人事 P2 薪酬福利演示种子（临时层，后端落地即移除；全部薪资/社保金额仅演示值）。
// 依赖：types/api/hr/payroll、demo/seed（SEED_TODAY/seedEmployees/seedDepts）。被依赖：demo/store、demo/source。
// 约束：确定性生成（无 Math.random）；SEED_TODAY 复用 P0 本地日口径不重复定义；
// 边界相对 SEED_TODAY 构造（U7 跨 3%→10% 档 / U8 基数低于下限 / U9 高于上限 / U10 当年 3 月入职），
// 保证 TC-PAY-03/04/06 在任何运行日可复现。定薪版本与 P0 salaryHistory 为演示期双投影
// （金额口径对齐：入职 8000+(i%10)*500 / 调薪 +1000），后端统一后以真源为准。
import type {
  HrPayrollDetail,
  HrPayrollRun,
  HrSalaryItem,
  HrSalaryProfile,
  HrSalaryProfileVersion,
  HrSalaryStructure,
  HrSocialEnrollment,
  HrSocialScheme,
  HrTaxDeduction
} from '@/types/api/hr/payroll';
import { SEED_TODAY, seedDepts, seedEmployees } from './seed';

// 20261116-chenweihua：seed.ts 的 shift() 未导出且 P0 文件不得修改，按 seed-attendance 先例自建：
// SEED_TODAY 解析与 toISOString 输出均为 UTC，输入日确定则输出确定，不受运行时时区跨日影响。
function dayShift(days: number): string {
  const d = new Date(SEED_TODAY);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function pad(n: number): string {
  return String(n).padStart(2, '0');
}
function monthOf(offset: number): string {
  const d = new Date(Date.UTC(Number(SEED_TODAY.slice(0, 4)), Number(SEED_TODAY.slice(5, 7)) - 1 - offset, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const SEED_YEAR = Number(SEED_TODAY.slice(0, 4));
// 在职=试用+正式（离职/退休不产生薪酬义务）；P0 种子前 175 人即 U1-U175。
const active = seedEmployees.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation');

// 20261116-chenweihua：U10「当年 3 月入职」边界——P0 种子 entryDate 不可修改（只管增量），
// 薪酬域任职月数以此投影为准（Task 7 累计减除按任职月数消费同口径），与员工主数据演示期双投影。
export const PAYROLL_ENTRY_OVERRIDES: Record<string, string> = { U10: `${SEED_YEAR}-03-01` };
export function payrollEntryDateOf(userId: string): string {
  const e = seedEmployees.find(x => x.id === userId)!;
  return PAYROLL_ENTRY_OVERRIDES[userId] ?? e.entryDate;
}

// 20261116-chenweihua：比例与基数上下限为 2025 公布口径的演示值（北京生育并入医疗故 unit=0；
// 北京公积金 12%、上海 7%），2026 实际值以后端真源为准。方案年度随种子年，保证任何运行年可复现。
export const seedSocialSchemes: HrSocialScheme[] = [
  {
    id: 'SS1',
    city: '北京',
    year: SEED_YEAR,
    pension: { unit: 0.16, personal: 0.08 },
    medical: { unit: 0.098, personal: 0.02 },
    unemployment: { unit: 0.005, personal: 0.005 },
    injury: { unit: 0.004 },
    maternity: { unit: 0 },
    housingFund: { unit: 0.12, personal: 0.12 },
    baseMin: 6821,
    baseMax: 35283
  },
  {
    id: 'SS2',
    city: '上海',
    year: SEED_YEAR,
    pension: { unit: 0.16, personal: 0.08 },
    medical: { unit: 0.095, personal: 0.02 },
    unemployment: { unit: 0.005, personal: 0.005 },
    injury: { unit: 0.0026 },
    maternity: { unit: 0.01 },
    housingFund: { unit: 0.07, personal: 0.07 },
    baseMin: 7384,
    baseMax: 36921
  }
];

type ItemDef = [string, HrSalaryItem['kind'], boolean, boolean, string];
// 20261116-chenweihua：socialBase 仅基本工资=true——参保基数按定薪基本工资钳位（计划 Task 1 口径）；
// 加班费/提成/扣款项金额由核算流水线按公式计算，结构行项目默认值 0。公式变量供 Task 4 存在性校验。
const ITEM_DEFS: ItemDef[] = [
  ['基本工资', 'earning', true, true, ''],
  ['岗位工资', 'earning', true, false, ''],
  ['绩效工资', 'earning', true, false, ''],
  ['加班费', 'earning', true, false, 'attendance.overtimeHours × 基本工资/21.75/8 × 加班倍率'],
  ['津贴', 'earning', true, false, ''],
  ['社保扣款', 'deduction', false, false, '社保个人合计 + 公积金个人'],
  ['个税扣款', 'deduction', false, false, '累计预扣法（本期=累计税−已预缴，钳 0）']
];
function buildItems(structureId: string, first: number, sales: boolean): HrSalaryItem[] {
  const defs = [...ITEM_DEFS];
  if (sales) defs.splice(5, 0, ['提成', 'earning', true, false, 'sales.revenue × 提成比例（演示 3%）']);
  return defs.map(([name, kind, taxable, socialBase, formula], k) => ({
    id: `SI${first + k}`,
    structureId,
    name,
    kind,
    taxable,
    socialBase,
    formula,
    amount: 0
  }));
}
export const seedSalaryItems: HrSalaryItem[] = [...buildItems('ST1', 1, false), ...buildItems('ST2', 8, true)];
export const seedSalaryStructures: HrSalaryStructure[] = [
  {
    id: 'ST1',
    name: '标准薪资结构',
    scope: '非销售序列',
    itemIds: seedSalaryItems.filter(it => it.structureId === 'ST1').map(it => it.id)
  },
  {
    id: 'ST2',
    name: '销售薪资结构',
    scope: '销售序列（D8/D9/D10）',
    itemIds: seedSalaryItems.filter(it => it.structureId === 'ST2').map(it => it.id)
  }
];

const SALES_DEPTS = ['D8', 'D9', 'D10'];
function structureIdOf(deptId: string): string {
  return SALES_DEPTS.includes(deptId) ? 'ST2' : 'ST1';
}

// 20261116-chenweihua：基本工资（调薪后版）——默认与 P0 salaryHistory 调薪投影 9000+(i%10)*500 对齐；
// 边界：U7(i=6) 构造月应纳税所得额 12525（20000−5000−1155−1320），累计 3 月 37575 跨 36000 档；
// U8(i=7) 5000 低于两地下限；U9(i=8) 45000 高于两地上限。金额仅演示。
function baseSalary(i: number): number {
  if (i === 6) return 11000;
  if (i === 7) return 5000;
  if (i === 8) return 45000;
  return 9000 + (i % 10) * 500;
}
function amountOf(name: string, i: number, raised: boolean): number {
  if (name === '基本工资') return baseSalary(i) - (raised ? 0 : 1000);
  if (name === '岗位工资') return i === 6 ? 4000 : 2000 + (i % 5) * 400;
  if (name === '绩效工资') return i === 6 ? 3000 : 1500 + (i % 7) * 300;
  if (name === '津贴') return i === 6 ? 2000 : 500 + (i % 3) * 200;
  return 0;
}
// 20261116-chenweihua：调薪生效日——常规取 dayShift(-100) 与 P0 salaryHistory 对齐；试用期员工
// 入职晚于该日（-60..-36），改取 dayShift(-30) 保证版本链时序合法；U10 取当年 4 月 1 日（入职次月调薪），
// 1-3 月运行日尚未调薪时 currentVersion 自然回落首版。
function versionDates(i: number, entry: string): [string, string] {
  if (i === 9) return [entry, `${SEED_YEAR}-04-01`];
  const annual = dayShift(-100);
  if (annual > entry) return [entry, annual];
  return [entry, dayShift(-30)];
}
function versionItems(i: number, structureId: string, raised: boolean): { itemId: string; amount: number }[] {
  return seedSalaryItems
    .filter(it => it.structureId === structureId)
    .map(it => ({ itemId: it.id, amount: amountOf(it.name, i, raised) }));
}

export const seedSalaryProfiles: HrSalaryProfile[] = [];
export const seedSalaryProfileVersions: HrSalaryProfileVersion[] = [];
active.forEach((e, i) => {
  const structureId = structureIdOf(e.deptId);
  const [d1, d2] = versionDates(i, payrollEntryDateOf(e.id));
  const profileId = `SP${i + 1}`;
  const v1: HrSalaryProfileVersion = {
    id: `SPV${i * 2 + 1}`,
    profileId,
    effectDate: d1,
    items: versionItems(i, structureId, false),
    sourceDoc: '入职定薪'
  };
  const v2: HrSalaryProfileVersion = {
    id: `SPV${i * 2 + 2}`,
    profileId,
    effectDate: d2,
    items: versionItems(i, structureId, true),
    sourceDoc: '年度调薪'
  };
  seedSalaryProfileVersions.push(v1, v2);
  seedSalaryProfiles.push({
    id: profileId,
    userId: e.id,
    structureId,
    currentVersionId: d2 <= SEED_TODAY ? v2.id : v1.id
  });
});

function currentBaseSalary(i: number): number {
  const p = seedSalaryProfiles[i];
  const baseItem = seedSalaryItems.find(it => it.structureId === p.structureId && it.name === '基本工资')!;
  const version = seedSalaryProfileVersions.find(v => v.id === p.currentVersionId)!;
  return version.items.find(x => x.itemId === baseItem.id)!.amount;
}
function clampBase(base: number, scheme: HrSocialScheme): number {
  return Math.min(Math.max(base, scheme.baseMin), scheme.baseMax);
}
// 参保=在职×方案（偶数序北京/奇数序上海），基数=当前定薪基本工资钳位（TC-PAY-03 边界 U8/U9）。
export const seedSocialEnrollments: HrSocialEnrollment[] = active.map((e, i) => {
  const scheme = seedSocialSchemes[i % 2];
  return {
    id: `SE${i + 1}`,
    userId: e.id,
    schemeId: scheme.id,
    base: clampBase(currentBaseSalary(i), scheme),
    startMonth: payrollEntryDateOf(e.id).slice(0, 7),
    endMonth: ''
  };
});

// 20261116-chenweihua：专项附加扣除抽样 30 人×1-2 项——跳过边界四人（i=6..9）避免污染 U7 跨档构造；
// 大病医疗为年度汇算清缴项（按月不预扣），故月度抽样不含该 kind（DTO 仍保留合法枚举）。
const DED_KINDS: [HrTaxDeduction['kind'], number][] = [
  ['子女教育', 2000],
  ['继续教育', 400],
  ['住房贷款利息', 1000],
  ['住房租金', 1500],
  ['赡养老人', 3000],
  ['3岁以下婴幼儿照护', 2000]
];
export const seedTaxDeductions: HrTaxDeduction[] = (() => {
  const rows: HrTaxDeduction[] = [];
  const sampled = active
    .map((e, i) => ({ e, i }))
    .filter(x => x.i < 6 || x.i > 9)
    .slice(0, 30);
  sampled.forEach(({ e, i }) => {
    const count = (i % 2) + 1;
    for (let j = 0; j < count; j += 1) {
      const [kind, amount] = DED_KINDS[(i + j) % DED_KINDS.length];
      rows.push({
        id: `TD${rows.length + 1}`,
        userId: e.id,
        kind,
        monthlyAmount: amount,
        year: SEED_YEAR,
        reviewed: (i + j) % 3 !== 0
      });
    }
  });
  return rows;
})();
function specialOf(userId: string, year: number): number {
  return seedTaxDeductions
    .filter(d => d.userId === userId && d.reviewed && d.year === year)
    .reduce((s, d) => s + d.monthlyAmount, 0);
}

// 核算单 3 个月：前 2 月 paid（当月 28 日发放，演示口径）+明细签收，当月 draft 无明细（Task 7 核算产出）。
export const seedPayrollRuns: HrPayrollRun[] = [2, 1, 0].map((offset, k) => {
  const month = monthOf(offset);
  const paid = offset > 0;
  return {
    // PYR 前缀：PR 与 seed-attendance 打卡记录主键逐字相撞（同 hdb），P2-T1 审查 I1 改前缀
    id: `PYR${k + 1}`,
    month,
    scopeDeptIds: seedDepts.map(d => d.id),
    status: paid ? 'paid' : 'draft',
    processInstanceId: '',
    createBy: 'HR',
    createTime: `${month}-01 09:00:00`,
    paidTime: paid ? `${month}-28 10:00:00` : ''
  };
});

// 20261116-chenweihua：种子自含七级距表（Task 2 logic-payroll 冻结前的临时副本，先例 seed-attendance
// 自带 annualQuotaOf）；历史明细累计按核算月生效定薪近似（演示口径），Task 7 重算以历史 run 明细逐月累计为准。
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
// 任职月数：入职年起算（U10 用投影），跨年取当年已历月数；入职月晚于核算月→0（未入职无明细）。
function monthsWorked(entry: string, month: string): number {
  const ey = Number(entry.slice(0, 4));
  const ry = Number(month.slice(0, 4));
  const rm = Number(month.slice(5, 7));
  if (ey > ry) return 0;
  if (ey < ry) return rm;
  return rm - Number(entry.slice(5, 7)) + 1;
}
function effectiveVersion(i: number, monthEnd: string): HrSalaryProfileVersion {
  const p = seedSalaryProfiles[i];
  const [v1, v2] = seedSalaryProfileVersions.filter(v => v.profileId === p.id);
  return v2.effectDate <= monthEnd ? v2 : v1;
}
function lineSource(name: string): string {
  if (name === '加班费') return '考勤月报';
  if (name === '提成') return '销售业绩';
  return '定薪版本';
}
export const seedPayrollDetails: HrPayrollDetail[] = (() => {
  const rows: HrPayrollDetail[] = [];
  // userId|年 → 累计已预缴（跨年重置，与累计预扣法年度口径一致）
  const prepaidOf = new Map<string, number>();
  seedPayrollRuns
    .filter(r => r.status === 'paid')
    .forEach(r => {
      const runYear = Number(r.month.slice(0, 4));
      active.forEach((e, i) => {
        const months = monthsWorked(payrollEntryDateOf(e.id), r.month);
        if (months < 1) return;
        const version = effectiveVersion(i, `${r.month}-31`);
        const items = seedSalaryItems.filter(it => it.structureId === seedSalaryProfiles[i].structureId);
        const amountById = new Map(version.items.map(x => [x.itemId, x.amount]));
        const gross = round2(
          items.filter(it => it.kind === 'earning').reduce((s, it) => s + (amountById.get(it.id) ?? 0), 0)
        );
        const en = seedSocialEnrollments[i];
        const scheme = seedSocialSchemes.find(s => s.id === en.schemeId)!;
        const social = round2(
          en.base * (scheme.pension.personal + scheme.medical.personal + scheme.unemployment.personal)
        );
        const fund = round2(en.base * scheme.housingFund.personal);
        const special = specialOf(e.id, runYear);
        const cumulativeIncome = round2(gross * months);
        const cumulativeDeduction = round2((5000 + social + fund + special) * months);
        const cumulativeTaxable = Math.max(0, round2(cumulativeIncome - cumulativeDeduction));
        const [, rate, quick] = bracketOf(cumulativeTaxable);
        const cumulativeTax = round2(cumulativeTaxable * rate - quick);
        const prepaid = prepaidOf.get(`${e.id}|${runYear}`) ?? 0;
        const tax = Math.max(0, round2(cumulativeTax - prepaid));
        prepaidOf.set(`${e.id}|${runYear}`, cumulativeTax);
        // 扣款项以负数入 items（name 标识扣款），Σitems = 应发−社保公积金−个税
        const lines = items
          .filter(it => it.kind === 'earning')
          .map(it => ({ name: it.name, amount: amountById.get(it.id) ?? 0, source: lineSource(it.name) }));
        lines.push({ name: '社保扣款', amount: -round2(social + fund), source: '社保核算' });
        lines.push({ name: '个税扣款', amount: -tax, source: '累计预扣' });
        const receipt = i % 5 !== 0;
        rows.push({
          id: `PD${rows.length + 1}`,
          runId: r.id,
          userId: e.id,
          gross,
          socialPersonal: social,
          housingFundPersonal: fund,
          tax,
          otherDeduction: 0,
          net: round2(gross - social - fund - tax),
          taxProcess: {
            cumulativeIncome,
            cumulativeDeduction,
            cumulativeTaxable,
            rate,
            quickDeduction: quick,
            cumulativeTax,
            prepaid
          },
          items: lines,
          receipt,
          receiptTime: receipt ? `${r.month}-28 12:00:00` : ''
        });
      });
    });
  return rows;
})();
