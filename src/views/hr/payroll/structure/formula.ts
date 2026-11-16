// 20261116-chenweihua：薪资项公式变量白名单与存在性校验（P2 Task 4，TC-PAY-01）。
// 依赖：无（自含纯函数）。被依赖：salary-structure.vue 保存门。
// 口径：变量取「域.字段」点号形态；attendance 域与 HrAttendanceMonthly DTO 数值字段逐字对齐，
// sales.revenue 为销售业绩演示变量（种子销售结构提成公式引用）。中文薪资项名（如 基本工资）与
// 数字系数不是点号变量，不进本门——项名引用语义由 Task 7 核算流水线按定薪版本解析。
export const FORMULA_VARS: readonly string[] = [
  'attendance.shouldDays',
  'attendance.actualDays',
  'attendance.lateCount',
  'attendance.earlyCount',
  'attendance.absentCount',
  'attendance.leaveHours',
  'attendance.overtimeHours',
  'sales.revenue'
];

const VAR_RE = /[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*/g;

// 返回公式中不在白名单的变量（去重保序），空数组=通过；调用方据此拒保存并点名未知变量。
export function unknownFormulaVars(formula: string): string[] {
  const hits = String(formula ?? '').match(VAR_RE) ?? [];
  return [...new Set(hits.filter(v => !FORMULA_VARS.includes(v)))];
}
