/**
 * 20261227：AUDIT-DEPTH C01-grc 分区深度补齐共享工具（仅 src/views/audit/grc 25 页使用）。
 *
 * 能力边界：
 * 1. 真实文件导出：CSV（带 UTF-8 BOM，Excel 可直接打开）/ Word .doc（HTML 内核）/ Markdown，
 *    均通过 Blob + a.download 触发浏览器下载，不做只 toast 的假导出；
 * 2. 操作留痕：模块级内存时间线（dayjs 真实当前时间 + 演示操作人），刷新页面后复位，
 *    与各页既有 demo store 的 track/轨迹互补，不修改后端、不写数据库；
 * 3. 前端演示内存覆盖层：对既有 demo 内存库记录的编辑/删除/新增做会话级覆盖（upsert/remove/extras），
 *    页面重新拉取后仍叠加生效，浏览器整页刷新后复位；不改动既有演示 ID 与跨模块引用。
 */
import { defineComponent, h, reactive } from 'vue';
import { NEmpty, NTimeline, NTimelineItem } from 'naive-ui';
import dayjs from 'dayjs';

/** 演示态操作人（真实接入后由登录上下文替换） */
export const C01_OPERATOR = '演示管理员（内控合规部）';

export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function todayText(): string {
  return dayjs().format('YYYY-MM-DD');
}

export function fileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

// ---------------- 真实文件导出 ----------------

export interface C01Column<T> {
  title: string;
  key: string;
  format?: (row: T) => string | number | null | undefined;
}

