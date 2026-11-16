// 20261116-chenweihua：人事 P2 薪酬纯函数规则层（Task 2，签名冻结自 P2 实施计划，逐字采用）。
// 依赖：types/api/hr/payroll、types/api/hr/attendance（均 import type）。被依赖：后续 payroll-effects（Task 7）与薪酬各页。
// 口径：个税按累计预扣法（国家税务总局公告 2018 年第 61 号），月度减除费用 5000×累计任职月数；
// 社保比例为 0-1 小数（Task 1 DTO 冻结）；金额一律 round2 到分。纯函数无副作用，不 import store/mode。
import type { HrAttendanceMonthly } from '@/types/api/hr/attendance';
import type { HrPayrollDetail, HrSocialScheme } from '@/types/api/hr/payroll';

// 20261116-chenweihua：IEEE754 下 0.1+0.2=0.30000000000000004，金额展示/对账必须收敛到分位；
// Math.round(n*100)/100 对常规薪酬金额量级（<1e9）噪声足够小可被吸收（同 logic-attendance round2 先例），
// 不引十进制库以免演示层背上依赖。恰半分位（如 1.005）受二进制表示影响可能向下舍入，属已知容差。
// 非有限数守卫为 0：脏数据不得以 NaN 传染下游明细。
export function round2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

// 20261116-chenweihua：非有限入参统一按 0 参与运算（Number.isFinite 同时拦 NaN/±Infinity），
// 缺数不产生税额/扣款，比抛错更适合演示层批量核算——单人脏数据不应中断整批 run。
function num(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

// 年度累计预扣七级距（签名冻结）：upTo 为累计应纳税所得额上限（含等号归本档），速算扣除为年表口径。
export const TAX_BRACKETS: { upTo: number; rate: number; quick: number }[] = [
  { upTo: 36000, rate: 0.03, quick: 0 },
  { upTo: 144000, rate: 0.1, quick: 2520 },
  { upTo: 300000, rate: 0.2, quick: 16920 },
  { upTo: 420000, rate: 0.25, quick: 31920 },
  { upTo: 660000, rate: 0.3, quick: 52920 },
  { upTo: 960000, rate: 0.35, quick: 85920 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.45, quick: 181920 }
];

// 20261116-chenweihua：≤0 钳 0 后仍归 3% 档留痕（rate/quick 供 taxProcess 展示），与种子明细同口径；
// 阈值含等号（36000 落 3% 档、36000.01 落 10%），速算法在阈值处数学连续，用例以两侧税额相等交叉验证。
export function cumulativeTax(cumulativeTaxable: number): { rate: number; quick: number; tax: number } {
  const taxable = Math.max(0, num(cumulativeTaxable));
  const bracket = TAX_BRACKETS.find(b => taxable <= b.upTo)!;
  return { rate: bracket.rate, quick: bracket.quick, tax: round2(taxable * bracket.rate - bracket.quick) };
}

// 20261116-chenweihua：累计预扣月度口径——累计应纳税所得额=累计收入−5000×累计任职月数−累计三险一金个人
// （含公积金，socialPersonal 两返回之和）−累计专项附加；本期=累计税−已预缴，钳 0 不退税（TC-PAY-05：
// 预缴多于累计税只结转不退回，年度汇算再清）。cumulativeMonths 是任职月数而非日历月数（TC-PAY-06 中途入职），
// 由调用方（Task 7）按入职月投影计算，本层只消费。process 七字段与 HrPayrollDetail.taxProcess 逐字对齐。
export function monthTax(args: {
  cumulativeIncome: number;
  cumulativeMonths: number;
  cumulativeSocial: number;
  cumulativeSpecial: number;
  prepaid: number;
}): { tax: number; process: HrPayrollDetail['taxProcess'] } {
  const cumulativeIncome = round2(num(args.cumulativeIncome));
  const cumulativeDeduction = round2(
    5000 * num(args.cumulativeMonths) + num(args.cumulativeSocial) + num(args.cumulativeSpecial)
  );
  const cumulativeTaxable = Math.max(0, round2(cumulativeIncome - cumulativeDeduction));
  const { rate, quick, tax: cumulativeTaxAmount } = cumulativeTax(cumulativeTaxable);
  const prepaid = round2(num(args.prepaid));
  return {
    tax: Math.max(0, round2(cumulativeTaxAmount - prepaid)),
    process: {
      cumulativeIncome,
      cumulativeDeduction,
      cumulativeTaxable,
      rate,
      quickDeduction: quick,
      cumulativeTax: cumulativeTaxAmount,
      prepaid
    }
  };
}

// 20261116-chenweihua：参保基数按方案年度上下限钳位（TC-PAY-03）；NaN 基数按下限兜底——
// 缺基数按最低标准参保比按 0 漏缴更接近真实经办口径，且不让 NaN 传染缴费金额。
export function socialBaseClamp(base: number, scheme: HrSocialScheme): number {
  if (!Number.isFinite(base)) return scheme.baseMin;
  return Math.min(Math.max(base, scheme.baseMin), scheme.baseMax);
}

// 20261116-chenweihua：只取 personal 比例（unit 是单位缴纳不进个人扣款）；三险与公积金分开返回，
// 因明细 DTO socialPersonal/housingFundPersonal 分列。入参 base 应已过 socialBaseClamp（钳位职责分离），
// 本函数不再重复钳位以免掩盖调用方漏钳。
export function socialPersonal(base: number, scheme: HrSocialScheme): { social: number; housingFund: number } {
  const b = num(base);
  return {
    social: round2(b * (scheme.pension.personal + scheme.medical.personal + scheme.unemployment.personal)),
    housingFund: round2(b * scheme.housingFund.personal)
  };
}

// 应发合计：earning 加、deduction 减；逐项 num 守卫后整体 round2，避免单项舍入误差累积。
export function calcGross(items: { name: string; amount: number; kind: 'earning' | 'deduction' }[]): number {
  return round2(items.reduce((sum, it) => sum + (it.kind === 'earning' ? num(it.amount) : -num(it.amount)), 0));
}

// 月计薪天数 21.75=(365−104)/12（劳社部发〔2008〕3 号），日工时 8。
const PAY_DAYS_PER_MONTH = 21.75;
const HOURS_PER_DAY = 8;

// 20261116-chenweihua：加班费=月报 overtimeHours×基本工资/21.75/8。月报 overtimeHours 已是含倍率的
// 计薪工时（P1 overtimeConvert 折算：工作日 1.5/休息日 2/法定 3，attendance-effects 按 payHours 回填），
// 此处不得再乘倍率否则重复计薪——种子公式串「×加班倍率」描述的是含 P1 折算的全链口径。
// items 须为按定薪版本解析出金额的结构行项目（结构默认 amount=0 不可作时薪基数），取「基本工资」行；
// 缺该行返回 0 不臆造基数（无定薪阻断是 Task 7 流水线职责）。
export function overtimePayFromMonthly(
  monthly: HrAttendanceMonthly,
  items: { name: string; amount: number }[]
): number {
  const base = num(items.find(it => it.name === '基本工资')?.amount ?? 0);
  const hours = Math.max(0, num(monthly.overtimeHours));
  return round2((hours * base) / PAY_DAYS_PER_MONTH / HOURS_PER_DAY);
}
