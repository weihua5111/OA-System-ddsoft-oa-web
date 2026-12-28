/**
 * C08 数据审计 / 限额与量化 / 预警与监测 深度补齐共享工具（仅 C08 分区页面引用）。
 *
 * 边界声明：
 * - 本文件只提供前端演示态能力：真实 Blob 下载、会话内删除覆盖层、操作留痕覆盖层、
 *   抽屉子表内存维护；全部状态保存在浏览器内存，刷新页面后复位，不写后端、不改既有演示 ID。
 * - 既有 demo/ext 数据文件与 api 适配层的主数据增删改仍走原出口；本文件仅补齐
 *   「删除 / 留痕 / 子表维护」等跨页面共性的演示态缺口，避免在多个大体积种子文件中重复实现。
 */
import { ref } from 'vue';
import dayjs from 'dayjs';

export const C08_OPERATOR = '审计管理员（演示）';

/** 一次性注入 C08 深度补齐通用样式（类名与各页 scoped 样式共存，仅补充未定义的通用布局） */
const C08_STYLE_ID = 'c08-depth-style';
if (typeof document !== 'undefined' && !document.getElementById(C08_STYLE_ID)) {
  const styleEl = document.createElement('style');
  styleEl.id = C08_STYLE_ID;
  styleEl.textContent = `
.c08-batch-bar,.batch-bar{display:flex;align-items:center;gap:10px;padding:8px 10px;margin-bottom:10px;font-size:12px;color:var(--pv-text-2,#646a73);background:var(--pv-primary-soft,#eef3ff);border-radius:6px}
.c08-trace-row,.trace-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:6px 0;border-bottom:1px dashed var(--pv-border-soft,#e5e6eb);font-size:12px}
.c08-trace-time,.trace-time{color:var(--pv-muted,#8a9099);font-variant-numeric:tabular-nums}
.c08-trace-by,.trace-by{color:var(--pv-text-2,#4e5969)}
.c08-trace-note,.trace-note{flex-basis:100%;color:var(--pv-text,#1f2329)}
.c08-drawer-foot,.drawer-foot{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.c08-sub-head,.sub-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.c08-sub-ops,.sub-ops{display:inline-flex;gap:4px;margin-left:auto}
.trace-action{font-weight:600;color:var(--pv-text-2,#4e5969)}
.trace-operator{color:var(--pv-muted,#8a9099);margin-left:auto}
.trace-empty{padding:8px 0;font-size:12px;color:var(--pv-muted,#8a9099)}
.batch-bar{display:flex;align-items:center;gap:8px;margin:8px 0;font-size:12px;color:var(--pv-muted,#8a9099)}
.hit-add,.record-add{display:flex;gap:8px;margin:8px 0;flex-wrap:wrap}
.hit-add .n-input,.record-add .n-input{flex:1;min-width:180px}
.chip-del{margin-left:4px}
.full-width{width:100%}
.mi-head-right{display:inline-flex;align-items:center;gap:6px}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.f-row{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--pv-text-2,#4e5969)}
.f-row>label{font-weight:600}
.f-row>label i{color:var(--pv-error,#d03050);font-style:normal;margin-left:2px}
.f-row.span2{grid-column:1/-1}
.m-foot{display:flex;justify-content:flex-end;gap:8px}
.c08-modal{width:680px;max-width:94vw}
.op-log{margin-top:12px;padding-top:8px;border-top:1px solid var(--pv-border-soft,#e5e6eb)}
.graph-hint{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.chain-item{position:relative}
.chain-del{position:absolute;top:8px;right:8px}
.factor-toolbar{display:flex;justify-content:flex-end;margin-bottom:8px}
.scn-item{position:relative}
.scn-del{margin-left:auto}
.preset-ops{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}
.preset-name-row{display:flex;flex-direction:column;gap:6px;font-size:12px}
.hist-row{display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px dashed var(--pv-border-soft,#e5e6eb);font-size:12px;flex-wrap:wrap}
.hist-time{color:var(--pv-muted,#8a9099);font-variant-numeric:tabular-nums}
.hist-summary{flex:1;min-width:180px}
.hist-var{color:var(--pv-error,#d03050);font-variant-numeric:tabular-nums}
.hidden-file{display:none}
.hits-ops{display:flex;gap:8px;align-items:center}
@media (max-width: 640px){.form-grid{grid-template-columns:1fr}.f-row.span2{grid-column:auto}}
`;
  document.head.appendChild(styleEl);
}

/** 台账删除组合式：覆盖层删除 + 留痕 + 刷新，统一演示态反馈 */
export function useC08Delete(
  store: string,
  reload: () => Promise<void> | void,
  options?: { closeDetail?: () => void; entityLabel?: string }
) {
  const removingId = ref('');
  async function removeOne(id: string, name?: string): Promise<void> {
    removingId.value = id;
    try {
      c08MarkDeleted(store, id);
      c08AppendTrace(store, id, { action: `删除${options?.entityLabel || '记录'}`, note: name });
      options?.closeDetail?.();
      await reload();
    } finally {
      removingId.value = '';
    }
  }
  return { removingId, removeOne };
}

/** 详情抽屉留痕组合式：打开详情 / 写操作后调用 refresh(id) */
export function useC08Traces(store: string) {
  const traces = ref<C08Trace[]>([]);
  function refresh(id?: string | null): void {
    traces.value = id ? c08Traces(store, id) : [];
  }
  return { traces, refresh };
}

