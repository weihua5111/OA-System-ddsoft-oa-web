/**
 * 20261227-C02：合规管理 / 监管科技 / 合规体系2.0 分区「深度与可维护性」补齐共享工具（仅 C02 各页面使用）。
 *
 * 设计边界：
 * 1. 演示态（audit-demo-mode 默认开启）写操作直接维护四个既有 reactive 内存库，刷新页面后随种子复位；
 *    后台态的新增/编辑/删除仍需 /audit/v1 配套接口，本分区按任务约束不改后端。
 * 2. 导出全部为浏览器真实 Blob 下载：CSV 带 UTF-8 BOM（Excel 中文不乱码）、Word 为 .doc HTML、Markdown 为 .md。
 * 3. 操作轨迹保存在模块级 reactive 内存表，详情抽屉时间线可见，刷新复位；不修改既有实体字段与跨模块 ID。
 */
import { type PropType, defineComponent, h, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem
} from 'naive-ui';
import dayjs from 'dayjs';
import { toastError, toastOk } from '../../feedback';
import { complianceState } from './compliance-core';
import { complianceOpsState } from './compliance-ops';
import { state as regState } from './reg-core';
import { cm2State } from './cm2-core';

export { complianceState, complianceOpsState, regState, cm2State };

export const DEPTH_ACTOR = '合规操作员（演示）';

export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function nowFullText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let idSeq = 0;
/** 生成不与既有种子 ID 冲突的新主键（前缀按实体区分，如 OBL / CHK / REG-RPT） */
export function genId(prefix: string): string {
  idSeq += 1;
  return `${prefix}-NEW-${dayjs().format('YYMMDD')}-${String(idSeq).padStart(3, '0')}`;
}

// ---------------- 内存数组通用维护 ----------------

interface IdRow {
  id: string;
}

export function upsertRow<T extends IdRow>(list: T[], row: T): void {
  const idx = list.findIndex(x => x.id === row.id);
  if (idx >= 0) list[idx] = row;
  else list.unshift(row);
}

export function removeRow<T extends IdRow>(list: T[], id: string): boolean {
  const idx = list.findIndex(x => x.id === id);
  if (idx < 0) return false;
  list.splice(idx, 1);
  return true;
}

export function findRow<T extends IdRow>(list: T[], id: string): T | undefined {
  return list.find(x => x.id === id);
}

/** 批量删除：逐条 splice + 留痕，返回实际删除条数；调用方负责清空勾选与刷新。 */
export function batchRemoveRows<T extends IdRow>(opts: {
  list: T[];
  keys: string[];
  entity: string;
  label: string;
  reload?: () => void;
}): number {
  const { list, keys, entity, label, reload } = opts;
  let removed = 0;
  for (const id of keys) {
    if (removeRow(list, id)) {
      removed += 1;
      addTrace(traceKey(entity, id), `批量删除${label}`, `${id} 已随批量操作删除（演示内存态，刷新恢复种子）`);
    }
  }
  if (removed > 0) {
    toastOk(`已批量删除 ${removed} 条${label}（演示内存态）`);
    reload?.();
  } else {
    toastError('未选中可删除的记录');
  }
  return removed;
}

// ---------------- 操作轨迹（内存时间线） ----------------

export interface DepthTrace {
  id: string;
  time: string;
  actor: string;
  action: string;
  detail: string;
}

const traceMap = reactive<Record<string, DepthTrace[]>>({});
let traceSeq = 0;

export function traceKey(entity: string, id: string): string {
  return `c02:${entity}:${id}`;
}

export function tracesOf(key: string): DepthTrace[] {
  if (!traceMap[key]) traceMap[key] = [];
  return traceMap[key];
}

export function addTrace(key: string, action: string, detail = ''): DepthTrace {
  traceSeq += 1;
  const trace: DepthTrace = {
    id: `tr-${Date.now()}-${traceSeq}`,
    time: nowText(),
    actor: DEPTH_ACTOR,
    action,
    detail
  };
  tracesOf(key).unshift(trace);
  return trace;
}

// ---------------- 真实文件导出 ----------------

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function fileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export interface ExportColumn<T> {
  title: string;
  key?: string;
  format?: (row: T) => string | number | null | undefined;
}

function cellText<T>(row: T, col: ExportColumn<T>): string | number {
  if (col.format) return col.format(row) ?? '';
  if (!col.key) return '';
  const v = (row as Record<string, unknown>)[col.key];
  return v === null || v === undefined ? '' : (v as string | number);
}

