// src/views/hr/demo/__tests__/logic-payroll.spec.ts
// 20261116-chenweihua：全部用例锚定固定基准日 2026-11-16——薪酬规则层是纯数值函数本不读时钟，
// 钉死系统时间是为防止未来实现偷引运行日导致用例随运行日漂移（R45 同精神）。
// 夹具自含不 import 种子：规则口径与种子数据解耦，种子改动不应击穿七级距/钳位断言。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrAttendanceMonthly } from '@/types/api/hr/attendance';
import type { HrSocialScheme } from '@/types/api/hr/payroll';
import {
  TAX_BRACKETS,
  calcGross,
  cumulativeTax,
  monthTax,
  overtimePayFromMonthly,
  round2,
  socialBaseClamp,
  socialPersonal
} from '../logic-payroll';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-16T00:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

// 与 seed SS1 同构的北京方案（个人：养老 8%+医疗 2%+失业 0.5%+公积金 12%）
const scheme: HrSocialScheme = {
  id: 'SS1',
  city: '北京',
  year: 2026,
  pension: { unit: 0.16, personal: 0.08 },
  medical: { unit: 0.098, personal: 0.02 },
  unemployment: { unit: 0.005, personal: 0.005 },
  injury: { unit: 0.004 },
  maternity: { unit: 0 },
  housingFund: { unit: 0.12, personal: 0.12 },
  baseMin: 6821,
  baseMax: 35283
};

function monthlyOf(overtimeHours: number): HrAttendanceMonthly {
  return {
    id: 'AM1',
    userId: 'U1',
    month: '2026-10',
    shouldDays: 21,
    actualDays: 21,
    lateCount: 0,
    earlyCount: 0,
    absentCount: 0,
    leaveHours: 0,
    overtimeHours,
    locked: true,
    lockedBy: 'HR',
    lockedTime: '2026-11-01 09:00:00'
  };
}

describe('TAX_BRACKETS 七级距表（签名冻结）', () => {
  it('7 级：阈值/税率/速算扣除与年度累计预扣表逐字一致', () => {
    expect(TAX_BRACKETS).toHaveLength(7);
    expect(TAX_BRACKETS.map(b => b.upTo)).toEqual([36000, 144000, 300000, 420000, 660000, 960000, Infinity]);
    expect(TAX_BRACKETS.map(b => b.rate)).toEqual([0.03, 0.1, 0.2, 0.25, 0.3, 0.35, 0.45]);
    expect(TAX_BRACKETS.map(b => b.quick)).toEqual([0, 2520, 16920, 31920, 52920, 85920, 181920]);
  });
});

describe('cumulativeTax 分级距（全部阈值双侧边界，含等号归低档）', () => {
  // 速算法在阈值处数学连续：两侧税额相等，仅 rate/quick 跳档——用连续性交叉验证表值没抄错
  // 行用对象而非元组：it.each 元组会摊平成 4 个回调参数，违反 max-params≤3
  it.each([
    { taxable: 36000, rate: 0.03, quick: 0, tax: 1080 },
    { taxable: 36000.01, rate: 0.1, quick: 2520, tax: 1080 },
    { taxable: 144000, rate: 0.1, quick: 2520, tax: 11880 },
    { taxable: 144000.01, rate: 0.2, quick: 16920, tax: 11880 },
    { taxable: 300000, rate: 0.2, quick: 16920, tax: 43080 },
    { taxable: 300000.01, rate: 0.25, quick: 31920, tax: 43080 },
    { taxable: 420000, rate: 0.25, quick: 31920, tax: 73080 },
    { taxable: 420000.01, rate: 0.3, quick: 52920, tax: 73080 },
    { taxable: 660000, rate: 0.3, quick: 52920, tax: 145080 },
    { taxable: 660000.01, rate: 0.35, quick: 85920, tax: 145080 },
    { taxable: 960000, rate: 0.35, quick: 85920, tax: 250080 },
    { taxable: 960000.01, rate: 0.45, quick: 181920, tax: 250080 }
  ])('应纳税所得额 $taxable → rate $rate / quick $quick / tax $tax', ({ taxable, rate, quick, tax }) => {
    expect(cumulativeTax(taxable)).toEqual({ rate, quick, tax });
  });
  it('档内中值：50000 落 10% 档、1000000 落 45% 档', () => {
    expect(cumulativeTax(50000)).toEqual({ rate: 0.1, quick: 2520, tax: 2480 });
    expect(cumulativeTax(1000000)).toEqual({ rate: 0.45, quick: 181920, tax: 268080 });
  });
  it('≤0 一律 tax 0（0 与负数均归 3% 档留痕，与种子 taxProcess 口径一致）', () => {
    expect(cumulativeTax(0)).toEqual({ rate: 0.03, quick: 0, tax: 0 });
    expect(cumulativeTax(-100)).toEqual({ rate: 0.03, quick: 0, tax: 0 });
  });
  it('NaN/Infinity 守卫：脏数据按 0 处理不产生税额，不让 NaN 传染明细', () => {
    expect(cumulativeTax(Number.NaN)).toEqual({ rate: 0.03, quick: 0, tax: 0 });
    expect(cumulativeTax(Infinity)).toEqual({ rate: 0.03, quick: 0, tax: 0 });
  });
});

