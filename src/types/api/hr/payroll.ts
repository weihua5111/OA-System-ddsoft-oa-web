// 20261116-chenweihua：人事 P2 薪酬福利 DTO（契约冻结自 P2 实施计划 Task 1，字段不得增删改名）。
// 依赖：无（自含）。被依赖：demo/seed-payroll、后续 logic-payroll/payroll-effects 与薪酬各页。
// 约束：薪资项 amount 是结构行项目默认值，实际金额以定薪版本 items 为准；社保比例为 0-1 小数；
// 个税 taxProcess 为累计预扣法逐人留痕；种子金额仅演示，后端接通后以真源为准，不建第二份主数据。

export interface HrSalaryItem {
  id: string;
  structureId: string;
  name: string;
  kind: 'earning' | 'deduction';
  taxable: boolean;
  socialBase: boolean;
  formula: string;
  amount: number;
}

export interface HrSalaryStructure {
  id: string;
  name: string;
  scope: string;
  itemIds: string[];
}

export interface HrSalaryProfile {
  id: string;
  userId: string;
  structureId: string;
  currentVersionId: string;
}

export interface HrSalaryProfileVersion {
  id: string;
  profileId: string;
  effectDate: string;
  items: { itemId: string; amount: number }[];
  sourceDoc: string;
}

export interface HrSocialScheme {
  id: string;
  city: string;
  year: number;
  pension: { unit: number; personal: number };
  medical: { unit: number; personal: number };
  unemployment: { unit: number; personal: number };
  injury: { unit: number };
  maternity: { unit: number };
  housingFund: { unit: number; personal: number };
  baseMin: number;
  baseMax: number;
}

export interface HrSocialEnrollment {
  id: string;
  userId: string;
  schemeId: string;
  base: number;
  startMonth: string;
  endMonth: string;
}

export interface HrTaxDeduction {
  id: string;
  userId: string;
  kind: '子女教育' | '继续教育' | '大病医疗' | '住房贷款利息' | '住房租金' | '赡养老人' | '3岁以下婴幼儿照护';
  monthlyAmount: number;
  year: number;
  reviewed: boolean;
}

export type HrPayrollRunStatus = 'draft' | 'calculated' | 'approved' | 'paid' | 'archived';

export interface HrPayrollRun {
  id: string;
  month: string;
  scopeDeptIds: string[];
  status: HrPayrollRunStatus;
  processInstanceId: string;
  createBy: string;
  createTime: string;
  paidTime: string;
}

export interface HrPayrollDetail {
  id: string;
  runId: string;
  userId: string;
  gross: number;
  socialPersonal: number;
  housingFundPersonal: number;
  tax: number;
  otherDeduction: number;
  net: number;
  taxProcess: {
    cumulativeIncome: number;
    cumulativeDeduction: number;
    cumulativeTaxable: number;
    rate: number;
    quickDeduction: number;
    cumulativeTax: number;
    prepaid: number;
  };
  items: { name: string; amount: number; source: string }[];
  receipt: boolean;
  receiptTime: string;
  /** 核算月份 yyyy-MM（B4-T2：仅后台 mine 端点回填，演示态/列表路径无此字段） */
  month?: string;
}