/** 导出 CSV（UTF-8 BOM，Excel 直接打开不乱码），columns 决定表头与取值，rows 为当前筛选全量 */
export function exportCsv<T>(baseName: string, columns: Array<ExportColumn<T>>, rows: T[]): void {
  const header = columns.map(c => csvEscape(c.title)).join(',');
  const body = rows.map(r => columns.map(c => csvEscape(cellText(r, c))).join(',')).join('\r\n');
  // 字符串首字符为 U+FEFF BOM，保证 Excel 以 UTF-8 打开中文不乱码。
  downloadText(`${baseName}-${fileStamp()}.csv`, `\uFEFF${header}\r\n${body}`, 'text/csv;charset=utf-8');
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface DocExportOptions<T> {
  baseName: string;
  title: string;
  columns: Array<ExportColumn<T>>;
  rows: T[];
}

/** 导出 Word 可打开的 .doc（HTML 内核，含标题、导出时间、条数与表格） */
export function exportWord<T>(opts: DocExportOptions<T>): void {
  const { baseName, title, columns, rows } = opts;
  const head = columns.map(c => `<th>${escapeHtml(c.title)}</th>`).join('');
  const body = rows
    .map(r => `<tr>${columns.map(c => `<td>${escapeHtml(cellText(r, c))}</td>`).join('')}</tr>`)
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title><style>body{font-family:'SimSun','宋体',serif;font-size:11pt}h2{font-size:16pt;text-align:center}p.meta{color:#666;font-size:9pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #888;padding:4px 8px;font-size:9pt;vertical-align:top}th{background:#f2f2f2}</style></head><body><h2>${escapeHtml(
    title
  )}</h2><p class="meta">导出时间：${nowFullText()} 记录数：${rows.length} 条 数据来源：DDSOFT-OA 审计内控演示数据（前端内存态）</p><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  // 字符串首字符为 U+FEFF BOM。
  downloadText(`${baseName}-${fileStamp()}.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
}

/** 导出 Markdown 表格（.md，可直接粘贴到报告/知识库） */
export function exportMarkdown<T>(opts: DocExportOptions<T>): void {
  const { baseName, title, columns, rows } = opts;
  const escMd = (v: unknown): string =>
    String(v ?? '')
      .replace(/\|/g, '\\|')
      .replace(/\r?\n/g, ' ');
  const head = `| ${columns.map(c => escMd(c.title)).join(' | ')} |`;
  const sep = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map(r => `| ${columns.map(c => escMd(cellText(r, c))).join(' | ')} |`).join('\n');
  const md = `# ${title}\n\n> 导出时间：${nowFullText()} 记录数：${rows.length} 条（前端演示内存态，刷新复位）\n\n${head}\n${sep}\n${body}\n`;
  downloadText(`${baseName}-${fileStamp()}.md`, md, 'text/markdown;charset=utf-8');
}

/** 空态统一新增入口文案（配合 NEmpty 使用） */
export const EMPTY_HINT = '当前暂无数据，可点击下方按钮新增演示记录；演示数据仅保存在浏览器内存，刷新后复位。';

// ---------------- 列表页统一深度能力（删除 / 轨迹 / 全量导出） ----------------

/** 全量导出数据源：既支持直接数组，也兼容各 ext-api 分页返回 { rows/list/records, total } */
export type DepthFetchResult<T> = T[] | { rows?: T[]; list?: T[]; records?: T[]; total?: number };

export interface DepthListOptions<T extends IdRow> {
  /** 轨迹与删除留痕使用的实体前缀，如 obligation / reg-news */
  entity: string;
  /** 实体中文名，用于提示与轨迹 */
  label: string;
  /** 对应 demo reactive state 数组（删除直接作用于内存库） */
  stateList: T[];
  /** 导出文件名前缀 */
  baseName: string;
  /** 导出列（同时用于 CSV / Word） */
  columns: Array<ExportColumn<T>>;
  /** 基于当前筛选拉取全量；不传则导出 stateList */
  fetchAll?: () => Promise<DepthFetchResult<T>> | DepthFetchResult<T>;
  /** 删除后刷新页面列表 */
  reload?: () => Promise<void> | void;
  /** Word 文档标题，缺省用 baseName */
  wordTitle?: string;
}

export function useC02Depth<T extends IdRow>(opts: DepthListOptions<T>) {
  const traceShow = ref(false);
  const traceRows = ref<DepthTrace[]>([]);

  function openTraces(id: string): void {
    traceRows.value = tracesOf(traceKey(opts.entity, id));
    traceShow.value = true;
  }

  function remove(id: string, code?: string): void {
    removeRow(opts.stateList, id);
    addTrace(traceKey(opts.entity, id), `删除${opts.label}`, `${code || id} 已删除（演示内存态，刷新恢复种子）`);
    toastOk(`${opts.label}已删除（演示内存态）`);
    opts.reload?.();
  }

  async function loadAll(): Promise<T[]> {
    if (!opts.fetchAll) return opts.stateList;
    const result = await opts.fetchAll();
    if (Array.isArray(result)) return result;
    return result.rows ?? result.list ?? result.records ?? [];
  }

  async function exportCsvAll(): Promise<void> {
    let list: T[];
    try {
      list = await loadAll();
    } catch (e) {
      toastError(e, '导出失败');
      return;
    }
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的数据');
      return;
    }
    exportCsv(opts.baseName, opts.columns, list);
    toastOk(`已导出 ${list.length} 条${opts.label}（CSV，含 BOM）`);
  }

  async function exportWordAll(): Promise<void> {
    let list: T[];
    try {
      list = await loadAll();
    } catch (e) {
      toastError(e, '导出失败');
      return;
    }
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的数据');
      return;
    }
    exportWord({
      baseName: opts.baseName,
      title: opts.wordTitle || opts.baseName,
      columns: opts.columns,
      rows: list
    });
    toastOk(`已导出 ${list.length} 条${opts.label}（Word）`);
  }

  // ---------------- 通用新增 / 编辑弹窗状态 ----------------

  const modalShow = ref(false);
  const editing = ref<T | null>(null);

  function openCreate(): void {
    editing.value = null;
    modalShow.value = true;
  }

  function openEdit(row: T): void {
    editing.value = row;
    modalShow.value = true;
  }

  /** schema 表单提交：与既有行合并后 upsert 到内存 state，追加轨迹并刷新列表 */
  function saveForm(form: Record<string, unknown>, idPrefix: string): T {
    const isEdit = Boolean(editing.value);
    const row = {
      ...(editing.value || {}),
      ...form,
      id: editing.value?.id || genId(idPrefix)
    } as T;
    upsertRow(opts.stateList, row);
    const code = (row as { code?: string }).code || row.id;
    addTrace(
      traceKey(opts.entity, row.id),
      isEdit ? `编辑${opts.label}` : `新增${opts.label}`,
      `${code} 已${isEdit ? '更新' : '新增'}（演示内存态，刷新复位）`
    );
    toastOk(`${opts.label}已${isEdit ? '更新' : '新增'}（演示内存态）`);
    modalShow.value = false;
    opts.reload?.();
    return row;
  }

  return {
    traceShow,
    traceRows,
    openTraces,
    remove,
    exportCsvAll,
    exportWordAll,
    modalShow,
    editing,
    openCreate,
    openEdit,
    saveForm
  };
}

