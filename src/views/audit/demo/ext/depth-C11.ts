/**
 * 20261227-chenweihua：AUDIT-DEPTH C11（数据治理与新兴风险 / 质量管理 / ICS / 规则手册）
 * 前端深度补齐共享工具，仅 C11 分区页面引用，不被其它分区使用。
 *
 * 边界：
 * - 演示态写操作保存在模块内存覆盖层（overlay），刷新页面后还原为各 ext 种子数据，
 *   不修改既有演示 ID 与跨模块引用；正式环境由各 *-ext-api 后端接口承载。
 * - 导出全部为浏览器真实 Blob 下载（CSV 带 BOM / Word .doc HTML / Markdown），
 *   不做只弹 toast 的假导出。
 */
import { type PropType, type Ref, defineComponent, h, ref } from 'vue';
import { NButton, NDatePicker, NInput, NInputNumber, NModal, NSelect } from 'naive-ui';
import dayjs from 'dayjs';
import { toastError, toastOk } from '../../feedback';

export const C11_DEFAULT_OPERATOR = '演示审计员';

const BOM = '\uFEFF';

// ---------------- 时间与 ID ----------------

export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function nowFullText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

export function todayText(): string {
  return dayjs().format('YYYY-MM-DD');
}

export function nextId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
}

// ---------------- 文件下载 ----------------

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 释放对象 URL，避免长时间停留页面造成内存泄漏
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export interface C11ExportColumn<T> {
  title: string;
  key?: keyof T & string;
  format?: (row: T) => string | number | null | undefined;
}

export interface C11ExportOptions<T> {
  fileBase: string;
  title?: string;
  columns: C11ExportColumn<T>[];
  rows: T[];
}

function cellValue<T>(col: C11ExportColumn<T>, row: T): string | number {
  if (col.format) {
    const v = col.format(row);
    return v === null || v === undefined ? '' : v;
  }
  if (col.key) {
    const v = row[col.key];
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return v as string | number;
  }
  return '';
}

function fileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

