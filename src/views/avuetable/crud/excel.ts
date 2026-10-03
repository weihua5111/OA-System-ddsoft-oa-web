/**
 * 20261003-chenweihua：G3 表格 Excel 导入导出与级联的纯函数。
 * 意图：页面组件只做胶水（选文件、按钮、事件），可复用/可测逻辑全部收在这里。
 */
import { fetchDataPage } from '@/service/api/avue/binding';

export interface AvueColumn {
  prop?: string;
  label?: string;
  hide?: boolean;
  showColumn?: boolean;
  /** G3 级联：子列声明父列 prop，选项随父值动态过滤 */
  cascadeFrom?: string;
}

export interface ExportColumn {
  key: string;
  title: string;
}

/** 导出列：有 prop 有 label 且可见的列，系统列由配置器自行决定是否出现在 column 里 */
export function buildExportColumns(columns: AvueColumn[]): ExportColumn[] {
  const out: ExportColumn[] = [];
  for (const c of columns) {
    if (c.prop && c.label && c.hide !== true && c.showColumn !== false) {
      out.push({ key: c.prop, title: c.label });
    }
  }
  return out;
}

/** 循环分页拉全量（后端单页上限 200），供导出用
 * 终止条件：① 当前页不满一页（最后页必然不满）→ 自然到末页；② total 明确且已凑齐 → 提前停；
 * ③ 页数达到安全上限（total 缺失/异常时防死循环）。total 缺失（0）时不依赖它判断，不会再只拉一页就误返回。
 */
export async function fetchAllRows(configId: string, params?: Record<string, any>): Promise<Record<string, any>[]> {
  const pageSize = 200;
  // 页数安全上限：单页 200，上限 5000 页 = 100 万行，超出视为异常数据量，停止避免死循环
  const MAX_PAGES = 5000;
  const rows: Record<string, any>[] = [];
  let page = 1;
  for (;;) {
    // 分页翻页天然串行（下一页依赖上一页的 total），此处 await 属于必要顺序
    // eslint-disable-next-line no-await-in-loop
    const { data } = await fetchDataPage(configId, {
      ...(params || {}), // 外部筛选参数先展开，page/limit 固定由循环控制，防止外部值覆盖翻页参数
      page,
      limit: pageSize
    });
    const records = data?.records || [];
    rows.push(...records);
    const total = data?.total || 0;
    page += 1;
    if (records.length < pageSize || (total > 0 && rows.length >= total) || page > MAX_PAGES) {
      return rows;
    }
  }
}

/** 解析 Excel 二维数组（表头行 + 数据行）为行对象；空值与未知表头列剔除 */
export function parseImportSheet(sheetRows: unknown[][], columns: AvueColumn[]): Record<string, any>[] {
  if (!sheetRows || sheetRows.length === 0) {
    return [];
  }
  const header = (sheetRows[0] || []).map(h => String(h === undefined || h === null ? '' : h).trim());
  const propByLabel = new Map<string, string>();
  for (const c of columns) {
    if (c.prop && c.label) {
      propByLabel.set(c.label, c.prop);
    }
  }
  const rows: Record<string, any>[] = [];
  for (let i = 1; i < sheetRows.length; i += 1) {
    const line = sheetRows[i] || [];
    const row: Record<string, any> = {};
    let filled = false;
    header.forEach((label, idx) => {
      const prop = propByLabel.get(label);
      if (!prop) return;
      const value = line[idx];
      if (value === null || value === undefined) return;
      // 字符串空白视为空值（Excel 单元格可能粘贴进纯空格，trim 后再判空）
      if (typeof value === 'string' && value.trim() === '') return;
      row[prop] = value;
      filled = true;
    });
    if (filled) {
      rows.push(row);
    }
  }
  return rows;
}

/** 级联列索引：子列 prop -> 父列 prop */
export function buildCascadeMap(columns: AvueColumn[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const c of columns) {
    if (c.cascadeFrom) {
      map.set(c.prop || '', c.cascadeFrom);
    }
  }
  return map;
}

/** 取当前表单里父字段的值，作为级联过滤的 rowValue */
export function buildRowValue(form: Record<string, any>, parentProp: string): string {
  const value = form[parentProp];
  if (value === null || value === undefined) {
    return '';
  }
  return String(value);
}
