/**
 * 20261227-chenweihua：内控审计统一导出 / 打印工具（L5 打印导出规范）。
 * 格式对齐 demo/ext/depth-C10.ts 的 exportTableCsv / downloadWord：
 * - CSV 带 UTF-8 BOM，Excel 直接打开不乱码，单元格按 RFC4180 转义；
 * - Word 导出为 Word 兼容 HTML（.doc，application/msword），真实 Blob 下载，非 toast 假导出；
 * - 打印统一走 window.print()，由壳层 @media print 样式隐藏侧栏/顶栏/操作区并输出页眉页脚；
 *   另存 PDF 由浏览器打印对话框「目标打印机 → 另存为 PDF」完成，本工具不引入第三方依赖。
 */
import dayjs from 'dayjs';

const BOM = String.fromCharCode(0xfeff);

export function auditNowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function auditFileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

export function auditEscapeHtml(value: unknown): string {
  return String(value ?? '').replace(
    /[&<>"']/g,
    ch =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[ch] as string
  );
}

export function auditDownloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function ensureExtension(name: string, ext: string): string {
  const lower = name.toLowerCase();
  return lower.endsWith(ext) ? name : `${name}${ext}`;
}

export function auditCsvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export interface AuditCsvColumn<T> {
  title: string;
  /** 纯 render 列可省略 key；无 render 时必须提供 key 以取值 */
  key?: keyof T | string;
  render?: (row: T) => unknown;
}

/**
 * 统一 CSV 导出（带 BOM）。
 * 用法一（对象列）：auditExportCsv('风险台账', [{ title: '名称', key: 'name' }], rows)
 * 用法二（表头 + 二维数组）：auditExportCsv('风险台账', ['名称', '等级'], rows.map(r => [r.name, r.level]))
 */
export function auditExportCsv<T>(name: string, columns: Array<AuditCsvColumn<T>>, rows: T[]): void;
export function auditExportCsv(name: string, headers: string[], rows: Array<Array<unknown>>): void;
export function auditExportCsv(name: string, columns: Array<AuditCsvColumn<unknown> | string>, rows: unknown[]): void {
  const filename = ensureExtension(name, '.csv');
  const isObjectColumns = columns.length > 0 && typeof columns[0] !== 'string';
  let headers: string[];
  let bodyRows: Array<Array<unknown>>;
  if (isObjectColumns) {
    const objectColumns = columns as Array<AuditCsvColumn<unknown>>;
    headers = objectColumns.map(col => col.title);
    bodyRows = (rows as Array<Record<string, unknown>>).map(row =>
      objectColumns.map(col => {
        if (col.render) return col.render(row);
        if (col.key === undefined) return '';
        return row[col.key as string];
      })
    );
  } else {
    headers = columns as string[];
    bodyRows = rows as Array<Array<unknown>>;
  }
  const head = headers.map(auditCsvCell).join(',');
  const body = bodyRows.map(row => row.map(auditCsvCell).join(',')).join('\r\n');
  auditDownloadBlob(filename, `${BOM}${head}\r\n${body}`, 'text/csv;charset=utf-8');
}

/** 统一 Word（.doc 兼容 HTML）导出；bodyHtml 为已拼好的表格/章节 HTML。 */
export function auditExportWord(name: string, title: string, bodyHtml: string): void {
  const filename = ensureExtension(name, '.doc');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${auditEscapeHtml(title)}</title>
<style>body{font-family:"SimSun","Microsoft YaHei",serif;font-size:12pt;line-height:1.6;}h1{font-size:18pt;text-align:center;}h2{font-size:14pt;}table{border-collapse:collapse;width:100%;margin:8px 0;}th,td{border:1px solid #333;padding:6px;font-size:10.5pt;vertical-align:top;}th{background:#f0f0f0;}.meta{color:#555;font-size:10.5pt;}</style></head>
<body><h1>${auditEscapeHtml(title)}</h1>${bodyHtml}
<p class="meta" style="margin-top:24px;">导出时间：${auditNowText()}（前端演示数据，刷新后复位）</p>
</body></html>`;
  auditDownloadBlob(filename, `${BOM}${html}`, 'application/msword;charset=utf-8');
}

/**
 * 统一打印入口：调用浏览器打印对话框。
 * 打印样式由 audit-shell.vue 的 @media print 与 AuditPage.vue 的打印页眉共同提供；
 * 选择「另存为 PDF」即可导出 PDF（页码由浏览器页眉页脚控制，可在对话框中关闭/开启）。
 */
export function auditPrint(): void {
  window.print();
}