/** 导出带 UTF-8 BOM 的 CSV（Excel 直接打开不乱码），基于当前筛选后的全量数据而非当前页 */
export function exportRowsCsv<T>(opts: C11ExportOptions<T>): void {
  const { fileBase, columns, rows } = opts;
  const header = columns.map(c => escapeCsvCell(c.title)).join(',');
  const body = rows.map(r => columns.map(c => escapeCsvCell(cellValue(c, r))).join(','));
  const csv = `${BOM}${[header, ...body].join('\r\n')}`;
  downloadBlob(`${fileBase}-${fileStamp()}.csv`, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
}

/** 导出 Word 可直接打开的 .doc（HTML 表格，含标题与导出时间） */
export function exportRowsWord<T>(opts: C11ExportOptions<T>): void {
  const { fileBase, title, columns, rows } = opts;
  const docTitle = title || fileBase;
  const head = columns.map(c => `<th>${escapeHtml(c.title)}</th>`).join('');
  const body = rows
    .map(r => `<tr>${columns.map(c => `<td>${escapeHtml(cellValue(c, r))}</td>`).join('')}</tr>`)
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(docTitle)}</title>
<style>body{font-family:'Microsoft YaHei',SimSun,sans-serif;font-size:11pt}h2{font-size:15pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #888;padding:4px 8px;font-size:9pt;text-align:left;vertical-align:top}th{background:#f0f2f5}</style></head>
<body><h2>${escapeHtml(docTitle)}</h2>
<p>导出时间：${nowFullText()} 记录数：${rows.length}（演示数据，刷新后还原）</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  downloadBlob(
    `${fileBase}-${fileStamp()}.doc`,
    new Blob([`${BOM}${html}`], { type: 'application/msword;charset=utf-8' })
  );
}

/** 导出 Markdown 表格 */
export function exportRowsMarkdown<T>(opts: C11ExportOptions<T>): void {
  const { fileBase, title, columns, rows } = opts;
  const docTitle = title || fileBase;
  const head = `| ${columns.map(c => c.title).join(' | ')} |`;
  const sep = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map(
    r =>
      `| ${columns
        .map(c =>
          String(cellValue(c, r) ?? '')
            .replace(/\|/g, '\\|')
            .replace(/\n/g, ' ')
        )
        .join(' | ')} |`
  );
  const md = `# ${docTitle}\n\n> 导出时间：${nowFullText()} 记录数：${rows.length}（演示数据，刷新后还原）\n\n${head}\n${sep}\n${body.join('\n')}\n`;
  downloadBlob(`${fileBase}-${fileStamp()}.md`, new Blob([`${BOM}${md}`], { type: 'text/markdown;charset=utf-8' }));
}

/**
 * 快速导出：按行对象键自动生成列（数组以 → 连接、对象 JSON 化），
 * titleMap 可将英文键覆盖为中文表头；用于字段较多的既有台账页补真实导出。
 */
export function exportRowsAuto<T extends Record<string, unknown>>(opts: {
  fileBase: string;
  title: string;
  rows: T[];
  titleMap?: Record<string, string>;
}): void {
  const { fileBase, title, rows, titleMap = {} } = opts;
  if (!rows.length) {
    toastError('当前筛选条件下无数据可导出');
    return;
  }
  const keys = Array.from(new Set(rows.flatMap(r => Object.keys(r)))).filter(k => k !== 'traces' && !k.startsWith('_'));
  const columns: C11ExportColumn<T>[] = keys.map(k => ({
    title: titleMap[k] || k,
    key: k as keyof T & string,
    format: (r: T) => {
      const v = r[k];
      if (Array.isArray(v)) return v.map(x => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' → ');
      if (v !== null && typeof v === 'object') return JSON.stringify(v);
      return v as string | number | null | undefined;
    }
  }));
  exportRowsCsv({ fileBase, title, columns, rows });
}

// ---------------- 演示内存覆盖层（CRUD + 留痕） ----------------

export interface C11Trace {
  id: string;
  at: string;
  operator: string;
  action: string;
  detail: string;
}

interface OverlayState {
  created: Record<string, unknown>[];
  patched: Record<string, Record<string, unknown>>;
  deleted: Set<string>;
  traces: Record<string, C11Trace[]>;
}

const registry = new Map<string, OverlayState>();

function overlayState(key: string): OverlayState {
  let s = registry.get(key);
  if (!s) {
    s = { created: [], patched: {}, deleted: new Set<string>(), traces: {} };
    registry.set(key, s);
  }
  return s;
}

function genTraceId(): string {
  return `tr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 把覆盖层（新增/修改/删除）合并到接口返回的列表上；页面 load 后统一调用 */
export function applyOverlay<T extends { id: string }>(key: string, rows: T[]): T[] {
  const s = overlayState(key);
  const merged = rows
    .filter(r => !s.deleted.has(r.id))
    .map(r => {
      const patch = s.patched[r.id];
      return patch ? ({ ...r, ...patch } as T) : r;
    });
  const existing = new Set(rows.map(r => r.id));
  for (const created of s.created) {
    const id = String(created.id);
    if (!existing.has(id) && !s.deleted.has(id)) merged.push(created as T);
  }
  return merged;
}

export interface C11WriteOptions {
  action?: string;
  detail?: string;
  operator?: string;
}

/** 新增一条演示记录（调用方负责生成 id 与必填字段），并追加创建留痕 */
export function overlayCreate<T extends { id: string }>(key: string, row: T, opts: C11WriteOptions = {}): T {
  const s = overlayState(key);
  s.created.push(row as unknown as Record<string, unknown>);
  overlayAddTrace(key, row.id, {
    action: opts.action || '新增',
    detail: opts.detail || `创建记录 ${row.id}`,
    operator: opts.operator
  });
  return row;
}

export interface C11UpdateInput extends C11WriteOptions {
  patch: Record<string, unknown>;
}

/** 修改记录（合并补丁），并追加变更留痕 */
export function overlayUpdate(key: string, id: string, input: C11UpdateInput): void {
  const s = overlayState(key);
  s.patched[id] = { ...(s.patched[id] || {}), ...input.patch };
  overlayAddTrace(key, id, {
    action: input.action || '编辑',
    detail: input.detail || '保存修改',
    operator: input.operator
  });
}

/** 删除/作废记录：标记删除，列表合并时移除；若为本次会话新增则直接从 created 移除 */
export function overlayRemove(key: string, id: string, opts: C11WriteOptions = {}): void {
  const s = overlayState(key);
  const idx = s.created.findIndex(c => String(c.id) === id);
  if (idx >= 0) s.created.splice(idx, 1);
  s.deleted.add(id);
  overlayAddTrace(key, id, {
    action: opts.action || '删除',
    detail: opts.detail || '记录已删除（演示态，刷新后还原）',
    operator: opts.operator
  });
}

/**
 * 台账批量删除：NDataTable 勾选键状态 + 只删选中 + 删后清勾 + 重载。
 * 行级删除仍走 overlayRemove，批量操作逐条留痕；reload 由页面提供以刷新合并结果。
 */
export function useC11BatchDelete(opts: {
  ovKey: string;
  action: string;
  label: string;
  rows: () => Array<{ id: string; name?: string; code?: string }>;
  reload: () => void | Promise<void>;
}): {
  checkedKeys: Ref<string[]>;
  onCheckedRowKeys: (keys: Array<string | number>) => void;
  removeChecked: () => Promise<void>;
} {
  const checkedKeys = ref<string[]>([]);

  function onCheckedRowKeys(keys: Array<string | number>): void {
    checkedKeys.value = keys.map(k => String(k));
  }

  async function removeChecked(): Promise<void> {
    const ids = [...checkedKeys.value];
    if (!ids.length) return;
    const picked = opts.rows().filter(r => ids.includes(r.id));
    picked.forEach(r => {
      overlayRemove(opts.ovKey, r.id, {
        action: opts.action,
        detail: r.name || r.code || r.id
      });
    });
    checkedKeys.value = [];
    toastOk(`已批量删除 ${ids.length} 条${opts.label}（演示内存态，刷新还原）`);
    await opts.reload();
  }

  return { checkedKeys, onCheckedRowKeys, removeChecked };
}

export function overlayAddTrace(key: string, id: string, entry: C11WriteOptions & { action: string }): C11Trace {
  const s = overlayState(key);
  if (!s.traces[id]) s.traces[id] = [];
  const list = s.traces[id];
  const trace: C11Trace = {
    id: genTraceId(),
    at: nowText(),
    operator: entry.operator || C11_DEFAULT_OPERATOR,
    action: entry.action,
    detail: entry.detail || ''
  };
  list.unshift(trace);
  return trace;
}

export function overlayTraces(key: string, id: string): C11Trace[] {
  return overlayState(key).traces[id] || [];
}

/** 详情抽屉数据合并：应用补丁并挂载 traces（接口 detail 不含覆盖层时使用） */
export function overlayMergeDetail<T extends { id: string }>(key: string, item: T): T & { traces: C11Trace[] } {
  const s = overlayState(key);
  const patch = s.patched[item.id];
  const merged = patch ? ({ ...item, ...patch } as T) : item;
  return { ...merged, traces: overlayTraces(key, item.id) };
}

/** 状态机前置校验：当前状态不在允许集合内时返回错误文案，允许则返回空串 */
export function transitionGuard(current: string, allowedFrom: string[] | undefined, targetLabel: string): string {
  if (allowedFrom && !allowedFrom.includes(current)) {
    return `当前状态不允许执行「${targetLabel}」，请先完成前置流转`;
  }
  return '';
}

/** 数字输入解析：空值回退默认，非法值返回 null 由调用方报错 */
export function parseNumberInput(v: number | null | undefined): number | null {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  return v;
}

// ---------------- 配置驱动表单弹窗（C11 各页共用，h 渲染） ----------------

export interface C11Field {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date';
  options?: { label: string; value: string | number }[];
  required?: boolean;
  min?: number;
  max?: number;
  span?: boolean;
  placeholder?: string;
  maxlength?: number;
}

function dateToTs(v: unknown): number | null {
  return typeof v === 'string' && v ? dayjs(v).valueOf() : null;
}

function tsToDate(v: number | null): string {
  return v ? dayjs(v).format('YYYY-MM-DD') : '';
}

const formGridStyle = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px;';
const rowStyle = 'display:grid;grid-template-columns:96px minmax(0,1fr);align-items:center;gap:10px;font-size:12px;';

export const C11FormModal = defineComponent({
  name: 'C11FormModal',
  props: {
    show: { type: Boolean, required: true },
    title: { type: String, required: true },
    fields: { type: Array as PropType<C11Field[]>, required: true },
    model: { type: Object as PropType<Record<string, unknown>>, required: true },
    saving: { type: Boolean, default: false },
    note: { type: String, default: '' },
    width: { type: String, default: '600px' }
  },
  emits: ['update:show', 'save'],
  setup(props, { emit }) {
    function renderControl(f: C11Field) {
      const value = props.model[f.key];
      const set = (v: unknown) => {
        props.model[f.key] = v;
      };
      if (f.type === 'textarea') {
        return h(NInput, {
          size: 'small',
          type: 'textarea',
          rows: 3,
          maxlength: f.maxlength || 300,
          value: value as string,
          'onUpdate:value': set,
          placeholder: f.placeholder
        });
      }
      if (f.type === 'number') {
        return h(NInputNumber, {
          size: 'small',
          min: f.min,
          max: f.max,
          value: value as number | null,
          'onUpdate:value': set,
          style: 'width:100%'
        });
      }
      if (f.type === 'select') {
        return h(NSelect, {
          size: 'small',
          options: f.options || [],
          value: value as string | number | null,
          'onUpdate:value': set
        });
      }
      if (f.type === 'date') {
        return h(NDatePicker, {
          size: 'small',
          type: 'date',
          value: dateToTs(value),
          'onUpdate:value': (ts: number | null) => set(tsToDate(ts)),
          style: 'width:100%'
        });
      }
      return h(NInput, {
        size: 'small',
        maxlength: f.maxlength || 80,
        value: value as string,
        'onUpdate:value': set,
        placeholder: f.placeholder
      });
    }
    function onSave() {
      for (const f of props.fields) {
        const v = props.model[f.key];
        if (f.required && (v === null || v === undefined || v === '')) {
          toastError(`请填写${f.label}`);
          return;
        }
      }
      emit('save');
    }
    return () =>
      h(
        NModal,
        {
          show: props.show,
          'onUpdate:show': (v: boolean) => emit('update:show', v),
          preset: 'card',
          style: { width: props.width },
          title: props.title
        },
        {
          default: () =>
            h('div', null, [
              h(
                'div',
                { style: formGridStyle },
                props.fields.map(f =>
                  h('div', { style: f.span ? `${rowStyle}grid-column:1/-1;` : rowStyle }, [
                    h('label', { style: 'color:var(--pv-text-2)' }, [
                      f.label,
                      f.required ? h('i', { style: 'color:var(--pv-error);font-style:normal' }, '*') : null
                    ]),
                    renderControl(f)
                  ])
                )
              ),
              props.note
                ? h('div', { style: 'margin-top:12px;font-size:11px;color:var(--pv-muted)' }, props.note)
                : null
            ]),
          footer: () =>
            h('div', { style: 'display:flex;justify-content:flex-end;gap:12px' }, [
              h(NButton, { size: 'small', onClick: () => emit('update:show', false) }, () => '取消'),
              h(NButton, { size: 'small', type: 'primary', loading: props.saving, onClick: onSave }, () => '保存')
            ])
        }
      );
  }
});

/** 详情抽屉操作轨迹时间线（只读，数据来自 overlay 留痕） */
export const C11TraceList = defineComponent({
  name: 'C11TraceList',
  props: { traces: { type: Array as PropType<C11Trace[]>, default: () => [] } },
  setup(props) {
    return () =>
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto' },
        props.traces.length
          ? props.traces.map(t =>
              h(
                'div',
                {
                  style:
                    'display:grid;grid-template-columns:128px 84px 1fr auto;gap:8px;align-items:baseline;padding:6px 8px;border:1px solid var(--pv-border-soft);border-radius:var(--pv-radius-sm);font-size:11px'
                },
                [
                  h(
                    'span',
                    { style: 'color:var(--pv-muted);font-variant-numeric:tabular-nums;white-space:nowrap' },
                    t.at
                  ),
                  h('span', { style: 'color:var(--pv-primary);font-weight:600;white-space:nowrap' }, t.action),
                  h('span', { style: 'color:var(--pv-text-2);min-width:0' }, t.detail),
                  h('span', { style: 'color:var(--pv-faint);white-space:nowrap' }, t.operator)
                ]
              )
            )
          : h(
              'div',
              { style: 'padding:12px;text-align:center;font-size:12px;color:var(--pv-muted)' },
              '暂无本地维护轨迹'
            )
      );
  }
});