describe('monthTax 累计预扣（本期=累计税−已预缴）', () => {
  it('单月基本口径：20000−5000−2475（三险一金个人）=12525 → 375.75，process 七字段留痕', () => {
    const r = monthTax({
      cumulativeIncome: 20000,
      cumulativeMonths: 1,
      cumulativeSocial: 2475,
      cumulativeSpecial: 0,
      prepaid: 0
    });
    expect(r.tax).toBe(375.75);
    expect(r.process).toEqual({
      cumulativeIncome: 20000,
      cumulativeDeduction: 7475,
      cumulativeTaxable: 12525,
      rate: 0.03,
      quickDeduction: 0,
      cumulativeTax: 375.75,
      prepaid: 0
    });
  });
  it('专项附加扣除参与累计减除：12525−1320=11205 → 336.15', () => {
    const r = monthTax({
      cumulativeIncome: 20000,
      cumulativeMonths: 1,
      cumulativeSocial: 2475,
      cumulativeSpecial: 1320,
      prepaid: 0
    });
    expect(r.process.cumulativeTaxable).toBe(11205);
    expect(r.tax).toBe(336.15);
  });
  it('TC-PAY-04 跨档累计：月应纳税所得额 12525，1-3 月连续，第 3 月累计 37575 跨 36000 档', () => {
    const args = {
      cumulativeIncome: 20000,
      cumulativeMonths: 1,
      cumulativeSocial: 2475,
      cumulativeSpecial: 0,
      prepaid: 0
    };
    const m1 = monthTax(args);
    expect(m1.tax).toBe(375.75);
    const m2 = monthTax({
      ...args,
      cumulativeIncome: 40000,
      cumulativeMonths: 2,
      cumulativeSocial: 4950,
      prepaid: 375.75
    });
    expect(m2.process.rate).toBe(0.03);
    expect(m2.tax).toBe(375.75);
    const m3 = monthTax({
      ...args,
      cumulativeIncome: 60000,
      cumulativeMonths: 3,
      cumulativeSocial: 7425,
      prepaid: 751.5
    });
    expect(m3.process.cumulativeTaxable).toBe(37575);
    expect(m3.process.rate).toBe(0.1);
    expect(m3.process.quickDeduction).toBe(2520);
    expect(m3.process.cumulativeTax).toBe(1237.5);
    // 跨档月本期税显著高于前两月（3757.5−2520−751.5），不是当月收入单独计税
    expect(m3.tax).toBe(486);
  });
  it('TC-PAY-05 已预缴大于累计税：钳 0 不退税，process 保留真实累计税与已预缴', () => {
    const r = monthTax({
      cumulativeIncome: 60000,
      cumulativeMonths: 3,
      cumulativeSocial: 7425,
      cumulativeSpecial: 0,
      prepaid: 2000
    });
    expect(r.tax).toBe(0);
    expect(r.process.cumulativeTax).toBe(1237.5);
    expect(r.process.prepaid).toBe(2000);
  });
  it('收入不足减除费用：应纳税所得额钳 0（不留负数），tax 0', () => {
    const r = monthTax({
      cumulativeIncome: 4000,
      cumulativeMonths: 1,
      cumulativeSocial: 0,
      cumulativeSpecial: 0,
      prepaid: 0
    });
    expect(r.process.cumulativeTaxable).toBe(0);
    expect(r.process.cumulativeDeduction).toBe(5000);
    expect(r.tax).toBe(0);
  });
  it('TC-PAY-06 中途入职月数口径：3 月入职 5 月核算按 3 个月减除（15000），不是日历 5 个月', () => {
    const r = monthTax({
      cumulativeIncome: 60000,
      cumulativeMonths: 3,
      cumulativeSocial: 7425,
      cumulativeSpecial: 0,
      prepaid: 751.5
    });
    expect(r.process.cumulativeDeduction).toBe(22425);
    expect(r.process.cumulativeTaxable).toBe(37575);
    expect(r.tax).toBe(486);
    // 反证：若误按 5 个月减除会少缴（27575×3%=827.25），口径差必须可观测
    const wrong = monthTax({
      cumulativeIncome: 60000,
      cumulativeMonths: 5,
      cumulativeSocial: 7425,
      cumulativeSpecial: 0,
      prepaid: 751.5
    });
    expect(wrong.process.cumulativeTaxable).toBe(27575);
    expect(wrong.tax).toBe(75.75);
  });
  it('NaN 守卫：任一入参非有限数按 0 参与，不产出 NaN 税额', () => {
    const r = monthTax({
      cumulativeIncome: Number.NaN,
      cumulativeMonths: 1,
      cumulativeSocial: 0,
      cumulativeSpecial: 0,
      prepaid: 0
    });
    expect(r.tax).toBe(0);
    expect(r.process.cumulativeIncome).toBe(0);
    const r2 = monthTax({
      cumulativeIncome: 20000,
      cumulativeMonths: 1,
      cumulativeSocial: 2475,
      cumulativeSpecial: 0,
      prepaid: Number.NaN
    });
    expect(r2.tax).toBe(375.75);
    expect(r2.process.prepaid).toBe(0);
  });
});