// ---------------- schema 驱动通用编辑弹窗 ----------------

export interface DepthField {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date' | 'switch';
  options?: Array<{ label: string; value: string | number }>;
  required?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
  /** 整行展示（textarea 默认整行） */
  full?: boolean;
}

/**
 * 通用新增/编辑弹窗：页面只声明 fields schema 与 @save 回调，
 * 控件类型正确（NDatePicker/NInputNumber/NSelect/NSwitch），带必填与数值范围校验。
 */
export const DepthEditModal = defineComponent({
  name: 'C02DepthEditModal',
  props: {
    show: { type: Boolean, default: false },
    title: { type: String, default: '编辑' },
    fields: { type: Array as PropType<DepthField[]>, default: () => [] },
    row: { type: Object as PropType<Record<string, unknown> | null>, default: null },
    width: { type: Number, default: 720 }
  },
  emits: ['update:show', 'save'],
  setup(props, { emit }) {
    const form = reactive<Record<string, unknown>>({});

    watch(
      () => props.show,
      visible => {
        if (!visible) return;
        for (const f of props.fields) {
          const v = props.row?.[f.key];
          if (f.type === 'switch') {
            form[f.key] = typeof v === 'boolean' ? v : false;
          } else if (f.type === 'number') {
            if (typeof v === 'number') form[f.key] = v;
            else if (v === undefined || v === null || v === '') form[f.key] = null;
            else form[f.key] = Number(v);
          } else if (f.type === 'date') {
            form[f.key] = v ? String(v) : null;
          } else {
            form[f.key] = v === undefined || v === null ? '' : String(v);
          }
        }
      }
    );

    function close(): void {
      emit('update:show', false);
    }

    function submit(): void {
      for (const f of props.fields) {
        const v = form[f.key];
        if (f.required && (v === '' || v === null || v === undefined)) {
          toastError(`请填写「${f.label}」`);
          return;
        }
        if (f.type === 'number' && v !== null && v !== '' && v !== undefined) {
          const n = Number(v);
          if (Number.isNaN(n)) {
            toastError(`「${f.label}」须为数字`);
            return;
          }
          if (f.min !== undefined && n < f.min) {
            toastError(`「${f.label}」不能小于 ${f.min}`);
            return;
          }
          if (f.max !== undefined && n > f.max) {
            toastError(`「${f.label}」不能大于 ${f.max}`);
            return;
          }
        }
      }
      emit('save', { ...form });
    }

    function renderControl(f: DepthField) {
      const value = form[f.key];
      if (f.type === 'textarea') {
        return h(NInput, {
          value: value as string,
          'onUpdate:value': (v: string) => {
            form[f.key] = v;
          },
          type: 'textarea',
          rows: 2,
          placeholder: f.placeholder || `请输入${f.label}`
        });
      }
      if (f.type === 'number') {
        return h(NInputNumber, {
          value: value as number | null,
          'onUpdate:value': (v: number | null) => {
            form[f.key] = v;
          },
          min: f.min,
          max: f.max,
          placeholder: f.placeholder || `请输入${f.label}`,
          style: 'width:100%'
        });
      }
      if (f.type === 'select') {
        return h(NSelect, {
          value: value as string | number | null,
          'onUpdate:value': (v: string | number) => {
            form[f.key] = v;
          },
          options: f.options || [],
          placeholder: f.placeholder || `请选择${f.label}`
        });
      }
      if (f.type === 'date') {
        return h(NDatePicker, {
          formattedValue: value as string | null,
          'onUpdate:formattedValue': (v: unknown) => {
            form[f.key] = v === null || v === undefined ? null : String(v);
          },
          type: 'date',
          valueFormat: 'yyyy-MM-dd',
          style: 'width:100%'
        });
      }
      if (f.type === 'switch') {
        return h(NSwitch, {
          value: value as boolean,
          'onUpdate:value': (v: boolean) => {
            form[f.key] = v;
          }
        });
      }
      return h(NInput, {
        value: value as string,
        'onUpdate:value': (v: string) => {
          form[f.key] = v;
        },
        placeholder: f.placeholder || `请输入${f.label}`
      });
    }

    return () =>
      h(
        NModal,
        {
          show: props.show,
          'onUpdate:show': (v: boolean) => emit('update:show', v),
          preset: 'card',
          title: props.title,
          style: `width:${props.width}px`,
          maskClosable: false
        },
        {
          default: () =>
            h(
              NForm,
              { labelPlacement: 'left', labelWidth: '118px', size: 'small' },
              {
                default: () =>
                  h(
                    'div',
                    { style: 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px' },
                    props.fields.map(f =>
                      h(
                        NFormItem,
                        {
                          label: f.label,
                          required: f.required,
                          style: f.full || f.type === 'textarea' ? 'grid-column:1 / -1' : ''
                        },
                        { default: () => renderControl(f) }
                      )
                    )
                  )
              }
            ),
          footer: () =>
            h('div', { style: 'display:flex;justify-content:flex-end;gap:8px' }, [
              h(NButton, { onClick: close }, () => '取消'),
              h(NButton, { type: 'primary', onClick: submit }, () => '保存')
            ])
        }
      );
  }
});

/**
 * 统一操作轨迹抽屉：各页面行内「轨迹」按钮打开，展示 addTrace 追加的内存时间线。
 * 纯渲染函数组件（放在 C02 共享 ts 内，避免新增 .vue 文件）。
 */
export const TraceDrawer = defineComponent({
  name: 'C02TraceDrawer',
  props: {
    show: { type: Boolean, default: false },
    title: { type: String, default: '操作轨迹' },
    traces: { type: Array as PropType<DepthTrace[]>, default: () => [] }
  },
  emits: ['update:show'],
  setup(props, { emit }) {
    return () =>
      h(
        NDrawer,
        {
          show: props.show,
          width: 440,
          placement: 'right',
          'onUpdate:show': (v: boolean) => emit('update:show', v)
        },
        {
          default: () =>
            h(
              NDrawerContent,
              { closable: true, title: props.title },
              {
                default: () =>
                  props.traces.length
                    ? h(
                        NTimeline,
                        { style: 'padding: 8px 4px' },
                        {
                          default: () =>
                            props.traces.map(t =>
                              h(
                                NTimelineItem,
                                { key: t.id, time: t.time, type: 'info' },
                                {
                                  default: () =>
                                    h('div', { style: 'display:flex;flex-direction:column;gap:4px' }, [
                                      h('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap' }, [
                                        h('strong', { style: 'font-size:13px;color:var(--pv-text)' }, t.action),
                                        h(NTag, { size: 'tiny', bordered: false, type: 'default' }, () => t.actor)
                                      ]),
                                      t.detail
                                        ? h(
                                            'div',
                                            {
                                              style:
                                                'font-size:12px;color:var(--pv-text-2);line-height:1.6;white-space:pre-wrap'
                                            },
                                            t.detail
                                          )
                                        : null
                                    ])
                                }
                              )
                            )
                        }
                      )
                    : h(NEmpty, { description: '暂无操作轨迹；新增、编辑、流转、删除后将在此留痕。', size: 'small' })
              }
            )
        }
      );
  }
});
