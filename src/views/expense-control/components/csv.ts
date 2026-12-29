// 20261229-chenweihua：费控导出/导入工具（CSV / Markdown 下载与 CSV 解析）。
// 约束：导出与页面使用同一份行数据与列配置（口径一致）；文件名含期间或时间戳；引用字段双引号转义。

export interface CsvColumn<T> {
  key?: string;
  label: string;
  format?: (row: T) => string | number | null | undefined;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function escapeCsv(value: unknown): string {
  const text = cellText(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function rawCellOf<T>(col: CsvColumn<T>, row: T): string | number | null | undefined {
  if (col.format) return col.format(row);
  if (!col.key) return '';
  return (row as Record<string, unknown>)[col.key] as string | number | null | undefined;
}

export function buildCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const header = columns.map(col => escapeCsv(col.label)).join(',');
  const lines = rows.map(row => columns.map(col => escapeCsv(rawCellOf(col, row))).join(','));
  return [header, ...lines].join('\r\n');
}

export function fileStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function triggerDownload(filename: string, content: string, mime: string): void {
  // 仅浏览器环境执行（vitest / SSR 下跳过，不抛错）
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv<T>(filename: string, columns: CsvColumn<T>[], rows: T[]): void {
  // BOM 让 Excel 正确识别 UTF-8 中文
  triggerDownload(
    filename.endsWith('.csv') ? filename : `${filename}.csv`,
    `\uFEFF${buildCsv(columns, rows)}`,
    'text/csv;charset=utf-8'
  );
}

export function downloadText(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  triggerDownload(filename, content, mime);
}

/** 解析 CSV 文本为二维数组（支持双引号包裹、转义双引号与单元格内换行）。 */
export function parseCsv(text: string): string[][] {
  const source = (text || '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      // 忽略 CR，等待 LF 或行尾结束
      if (source[i + 1] !== '\n') {
        row.push(cell.trim());
        cell = '';
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (ch === '\n') {
      row.push(cell.trim());
      cell = '';
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
  }
  return rows;
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取文件失败，请确认文件为 CSV 文本格式'));
    reader.readAsText(file, 'utf-8');
  });
}
