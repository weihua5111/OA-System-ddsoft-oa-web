/**
 * 审批族（申请单 / 审批列表）共用的筛选模型
 *
 * 20261029-chenweihua：
 * 原型里这两类页面的筛选行是**同一套骨架**（搜索关键词 + 查询 + 重置，
 * 下面一行是各列的列头筛选），但筛选项随类型变化 ——
 * 申请单页有「提交时间 / 类型专属项 / 提交人员 / 审批状态」，
 * 审批列表页有「审批类型 / 提交时间 / 审批时间 / 提交人员」。
 * 把筛选模型抽出来共用，两边只传「筛哪些项」。
 */

/** 筛选控件类型 */
export type CrmApprovalFilterControl = 'select' | 'dateRange' | 'person' | 'text';

/** 一个筛选项的定义 */
export type CrmApprovalFilterDef = {
  /** 筛选模型里的键 */
  key: string;
  label: string;
  control: CrmApprovalFilterControl;
  options?: { label: string; value: string }[];
  placeholder?: string;
};

/** 筛选值：文本 / 日期区间（毫秒时间戳对）/ 未选 */
export type CrmApprovalFilterValue = string | [number, number] | undefined;

/** 筛选模型 */
export type CrmApprovalFilters = {
  keyword: string;
  /** key → 值 */
  values: Record<string, CrmApprovalFilterValue>;
};

/** 空筛选模型 */
export function createEmptyApprovalFilters(): CrmApprovalFilters {
  return { keyword: '', values: {} };
}

/** 取文本型筛选值 */
export function getApprovalFilterText(filters: CrmApprovalFilters, key: string): string {
  const value = filters.values[key];
  if (typeof value === 'string') return value;
  return '';
}

/** 取日期区间型筛选值 */
export function getApprovalFilterRange(filters: CrmApprovalFilters, key: string): [number, number] | null {
  const value = filters.values[key];
  if (Array.isArray(value) && value.length === 2) return [value[0], value[1]];
  return null;
}

/** 合并一次筛选变更 */
export function patchApprovalFilters(
  filters: CrmApprovalFilters,
  patch: Partial<Record<string, CrmApprovalFilterValue>>
): CrmApprovalFilters {
  return { ...filters, values: { ...filters.values, ...patch } };
}

/** 毫秒时间戳 → yyyy-MM-dd */
export function formatFilterDate(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** yyyy-MM-dd → 毫秒时间戳 */
export function parseFilterDate(text: string): number {
  const parsed = new Date(text.replace(/-/g, '/')).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}
