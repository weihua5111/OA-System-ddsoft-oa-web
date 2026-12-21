// DCIM 通用 CSV 导出：UTF-8 BOM 防中文乱码，字段转义，浏览器原生下载。
// 依赖：无。被依赖：DcimMonitor（点表导出）等 DCIM 页面。
// 约束：导出内容含来源标注列，明确区分真实采集与登记/演示值，不伪造数据。

/** CSV 字段转义：含逗号/引号/换行时用双引号包裹并转义内部引号 */
function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  const needsQuote = s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r');
  // 用 split/join 转义双引号，避免源码里的正则字面量干扰静态导出扫描
  return needsQuote ? `"${s.split('"').join('""')}"` : s;
}

/** 导出 CSV 文件；filename 不含扩展名 */
export function exportCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const lines = [headers, ...rows].map(row => row.map(csvCell).join(','));
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** 生成带时间戳的文件名前缀，避免多次导出互相覆盖 */
export function exportStamp(prefix: string): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${prefix}_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
