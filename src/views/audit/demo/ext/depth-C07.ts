/**
 * C07-fraud-insight-portal 分区前端深度补齐共享工具（仅本分区页面使用）。
 * 提供：真实当前时间留痕、响应式轨迹表、浏览器 Blob 导出（CSV 带 BOM / Word .doc HTML / Markdown）。
 * 演示态写操作只在前端内存态生效，刷新页面后由各 demo 内存库复位，页面需如实披露。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';

const BOM = String.fromCharCode(0xfeff);

/** yyyy-MM-dd HH:mm 真实当前时间（留痕统一口径） */
export function nowMinute(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

/** yyyyMMdd-HHmm 文件时间戳 */
export function fileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

export interface DepthTrailEntry {
  at: string;
  action: string;
  operator: string;
  note?: string;
}

/** 页面本地轨迹表：key 为业务记录 id，组件内 reactive 保持会话内更新 */
export function createTrailMap(): Record<string, DepthTrailEntry[]> {
  return reactive<Record<string, DepthTrailEntry[]>>({});
}

export function ensureTrail(
  map: Record<string, DepthTrailEntry[]>,
  id: string,
  seed?: DepthTrailEntry
): DepthTrailEntry[] {
  if (!map[id]) map[id] = seed ? [{ ...seed }] : [];
  return map[id];
}

export function pushTrail(
  map: Record<string, DepthTrailEntry[]>,
  id: string,
  entry: { action: string; note?: string; operator?: string }
): void {
  if (!map[id]) map[id] = [];
  map[id].unshift({
    at: nowMinute(),
    action: entry.action,
    operator: entry.operator || '审计监察部（演示）',
    note: entry.note
  });
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** 导出 CSV：UTF-8 BOM 保证 Excel 中文不乱码；rows 基于当前筛选全量数据而非当前页 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  const blob = new Blob([`${BOM}${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(filename, blob);
}

export function escapeHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 导出 Word 可打开的 .doc（HTML 内核，含表格样式），真实下载 */
export function downloadWordDoc(filename: string, title: string, bodyHtml: string): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title><style>body{font-family:'SimSun','宋体',serif;font-size:12pt;line-height:1.7;color:#222}h1{font-size:18pt;text-align:center;margin-bottom:12pt}h2{font-size:14pt;margin-top:14pt}table{border-collapse:collapse;width:100%;margin:8pt 0}th,td{border:1px solid #888;padding:4pt 8pt;font-size:10.5pt;vertical-align:top}th{background:#f0f0f0}p{margin:6pt 0}</style></head><body><h1>${escapeHtml(
    title
  )}</h1>${bodyHtml}</body></html>`;
  const blob = new Blob([`${BOM}${html}`], { type: 'application/msword;charset=utf-8' });
  downloadBlob(filename.endsWith('.doc') ? filename : `${filename}.doc`, blob);
}

/** 导出 Markdown 文本文件 */
export function downloadMarkdown(filename: string, markdown: string): void {
  const blob = new Blob([`${BOM}${markdown}`], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(filename.endsWith('.md') ? filename : `${filename}.md`, blob);
}

/** 生成简单 HTML 表格（Word 导出复用） */
export function htmlTable(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const head = `<tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
  const body = rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c ?? '')}</td>`).join('')}</tr>`).join('');
  return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

/**
 * 批量删除：按选中 key 从当前行集合过滤目标，并发复用页面既有 remove（数据层状态守卫仍生效）。
 * 返回实际提交删除的条数；调用方负责二次确认、toast、清空勾选与 reload。
 */
export async function removeSelectedRows<T>(opts: {
  rows: T[];
  keys: Array<string | number>;
  keyOf: (row: T) => string | number;
  remove: (row: T) => unknown | Promise<unknown>;
}): Promise<number> {
  const selected = new Set(opts.keys);
  const targets = opts.rows.filter(r => selected.has(opts.keyOf(r)));
  await Promise.all(targets.map(row => opts.remove(row)));
  return targets.length;
}
