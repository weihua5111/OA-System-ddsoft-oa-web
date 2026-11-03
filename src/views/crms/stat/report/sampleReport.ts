/**
 * CRM 报表静态示例取数
 *
 * 20261029-chenweihua：这一层做什么
 * ------------------------------------------------------------------
 * 把「生成示例行 → 应用筛选 → 排序 → 切页 → 算摘要」串成一次取数，
 * 让页面只管调一个函数就能拿到 rows / total / summary。
 * 页面里不写这些步骤，是为了让「静态模式」的取数口径集中在一处 ——
 * 后端端点（BP-01）交付后，换掉的就是这一层，页面其余部分不用动。
 */
import type { CrmReportSummaryItem } from '@/types/api/crms';
import { buildSampleRows, buildSampleSummary } from '@/views/crms/stat/report/sampleData';
import type { CrmSampleRow } from '@/views/crms/stat/report/sampleData';
import { applySampleFilters, applySampleSort } from '@/views/crms/stat/report/sampleFilter';
import type { SampleFilter } from '@/views/crms/stat/report/sampleFilter';
import type { CrmReportDef } from '@/views/crms/stat/report/registry';

/** 取数入参 */
export interface SampleReportQuery {
  /** 报表定义 */
  def: CrmReportDef;
  /** 页码（1 起） */
  pageNum: number;
  /** 每页条数 */
  pageSize: number;
  /** 筛选条件 */
  filters: SampleFilter[];
  /** 排序项（列标题）；为空表示不排序 */
  sortLabel?: string | null;
}

/** 取数结果 */
export interface SampleReportResult {
  /** 当前页的行 */
  rows: CrmSampleRow[];
  /** 过滤后的总条数 */
  total: number;
  /** 摘要（按过滤后的全集聚合，不是按当前页） */
  summary: CrmReportSummaryItem[];
  /** 没能生效的筛选项标题 */
  skipped: string[];
}

/**
 * 取一页静态示例数据。
 *
 * @param query 入参
 * @returns 行 / 总数 / 摘要 / 失效筛选
 */
export function loadSampleReport(query: SampleReportQuery): SampleReportResult {
  const source = buildSampleRows(query.def);
  const filtered = applySampleFilters(query.def, source, query.filters);
  const sorted = query.sortLabel ? applySampleSort(query.def, filtered.rows, query.sortLabel) : filtered.rows;
  const start = Math.max(0, (query.pageNum - 1) * query.pageSize);
  const rows = sorted.slice(start, start + query.pageSize);
  return {
    rows,
    total: sorted.length,
    summary: buildSampleSummary(query.def, sorted),
    skipped: filtered.skipped
  };
}
