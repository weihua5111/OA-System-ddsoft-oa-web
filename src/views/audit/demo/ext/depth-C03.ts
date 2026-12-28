/**
 * 20261227：C03 风险与内控体系 / 标准库 / SoD / CSA / 控制测试 / 缺陷评价 / 外部 分区深度补齐共享工具。
 * 仅 C03 分区 32 个页面使用；复用 insight 域已验证的浏览器真实下载（CSV 带 UTF-8 BOM，Excel 中文不乱码），
 * 不引入新依赖。演示态写操作仍落在各 demo 内存 reactive store，刷新页面复位（与既有演示架构一致）。
 */
import { downloadCsv, downloadText, fileStamp } from '../../insight/insight-common';

export { downloadCsv, downloadText, fileStamp };

/** 导出带时间戳文件名的 CSV（基于当前筛选条件的全量数据，而非当前分页） */
export function c03Csv(
  filename: string,
  header: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  downloadCsv(`${filename}-${fileStamp()}.csv`, header, rows);
}

/** HTML 转义，防止导出报告中的业务文本破坏文档结构 */
export function c03Escape(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 导出独立 HTML 报告（可直接用 Word 打开另存 .doc），含标题、导出时间与正文表格 */
export function c03HtmlReport(filename: string, title: string, bodyHtml: string): void {
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${c03Escape(title)}</title>
<style>
  body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #1f2937; margin: 32px; font-size: 13px; line-height: 1.7; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #6b7280; font-size: 12px; margin-bottom: 20px; }
  h2 { font-size: 15px; margin: 22px 0 8px; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 16px; }
  th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; font-size: 12px; }
  th { background: #f3f4f6; font-weight: 600; white-space: nowrap; }
  .kpi td { font-weight: 600; text-align: center; }
  .muted { color: #6b7280; }
</style>
</head>
<body>
  <h1>${c03Escape(title)}</h1>
  <div class="meta">导出时间：${fileStamp().replace(/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/, '$1-$2-$3 $4:$5')} · 内控审计演示数据（前端内存态，刷新复位）</div>
  ${bodyHtml}
</body>
</html>`;
  downloadText(`${filename}-${fileStamp()}.html`, html, 'text/html;charset=utf-8');
}

/** 把对象数组转为 HTML 表格（首行表头），供 c03HtmlReport 使用 */
export function c03Table(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const head = headers.map(h => `<th>${c03Escape(h)}</th>`).join('');
  const body = rows.map(r => `<tr>${r.map(c => `<td>${c03Escape(c ?? '')}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