export interface C01ExportOptions<T> {
  filename: string;
  title: string;
  columns: C01Column<T>[];
  rows: T[];
  intro?: string;
}

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cellText<T>(col: C01Column<T>, row: T): string {
  const v = col.format ? col.format(row) : (row as Record<string, unknown>)[col.key];
  return v === null || v === undefined ? '' : String(v);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function csvEscape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** 导出 CSV（当前筛选全量数据由调用方拉取后传入），返回导出行数 */
export function exportCsv<T>(filename: string, columns: C01Column<T>[], rows: T[]): number {
  const header = columns.map(c => csvEscape(c.title)).join(',');
  const body = rows.map(row => columns.map(c => csvEscape(cellText(c, row))).join(',')).join('\r\n');
  const content = `\uFEFF${header}\r\n${body}`;
  const name = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  triggerDownload(new Blob([content], { type: 'text/csv;charset=utf-8' }), name);
  return rows.length;
}

/** 导出 Word 可打开的 .doc（HTML 内核，含标题、导出时间、记录表），返回导出行数 */
export function exportWordDoc<T>(opts: C01ExportOptions<T>): number {
  const { filename, title, columns, rows, intro } = opts;
  const th = columns.map(c => `<th>${escapeHtml(c.title)}</th>`).join('');
  const trs = rows
    .map(
      row => `<tr>${columns.map(c => `<td>${escapeHtml(cellText(c, row)).replace(/\n/g, '<br/>')}</td>`).join('')}</tr>`
    )
    .join('');
  const emptyRow = `<tr><td colspan="${columns.length}" style="text-align:center;color:#8f959e;">暂无记录</td></tr>`;
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->
<style>
body{font-family:"SimSun","宋体",serif;font-size:12px;color:#1f2329;}
h2{text-align:center;font-size:18px;margin:8px 0 12px;}
.meta{color:#646a73;font-size:11px;margin-bottom:10px;}
table{border-collapse:collapse;width:100%;}
th,td{border:1px solid #8f959e;padding:6px 8px;font-size:11px;vertical-align:top;text-align:left;}
th{background:#f2f3f5;font-weight:600;}
</style>
</head>
<body>
<h2>${escapeHtml(title)}</h2>
<div class="meta">导出时间：${nowText()}&nbsp;&nbsp;导出人：${escapeHtml(C01_OPERATOR)}&nbsp;&nbsp;记录数：${rows.length} 条${
    intro ? `&nbsp;&nbsp;${escapeHtml(intro)}` : ''
  }</div>
<table><thead><tr>${th}</tr></thead><tbody>${trs || emptyRow}</tbody></table>
</body>
</html>`;
  const name = filename.endsWith('.doc') ? filename : `${filename}.doc`;
  triggerDownload(new Blob([`\uFEFF${html}`], { type: 'application/msword;charset=utf-8' }), name);
  return rows.length;
}

/** 导出 Markdown 台账，返回导出行数 */
export function exportMarkdown<T>(opts: C01ExportOptions<T>): number {
  const { filename, title, columns, rows } = opts;
  const mdCell = (v: string): string => v.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br/>');
  const head = `| ${columns.map(c => c.title).join(' | ')} |`;
  const sep = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map(row => `| ${columns.map(c => mdCell(cellText(c, row))).join(' | ')} |`).join('\n');
  const md = `# ${title}\n\n> 导出时间：${nowText()}  导出人：${C01_OPERATOR}  记录数：${rows.length} 条\n\n${head}\n${sep}\n${
    body || '| 暂无记录 |'
  }\n`;
  const name = filename.endsWith('.md') ? filename : `${filename}.md`;
  triggerDownload(new Blob([`\uFEFF${md}`], { type: 'text/markdown;charset=utf-8' }), name);
  return rows.length;
}

// ---------------- 操作留痕（会话内存） ----------------

export interface C01Trace {
  time: string;
  operator: string;
  action: string;
  detail: string;
}

const traceMap = reactive(new Map<string, C01Trace[]>());

export function traceScope(entity: string, id: string): string {
  return `${entity}::${id || '*'}`;
}

/** 追加一条操作留痕（最新在前）；scope 由 traceScope 生成 */
export function addTrace(scope: string, action: string, detail = ''): void {
  const list = traceMap.get(scope) ?? [];
  list.unshift({ time: nowText(), operator: C01_OPERATOR, action, detail });
  traceMap.set(scope, list);
}

export function tracesOf(scope: string): C01Trace[] {
  return traceMap.get(scope) ?? [];
}

/** 按实体前缀聚合全部明细 scope 的留痕（用于无详情抽屉的聚合页，如内控工作台），最新在前 */
export function tracesOfEntity(entity: string): C01Trace[] {
  const prefix = `${entity}::`;
  return Array.from(traceMap.entries())
    .filter(([scope]) => scope.startsWith(prefix))
    .flatMap(([, list]) => list)
    .sort((a, b) => b.time.localeCompare(a.time));
}

/** 详情抽屉内直接放置的留痕时间线（无留痕时显示空态） */
export const C01TraceTimeline = defineComponent({
  name: 'C01TraceTimeline',
  props: {
    entity: { type: String, required: true },
    id: { type: String, default: '' },
    /** 聚合该实体下全部明细 scope（聚合页无单一详情 id 时使用） */
    aggregate: { type: Boolean, default: false },
    emptyText: { type: String, default: '暂无本会话操作留痕（既有流转轨迹见上方记录）' }
  },
  setup(props) {
    return () => {
      const list = props.aggregate ? tracesOfEntity(props.entity) : tracesOf(traceScope(props.entity, props.id));
      if (!list.length) return h(NEmpty, { description: props.emptyText, size: 'small' });
      return h(NTimeline, null, {
        default: () =>
          list.map(t =>
            h(
              NTimelineItem,
              { type: 'info', title: `${t.action} · ${t.time}` },
              {
                default: () =>
                  h('div', { style: { marginTop: '2px' } }, [
                    h('div', { style: { fontSize: '11px', color: 'var(--pv-muted)' } }, `操作人：${t.operator}`),
                    t.detail
                      ? h(
                          'div',
                          {
                            style: {
                              fontSize: '12px',
                              color: 'var(--pv-text-2)',
                              lineHeight: '1.5',
                              marginTop: '2px',
                              whiteSpace: 'pre-wrap'
                            }
                          },
                          t.detail
                        )
                      : null
                  ])
              }
            )
          )
      });
    };
  }
});

// ---------------- 演示内存覆盖层（编辑 / 删除 / 新增） ----------------

interface OverlayState {
  upserts: Map<string, unknown>;
  removed: Set<string>;
  extras: unknown[];
}

const overlayMap = new Map<string, OverlayState>();

function overlayState(key: string): OverlayState {
  let state = overlayMap.get(key);
  if (!state) {
    state = { upserts: new Map(), removed: new Set(), extras: [] };
    overlayMap.set(key, state);
  }
  return state;
}

/**
 * 将覆盖层叠加到接口/内存库返回的当前列表：
 * 过滤已删除、应用编辑覆盖、追加本会话新增（排除已被接口返回的同 ID 记录）。
 */
export function overlayList<T extends { id: string }>(key: string, rows: T[]): T[] {
  const state = overlayState(key);
  const upserts = state.upserts as Map<string, T>;
  const extras = state.extras as T[];
  const merged: T[] = [];
  const seen = new Set<string>();
  rows.forEach(row => {
    if (state.removed.has(row.id)) return;
    seen.add(row.id);
    merged.push(upserts.get(row.id) ?? row);
  });
  extras.forEach(row => {
    if (state.removed.has(row.id) || seen.has(row.id)) return;
    merged.push(upserts.get(row.id) ?? row);
  });
  return merged;
}

/** 分页结果叠加覆盖层，并按当前页删除数/本键新增数微调 total（演示态口径） */
export function overlayPage<T extends { id: string }>(
  key: string,
  rows: T[],
  total: number
): { rows: T[]; total: number } {
  const state = overlayState(key);
  const merged = overlayList(key, rows);
  const removedOnPage = rows.filter(r => state.removed.has(r.id)).length;
  const extrasCount = (state.extras as T[]).filter(e => !state.removed.has(e.id)).length;
  return { rows: merged, total: Math.max(0, total - removedOnPage + extrasCount) };
}

/** 新增或编辑保存（按 id 判定；已存在记录走 upsert，新记录进 extras） */
export function overlayUpsert<T extends { id: string }>(key: string, row: T, existed: boolean): void {
  const state = overlayState(key);
  state.removed.delete(row.id);
  if (existed) {
    state.upserts.set(row.id, row);
    const idx = state.extras.findIndex(e => (e as { id: string }).id === row.id);
    if (idx >= 0) state.extras.splice(idx, 1);
  } else {
    const idx = state.extras.findIndex(e => (e as { id: string }).id === row.id);
    if (idx >= 0) state.extras.splice(idx, 1, row);
    else state.extras.push(row);
  }
}

export function overlayRemove(key: string, id: string): void {
  const state = overlayState(key);
  state.removed.add(id);
  state.upserts.delete(id);
}

export function overlayNewId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}
