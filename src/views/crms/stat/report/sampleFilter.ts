/**
 * CRM 报表静态示例数据的筛选与排序
 *
 * 20261029-chenweihua：静态模式下筛选必须真的动
 * ------------------------------------------------------------------
 * 报表页的筛选行有人员 / 部门 / 下拉 / 年份 / 期间 / 日期区间 / 月份区间多种形态，
 * 原型上点「查询」是要出结果的。静态数据如果不跟着筛选变，
 * 用户点查询没反应会以为页面坏了 —— 比「数据是假的」更让人困惑。
 *
 * 20261029-chenweihua：筛选不生效时要如实说
 * ------------------------------------------------------------------
 * 匹配不上列的筛选项（例：原型《开票记录报表》的「产品分类」筛选，
 * 示例数据里根本没有这一列）会被跳过，
 * 但页面会拿到 skipped 清单并明确提示「该筛选项在当前示例数据下不生效」，
 * 而不是默默忽略让人以为筛选过了。
 */
import type { CrmSampleRow } from '@/views/crms/stat/report/sampleData';
import type { CrmReportColumnDef, CrmReportDef } from '@/views/crms/stat/report/registry';

/** 一条筛选条件 */
export interface SampleFilter {
  /** 控件类型 */
  type: string;
  /** 控件标题（原型文案） */
  label: string;
  /** 当前值 */
  value: unknown;
  /** 已解析的可读值：人员 id → 姓名、部门 id → 部门名 */
  resolved?: string | null;
}

/** 筛选结果 */
export interface SampleFilterResult {
  /** 过滤后的行 */
  rows: CrmSampleRow[];
  /** 没能生效的筛选项标题 */
  skipped: string[];
}

/** 找标题匹配的列 */
function columnByTitle(def: CrmReportDef, title: string): CrmReportColumnDef | undefined {
  return def.columns.find(column => column.title === title);
}

/** 找标题含关键词的第一列 */
function columnByTitlePattern(def: CrmReportDef, pattern: RegExp): CrmReportColumnDef | undefined {
  return def.columns.find(column => pattern.test(column.title));
}

/** 时间列：标题含「时间 / 日期」，或 key 为 time */
function timeColumn(def: CrmReportDef): CrmReportColumnDef | undefined {
  const byKey = def.columns.find(column => column.key === 'time');
  if (byKey) return byKey;
  return columnByTitlePattern(def, /时间|日期/);
}

/** 行里的时间值 → Date；解析不了返回 null */
function parseRowDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value;
  const text = String(value);
  const monthOnly = /^(\d{4})-(\d{2})$/.exec(text);
  if (monthOnly) {
    return new Date(Number(monthOnly[1]), Number(monthOnly[2]) - 1, 1);
  }
  const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dayOnly) {
    return new Date(Number(dayOnly[1]), Number(dayOnly[2]) - 1, Number(dayOnly[3]));
  }
  const parsed = new Date(text.replace(' ', 'T'));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** 人员筛选命中的列（负责人员 / 员工姓名 / 创建人员…） */
function ownerColumn(def: CrmReportDef): CrmReportColumnDef | undefined {
  return columnByTitlePattern(def, /人员|员工|所属人员|经手人员|发送人|姓名/);
}

/** 部门筛选命中的列 */
function deptColumn(def: CrmReportDef): CrmReportColumnDef | undefined {
  return columnByTitlePattern(def, /部门/);
}

/** 按人员 / 部门筛选 */
function filterByText(rows: CrmSampleRow[], column: CrmReportColumnDef, expected: string): CrmSampleRow[] {
  return rows.filter(row => String(row[column.key] ?? '') === expected);
}

/** 按日期区间筛选 */
function filterByDateRange(rows: CrmSampleRow[], column: CrmReportColumnDef, range: [number, number]): CrmSampleRow[] {
  const start = new Date(range[0]);
  const end = new Date(range[1]);
  return rows.filter(row => {
    const date = parseRowDate(row[column.key]);
    if (!date) return false;
    return date.getTime() >= start.getTime() && date.getTime() <= end.getTime();
  });
}