/** 台账表格多选状态（配合 NDataTable 的 checked-row-keys / update:checked-row-keys） */
export function useC08Selection<T extends { id: string }>() {
  const checkedKeys = ref<string[]>([]);
  const checkedRows = ref<T[]>([]);
  // naive-ui 的 OnUpdateCheckedRowKeys 第二参为 RowData[]，此处以 unknown[] 接收后在边界收窄为 T[]
  function onChecked(keys: Array<string | number>, rows: unknown[]): void {
    checkedKeys.value = keys.map(String);
    checkedRows.value = rows as T[];
  }
  function clear(): void {
    checkedKeys.value = [];
    checkedRows.value = [];
  }
  return { checkedKeys, checkedRows, onChecked, clear };
}

/** 真实当前时间 yyyy-MM-dd HH:mm（禁止写死日期） */
export function c08Now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

// ---------------- 真实文件下载 ----------------

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出 CSV（带 UTF-8 BOM，Excel 打开中文不乱码；按当前筛选全量数据传入，而非当前页） */
export function c08DownloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

/** 下载纯文本 / Markdown 文件 */
export function c08DownloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  triggerDownload(blob, filename);
}

/** 导出 Word 可直接打开的 .doc（HTML 内核，含基础排版与转义） */
export function c08DownloadWord(filename: string, title: string, bodyHtml: string): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title><style>body{font-family:'宋体',SimSun,serif;font-size:12pt;line-height:1.7;color:#1f2329}h1{font-size:18pt;text-align:center}h2{font-size:14pt;margin-top:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px 8px;font-size:10.5pt}th{background:#f2f5ff}.meta{color:#666;font-size:10pt;text-align:right}</style></head><body><h1>${escapeHtml(
    title
  )}</h1><p class="meta">导出时间：${c08Now()}&nbsp;&nbsp;数据口径：前端演示内存数据，刷新复位</p>${bodyHtml}</body></html>`;
  const blob = new Blob([String.fromCharCode(0xfeff), html], { type: 'application/msword;charset=utf-8' });
  triggerDownload(blob, filename.endsWith('.doc') ? filename : `${filename}.doc`);
}

export function escapeHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ---------------- 会话内删除覆盖层 ----------------

const deletedMap = new Map<string, Set<string>>();

function deletedSet(store: string): Set<string> {
  let s = deletedMap.get(store);
  if (!s) {
    s = new Set<string>();
    deletedMap.set(store, s);
  }
  return s;
}

/** 标记某台账实体已删除（会话内生效；刷新后随内存态复位） */
export function c08MarkDeleted(store: string, id: string): void {
  deletedSet(store).add(id);
}

export function c08IsDeleted(store: string, id: string): boolean {
  return deletedMap.get(store)?.has(id) ?? false;
}

/** 从接口返回列表中过滤掉本会话已删除的记录 */
export function c08FilterDeleted<T extends { id: string }>(store: string, rows: T[]): T[] {
  const s = deletedMap.get(store);
  if (!s || !s.size) return rows;
  return rows.filter(r => !s.has(r.id));
}

// ---------------- 操作留痕覆盖层（详情时间线） ----------------

export interface C08Trace {
  at: string;
  operator: string;
  action: string;
  note?: string;
}

const traceMap = new Map<string, C08Trace[]>();

export function c08TraceKey(store: string, id: string): string {
  return `${store}::${id}`;
}

/** 追加一条写操作留痕（真实当前时间 + 操作人 + 动作 + 说明） */
export function c08AppendTrace(store: string, id: string, entry: { action: string; note?: string }): C08Trace {
  const key = c08TraceKey(store, id);
  const list = traceMap.get(key) || [];
  const trace: C08Trace = {
    at: c08Now(),
    operator: C08_OPERATOR,
    action: entry.action,
    note: entry.note || undefined
  };
  list.unshift(trace);
  traceMap.set(key, list);
  return trace;
}

export function c08Traces(store: string, id: string): C08Trace[] {
  return traceMap.get(c08TraceKey(store, id)) || [];
}

// ---------------- 抽屉子表内存维护（新增/编辑/删除，会话内保留） ----------------

export type C08SubRecord = Record<string, unknown> & { id: string };

interface SubStore {
  items: C08SubRecord[];
  seq: number;
}

const subMap = new Map<string, SubStore>();

function subStore(key: string): SubStore {
  let s = subMap.get(key);
  if (!s) {
    s = { items: [], seq: 0 };
    subMap.set(key, s);
  }
  return s;
}

/** 首次打开子表时以种子数据初始化（缺 id 的种子行补稳定 id），之后返回会话内可维护副本 */
export function c08SubRecords(key: string, seed: Array<Record<string, unknown>> = []): C08SubRecord[] {
  let s = subMap.get(key);
  if (!s) {
    s = {
      items: seed.map((r, i) => ({ id: `seed-${i + 1}`, ...r })) as C08SubRecord[],
      seq: seed.length
    };
    subMap.set(key, s);
  }
  return s.items;
}

export function c08SubCreate(key: string, data: Record<string, unknown>): C08SubRecord {
  const s = subStore(key);
  s.seq += 1;
  const rec: C08SubRecord = { id: `c08-sub-${Date.now().toString(36)}-${s.seq}`, ...data };
  s.items.unshift(rec);
  return rec;
}

export function c08SubUpdate(key: string, id: string, patch: Record<string, unknown>): void {
  const s = subStore(key);
  const idx = s.items.findIndex(r => r.id === id);
  if (idx >= 0) s.items[idx] = { ...s.items[idx], ...patch, id };
}

export function c08SubRemove(key: string, id: string): void {
  const s = subStore(key);
  s.items = s.items.filter(r => r.id !== id);
}