describe('socialBaseClamp 基数钳位（TC-PAY-03）', () => {
  it('低于下限抬到下限、高于上限压到上限（U8 5000 / U9 45000 边界）', () => {
    expect(socialBaseClamp(5000, scheme)).toBe(6821);
    expect(socialBaseClamp(45000, scheme)).toBe(35283);
  });
  it('区间内原样返回，恰好压上下限不动（含等号）', () => {
    expect(socialBaseClamp(11000, scheme)).toBe(11000);
    expect(socialBaseClamp(6821, scheme)).toBe(6821);
    expect(socialBaseClamp(35283, scheme)).toBe(35283);
  });
  it('NaN 守卫：缺失基数按下限兜底，不让 NaN 传染缴费金额', () => {
    expect(socialBaseClamp(Number.NaN, scheme)).toBe(6821);
  });
});

describe('socialPersonal 个人缴费（三险与公积金分开返回）', () => {
  it('11000 基数：三险个人 10.5%=1155、公积金 12%=1320，分列不合并', () => {
    expect(socialPersonal(11000, scheme)).toEqual({ social: 1155, housingFund: 1320 });
  });
  it('只取 personal 比例：unit（养老 16% 等）不参与个人扣款', () => {
    expect(socialPersonal(8000, scheme)).toEqual({ social: 840, housingFund: 960 });
  });
  it('金额两位小数舍入（IEEE 噪声由 round2 吸收，断言到分位）', () => {
    const r = socialPersonal(12345.67, scheme);
    expect(r.social).toBeCloseTo(1296.3, 2);
    expect(r.housingFund).toBeCloseTo(1481.48, 2);
  });
  it('NaN 基数守卫：返回双 0', () => {
    expect(socialPersonal(Number.NaN, scheme)).toEqual({ social: 0, housingFund: 0 });
  });
});

describe('calcGross 应发合计（earning 加 / deduction 减）', () => {
  it('8000+2000−500=9500', () => {
    expect(
      calcGross([
        { name: '基本工资', amount: 8000, kind: 'earning' },
        { name: '绩效工资', amount: 2000, kind: 'earning' },
        { name: '其他扣款', amount: 500, kind: 'deduction' }
      ])
    ).toBe(9500);
  });
  it('空数组为 0；浮点噪声 0.1+0.2 收敛到 0.3', () => {
    expect(calcGross([])).toBe(0);
    expect(
      calcGross([
        { name: 'a', amount: 0.1, kind: 'earning' },
        { name: 'b', amount: 0.2, kind: 'earning' }
      ])
    ).toBe(0.3);
  });
  it('NaN 金额按 0 参与，不污染合计', () => {
    expect(
      calcGross([
        { name: 'a', amount: 100, kind: 'earning' },
        { name: 'b', amount: Number.NaN, kind: 'deduction' }
      ])
    ).toBe(100);
  });
});

describe('round2 两位小数', () => {
  it('常规舍入与负数对称', () => {
    expect(round2(123.456)).toBe(123.46);
    expect(round2(-123.456)).toBe(-123.46);
    expect(round2(10)).toBe(10);
  });
  it('IEEE754 噪声吸收：0.1+0.2 → 0.3', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
  it('非有限数守卫为 0', () => {
    expect(round2(Number.NaN)).toBe(0);
    expect(round2(Infinity)).toBe(0);
  });
});

describe('overtimePayFromMonthly 加班费（月报计薪工时 × 时薪）', () => {
  const items = [
    { name: '基本工资', amount: 17400 },
    { name: '岗位工资', amount: 2000 }
  ];
  it('时薪=基本工资/21.75/8：17400→100 元/时，30 计薪工时→3000', () => {
    expect(overtimePayFromMonthly(monthlyOf(30), items)).toBe(3000);
  });
  it('小数工时：8700 基薪→50 元/时，10.5 时→525', () => {
    expect(overtimePayFromMonthly(monthlyOf(10.5), [{ name: '基本工资', amount: 8700 }])).toBe(525);
  });
  it('月报无加班（0）或缺基本工资项：加班费 0，不臆造基数', () => {
    expect(overtimePayFromMonthly(monthlyOf(0), items)).toBe(0);
    expect(overtimePayFromMonthly(monthlyOf(30), [{ name: '岗位工资', amount: 2000 }])).toBe(0);
    expect(overtimePayFromMonthly(monthlyOf(30), [])).toBe(0);
  });
  it('守卫：负工时/NaN 工时/NaN 基薪均按 0，不产生负加班费或 NaN', () => {
    expect(overtimePayFromMonthly(monthlyOf(-4), items)).toBe(0);
    expect(overtimePayFromMonthly(monthlyOf(Number.NaN), items)).toBe(0);
    expect(overtimePayFromMonthly(monthlyOf(30), [{ name: '基本工资', amount: Number.NaN }])).toBe(0);
  });
});
