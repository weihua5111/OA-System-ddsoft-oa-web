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

/** 循环分页拉全量（后端单页上限 200），供导出用 */
export async function fetchAllRows(configId: string, params?: Record<string, any>): Promise<Record<string, any>[]> {
  const pageSize = 200;
  const rows: Record<string, any>[] = [];
  let page = 1;
  for (;;) {
    // 分页翻页天然串行（下一页依赖上一页的 total），此处 await 属于必要顺序
    // eslint-disable-next-line no-await-in-loop
    const { data } = await fetchDataPage(configId, { page, limit: pageSize, ...(params || {}) });
    const records = data?.records || [];
    rows.push(...records);
    const total = data?.total || 0;
    page += 1;
    if (records.length === 0 || rows.length >= total) {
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
      if (value === null || value === undefined || value === '') return;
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
