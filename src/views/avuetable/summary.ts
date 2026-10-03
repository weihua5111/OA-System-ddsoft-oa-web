/**
 * 20261003-chenweihua：表格列汇总的展示工具（纯函数，无副作用）。
 *
 * 意图：把后端 /avue/data page 接口返回的 summary（prop → 聚合值，
 * 物理列走全量 SQL、公式列走当前页内存聚合）转换成 el-table
 * summary-method 需要的「按列索引返回显示值」的字符串数组，
 * 保持与 @smallwei/avue 的 tableSummaryMethod 透传契约兼容。
 */

/** 后端聚合值可能是数字（SQL 聚合/BigDecimal）、字符串或 null */
export type SummaryValue = number | string | null;
export type SummaryMap = Record<string, SummaryValue>;

/** el-table summary-method 的列信息（只用到 property） */
export interface SummaryColumnLike {
  property?: string;
}

const TOTAL_LABEL = '合计';

/** 单值展示：null/undefined/空串统一显示为空，数字保留原始精度（不做千分位，避免合计数与库内不一致） */
export function formatSummaryCell(value: SummaryValue | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isNaN(value)) return '';
  return String(value);
}

/**
 * 生成汇总行：第一个有聚合值的列之前放「合计」标签，其余有值列直接显示值。
 * 若首列本身就是聚合列，则在该列值前加「合计：」前缀，避免丢列。
 *
 * @param columns el-table 传入的列数组（含无 property 的操作列/选择列）
 * @param summary 后端返回的聚合映射；为空时整行空白
 */
export function toSummaryRow(
  columns: ReadonlyArray<SummaryColumnLike>,
  summary: SummaryMap | null | undefined
): string[] {
  const cells = columns.map(col =>
    col.property && summary && Object.hasOwn(summary, col.property) ? formatSummaryCell(summary[col.property]) : ''
  );
  const firstValueIndex = cells.findIndex(cell => cell !== '');
  if (firstValueIndex < 0) return cells;
  // 值所在列不是第一列 → 第一列放「合计」标签（与 el-table 默认行为一致）
  if (firstValueIndex > 0) {
    cells[0] = TOTAL_LABEL;
  } else {
    cells[0] = `${TOTAL_LABEL}：${cells[0]}`;
  }
  return cells;
}