/** 按月份区间筛选 */
function filterByMonthRange(rows: CrmSampleRow[], column: CrmReportColumnDef, range: [number, number]): CrmSampleRow[] {
  const start = new Date(range[0]);
  const end = new Date(range[1]);
  const startKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
  const endKey = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}`;
  return rows.filter(row => {
    const date = parseRowDate(row[column.key]);
    if (!date) return false;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return key >= startKey && key <= endKey;
  });
}

/** 按年份筛选 */
function filterByYear(rows: CrmSampleRow[], column: CrmReportColumnDef, year: number): CrmSampleRow[] {
  return rows.filter(row => {
    const date = parseRowDate(row[column.key]);
    return date ? date.getFullYear() === year : false;
  });
}

/** 按统计期间（yyyy-MM）筛选 */
function filterByPeriod(rows: CrmSampleRow[], column: CrmReportColumnDef, period: string): CrmSampleRow[] {
  return rows.filter(row => {
    const date = parseRowDate(row[column.key]);
    if (!date) return false;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return key === period;
  });
}

/** 按下拉值筛选（列标题与筛选项标题同名） */
function filterBySelect(rows: CrmSampleRow[], column: CrmReportColumnDef, expected: string): CrmSampleRow[] {
  return rows.filter(row => String(row[column.key] ?? '') === expected);
}

/**
 * 应用一组筛选条件。
 *
 * @param def 报表定义
 * @param rows 示例行
 * @param filters 筛选条件
 * @returns 过滤后的行 + 没能生效的筛选项
 */
export function applySampleFilters(
  def: CrmReportDef,
  rows: CrmSampleRow[],
  filters: SampleFilter[]
): SampleFilterResult {
  const skipped: string[] = [];
  let result = rows;

  filters.forEach(filter => {
    if (filter.value === null || filter.value === undefined || filter.value === '') return;
    const applied = applyOneFilter({ def, rows: result, filter, skipped });
    if (applied) result = applied;
  });

  return { rows: result, skipped };
}

/** 应用单条筛选条件的上下文 */
interface OneFilterContext {
  /** 报表定义 */
  def: CrmReportDef;
  /** 当前行集 */
  rows: CrmSampleRow[];
  /** 筛选条件 */
  filter: SampleFilter;
  /** 没能生效的筛选项（就地往里记） */
  skipped: string[];
}

/**
 * 应用单条筛选条件。
 *
 * @returns 过滤后的行；该条件不适用时返回 null 并把标题记进 skipped
 */
function applyOneFilter(ctx: OneFilterContext): CrmSampleRow[] | null {
  const { def, rows, filter } = ctx;
  const { type, label, value } = filter;

  if (type === 'user') {
    const column = ownerColumn(def);
    const expected = filter.resolved ?? '';
    if (!column || !expected) {
      ctx.skipped.push(label);
      return null;
    }
    return filterByText(rows, column, expected);
  }

  if (type === 'dept') {
    const column = deptColumn(def);
    const expected = filter.resolved ?? '';
    if (!column || !expected) {
      ctx.skipped.push(label);
      return null;
    }
    return filterByText(rows, column, expected);
  }

  if (type === 'select') {
    const column = columnByTitle(def, label);
    if (!column) {
      ctx.skipped.push(label);
      return null;
    }
    return filterBySelect(rows, column, String(value));
  }

  if (type === 'year') {
    const column = timeColumn(def);
    if (!column) {
      ctx.skipped.push(label);
      return null;
    }
    return filterByYear(rows, column, Number(value));
  }

  if (type === 'period') {
    const column = timeColumn(def);
    if (!column) {
      ctx.skipped.push(label);
      return null;
    }
    return filterByPeriod(rows, column, String(value));
  }

  if (type === 'dateRange' || type === 'monthRange') {
    const column = timeColumn(def);
    if (!column || !Array.isArray(value)) {
      ctx.skipped.push(label);
      return null;
    }
    const range = value as [number, number];
    return type === 'dateRange' ? filterByDateRange(rows, column, range) : filterByMonthRange(rows, column, range);
  }

  // 「按月统计」是粒度而不是范围，静态示例数据下没有对应的分组口径
  ctx.skipped.push(label);
  return null;
}

/**
 * 按指定列排序。
 *
 * 20261029-chenweihua：数值列倒序、文本列正序 ——
 * 报表的排序项是「成交金额」「审批处理」这类字段名，
 * 排序方向固定比让人再选一次方向更贴近原型（原型只有字段下拉，没有方向开关）。
 *
 * @param def 报表定义
 * @param rows 示例行
 * @param sortLabel 排序项（列标题）
 * @returns 排序后的行（找不到该列时原样返回）
 */
export function applySampleSort(def: CrmReportDef, rows: CrmSampleRow[], sortLabel: string): CrmSampleRow[] {
  const column = columnByTitle(def, sortLabel);
  if (!column) return rows;
  const numeric = Boolean(column.format) && column.format !== 'percent';
  return [...rows].sort((left, right) => {
    const a = left[column.key];
    const b = right[column.key];
    if (numeric) {
      const numA = Number(a);
      const numB = Number(b);
      if (numA === numB) return 0;
      return numB - numA;
    }
    return String(a ?? '').localeCompare(String(b ?? ''), 'zh-CN');
  });
}
