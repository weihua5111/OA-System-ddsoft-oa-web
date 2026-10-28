/**
 * CMR 列表导出（当前页）
 *
 * 20261026-chenweihua：
 * - 全量导出要走后端异步导出队列（导出记录表 + 任务 + 下载链接），
 *   本轮只导出当前页，所以在前端拼 CSV 直接下载；
 *   也正因为只有当前页，按钮与文件名都必须写明「当前页」，否则用户会把它当成全量数据。
 * - CSV 必须带 UTF-8 BOM：Excel 打开无 BOM 的 UTF-8 CSV 会按本地编码猜，
 *   中文表头会变成乱码，用户第一反应是「导出的数据坏了」。
 */

/** 导出列定义：表头 + 取值字段；get 不传时按 key 取原始字段值 */
export interface CrmExportColumn<T = object> {
  /** 表头文案 */
  title: string;
  /** 取值字段 */
  key: string;
  /** 自定义取值（字典翻译、金额与日期格式化）；不传则取原始字段值 */
  get?: (row: T) => string | number | null | undefined;
}

/** CSV 单元格转义：含逗号 / 引号 / 换行时用双引号包起来，内部引号翻倍 */
function escapeCell(value: string): string {
  if (!/[",\r\n]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

/** 读原始字段：行对象是 interface 声明的，没有索引签名，这里只能过一次窄化的断言 */
function readRawField(row: object, key: string): unknown {
  return (row as Record<string, unknown>)[key];
}

/** 单元格取值：优先用自定义取值，其次取原始字段；空值统一成空串 */
function readCell<T extends object>(row: T, column: CrmExportColumn<T>): string {
  const raw = column.get ? column.get(row) : readRawField(row, column.key);
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

/**
 * 把当前页的行导出成 CSV 并触发浏览器下载。
 *
 * @param rows 当前页的行数据
 * @param columns 导出列定义（与列表可见列一致）
 * @param fileName 下载文件名（含 .csv）
 */
export function exportCrmCsv<T extends object>(rows: T[], columns: CrmExportColumn<T>[], fileName: string): void {
  const header = columns.map(column => escapeCell(column.title)).join(',');
  const body = rows.map(row => columns.map(column => escapeCell(readCell(row, column))).join(','));
  // BOM 必须在最前面，否则 Excel 认不出 UTF-8
  const content = `\uFEFF${[header, ...body].join('\r\n')}`;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** 文件名时间戳：yyyyMMdd-HHmm */
function stampOf(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `${day}-${time}`;
}

/** 生成下载文件名：形如「客户列表-20261026-1530.csv」 */
export function buildCrmExportFileName(baseName: string, now: Date = new Date()): string {
  return `${baseName}-${stampOf(now)}.csv`;
}
