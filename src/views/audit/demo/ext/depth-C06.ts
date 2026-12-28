/**
 * 20261227-chenweihua：C06（董事会审计 / ERM / 根级总览驾驶舱）深度补齐共享工具。
 * 仅本分区页面使用：真实文件下载（CSV 带 BOM / Word 兼容 HTML / Markdown）、
 * HTML 转义、真实当前时间、前端演示态 ID 生成。不依赖任何后端，不修改既有种子 ID。
 * 口径：所有写操作均为前端演示内存态，刷新页面后复位（页面需如实披露）。
 */
import { type PropType, defineComponent, h, ref } from 'vue';
import { NButton, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect } from 'naive-ui';
import dayjs from 'dayjs';
import { toastError } from '../../feedback';

export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function todayText(): string {
  return dayjs().format('YYYY-MM-DD');
}

export function fileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

export function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

export function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 真实 CSV 下载：带 \uFEFF BOM 防 Excel 乱码；headers 与 rows 均为字符串/数字数组 */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const head = headers.map(csvCell).join(',');
  const body = rows.map(r => r.map(csvCell).join(',')).join('\n');
  downloadBlob(filename, `\uFEFF${head}\n${body}`, 'text/csv;charset=utf-8');
}

/** Word 兼容 HTML（.doc）下载；bodyHtml 为已拼好的表格/章节 HTML */
export function downloadWord(filename: string, title: string, bodyHtml: string): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:"SimSun","Microsoft YaHei",serif;font-size:12pt;line-height:1.6;}h1{font-size:18pt;text-align:center;}h2{font-size:14pt;}table{border-collapse:collapse;width:100%;margin:8px 0;}th,td{border:1px solid #333;padding:6px;font-size:10.5pt;vertical-align:top;}th{background:#f0f0f0;}.meta{color:#555;font-size:10.5pt;}</style></head>
<body><h1>${escapeHtml(title)}</h1>${bodyHtml}
<p class="meta" style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}（前端演示数据，刷新后复位）</p>
</body></html>`;
  downloadBlob(filename, `\uFEFF${html}`, 'application/msword;charset=utf-8');
}

/** Markdown 文件下载 */
export function downloadMarkdown(filename: string, markdown: string): void {
  downloadBlob(filename, `\uFEFF${markdown}`, 'text/markdown;charset=utf-8');
}

/** 通用内存轨迹（页面级演示留痕） */
export interface DepthTrace {
  at: string;
  operator: string;
  action: string;
  note?: string;
}

export function pushTrace(list: DepthTrace[], action: string, note?: string): void {
  list.unshift({ at: nowText(), operator: '内控管理员（演示态）', action, note });
}

export function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

// ---------------- 通用子表行编辑器（C06 各详情抽屉复用，仅演示内存态） ----------------

export interface DepthField {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date';
  options?: Array<{ label: string; value: string | number | boolean }>;
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  /** 表格列宽（px），默认自适应 */
  width?: number;
}

export interface DepthRow {
  [key: string]: unknown;
}

let styleInjected = false;
function injectEditorStyle(): void {
  if (styleInjected || typeof document === 'undefined') return;
  styleInjected = true;
  const el = document.createElement('style');
  el.setAttribute('data-c06-dve', '1');
  el.textContent = `
.c06-dve{border:1px solid var(--pv-border-soft);border-radius:var(--pv-radius-sm);padding:10px 12px;margin:8px 0;}
.c06-dve-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;}
.c06-dve-title{font-size:12px;font-weight:600;color:var(--pv-text);}
.c06-dve-table{width:100%;border-collapse:collapse;font-size:12px;}
.c06-dve-table th{background:var(--pv-fill);color:var(--pv-muted);font-weight:600;text-align:left;padding:6px 8px;white-space:nowrap;}
.c06-dve-table td{padding:6px 8px;border-top:1px solid var(--pv-border-soft);color:var(--pv-text-2);vertical-align:top;word-break:break-all;}
.c06-dve-ops{white-space:nowrap;text-align:right;}
.c06-dve-ops .n-button{margin-left:4px;}
.c06-dve-form{display:flex;flex-direction:column;gap:10px;}
.c06-dve-frow{display:flex;flex-direction:column;gap:4px;}
.c06-dve-frow label{font-size:12px;color:var(--pv-muted);}
.c06-dve-frow label i{color:rgb(var(--error-color));font-style:normal;margin-left:2px;}
.c06-dve-modal-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:14px;}
.c06-dve-empty{padding:14px 0;}`;
  document.head.appendChild(el);
}

/**
 * 详情抽屉内子表的新增 / 编辑 / 删除统一编辑器。
 * 父级通过 onSave / onRemove 持久化（store 或本地 ref），rows 刷新后组件自动重渲染。
 * primitive=true 时 rows 为字符串数组（如附件名、条件清单），仅一个文本字段。
 */
export const DepthRowsEditor = defineComponent({
  name: 'DepthRowsEditor',
  props: {
    rows: { type: Array as PropType<Array<DepthRow | string>>, required: true },
    fields: { type: Array as PropType<DepthField[]>, required: true },
    addLabel: { type: String, default: '新增' },
    emptyText: { type: String, default: '暂无记录，可点击右上角新增' },
    title: { type: String, default: '' },
    primitive: { type: Boolean, default: false },
    canAdd: { type: Boolean, default: true },
    canEdit: { type: Boolean, default: true },
    canDelete: { type: Boolean, default: true },
    saveText: { type: String, default: '保存' },
    onSave: {
      type: Function as PropType<(payload: DepthRow, index: number | null) => Promise<void> | void>,
      default: undefined
    },
    onRemove: {
      type: Function as PropType<(index: number, row: DepthRow | string) => Promise<void> | void>,
      default: undefined
    }
  },
  setup(props) {
    injectEditorStyle();
    const show = ref(false);
    const saving = ref(false);
    const editIndex = ref<number | null>(null);
    const form = ref<DepthRow>({});

    function blankForm(): DepthRow {
      if (props.primitive) return { value: '' };
      const f: DepthRow = {};
      props.fields.forEach(field => {
        if (field.type === 'number') f[field.key] = field.min ?? 0;
        else if (field.type === 'select') f[field.key] = field.options?.[0]?.value ?? null;
        else f[field.key] = '';
      });
      return f;
    }

    function openAdd(): void {
      editIndex.value = null;
      form.value = blankForm();
      show.value = true;
    }

    function openEdit(index: number): void {
      const row = props.rows[index];
      editIndex.value = index;
      form.value = props.primitive ? { value: String(row) } : { ...(row as DepthRow) };
      show.value = true;
    }

    async function submit(): Promise<void> {
      if (props.primitive) {
        if (!String(form.value.value ?? '').trim()) {
          toastError('内容不能为空');
          return;
        }
      } else {
        for (const field of props.fields) {
          const v = form.value[field.key];
          if (field.required && (v === '' || v === null || v === undefined)) {
            toastError(`请填写「${field.label}」`);
            return;
          }
          if (field.type === 'number' && v !== '' && v !== null && v !== undefined) {
            const n = Number(v);
            if (!Number.isFinite(n)) {
              toastError(`「${field.label}」必须是数字`);
              return;
            }
            if (field.min !== undefined && n < field.min) {
              toastError(`「${field.label}」不能小于 ${field.min}`);
              return;
            }
            if (field.max !== undefined && n > field.max) {
              toastError(`「${field.label}」不能大于 ${field.max}`);
              return;
            }
          }
        }
      }
      saving.value = true;
      try {
        await props.onSave?.(form.value, editIndex.value);
        show.value = false;
      } catch (e) {
        toastError(e);
      } finally {
        saving.value = false;
      }
    }

    async function remove(index: number): Promise<void> {
      try {
        await props.onRemove?.(index, props.rows[index]);
      } catch (e) {
        toastError(e);
      }
    }

    function display(row: DepthRow | string, key?: string): string {
      if (props.primitive) return String(row);
      if (!key) return '';
      const v = (row as DepthRow)[key];
      return v === null || v === undefined || v === '' ? '—' : String(v);
    }

    function renderField(field: DepthField) {
      const value = form.value[field.key];
      const common = { size: 'small' as const, style: 'width:100%' };
      if (field.type === 'textarea') {
        return h(NInput, {
          ...common,
          type: 'textarea',
          rows: 2,
          value: value as string,
          placeholder: field.placeholder,
          'onUpdate:value': (v: string) => (form.value[field.key] = v)
        });
      }
      if (field.type === 'number') {
        return h(NInputNumber, {
          ...common,
          value: value as number | null,
          min: field.min,
          max: field.max,
          step: field.step ?? 1,
          placeholder: field.placeholder,
          'onUpdate:value': (v: number | null) => (form.value[field.key] = v)
        });
      }
      if (field.type === 'select') {
        // 业务上存在 boolean 选项（如材料就绪），naive SelectValue 类型仅含 string|number，
        // 这里在渲染边界做局部断言，运行时布尔值与 option.value 严格匹配不受影响。
        return h(NSelect, {
          ...common,
          value: value as string | number | null,
          options: (field.options ?? []) as Array<{ label: string; value: string | number }>,
          placeholder: field.placeholder ?? `请选择${field.label}`,
          'onUpdate:value': (v: string | number | null) => (form.value[field.key] = v)
        });
      }
      return h(NInput, {
        ...common,
        value: value as string,
        placeholder: field.placeholder ?? `请输入${field.label}`,
        'onUpdate:value': (v: string) => (form.value[field.key] = v)
      });
    }

    return () =>
      h('div', { class: 'c06-dve' }, [
        h('div', { class: 'c06-dve-head' }, [
          h('span', { class: 'c06-dve-title' }, props.title),
          props.canAdd
            ? h(NButton, { size: 'tiny', type: 'primary', secondary: true, onClick: openAdd }, () => props.addLabel)
            : null
        ]),
        props.rows.length
          ? h('table', { class: 'c06-dve-table' }, [
              h(
                'thead',
                null,
                h('tr', null, [
                  ...(props.primitive
                    ? [h('th', null, '内容')]
                    : props.fields.map(f =>
                        h('th', { style: f.width ? { width: `${f.width}px` } : undefined }, f.label)
                      )),
                  props.canEdit || props.canDelete
                    ? h('th', { class: 'c06-dve-ops', style: 'width:110px' }, '操作')
                    : null
                ])
              ),
              h(
                'tbody',
                null,
                props.rows.map((row, index) =>
                  h('tr', { key: index }, [
                    ...(props.primitive
                      ? [h('td', null, display(row))]
                      : props.fields.map(f => h('td', null, display(row, f.key)))),
                    props.canEdit || props.canDelete
                      ? h('td', { class: 'c06-dve-ops' }, [
                          props.canEdit
                            ? h(
                                NButton,
                                { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(index) },
                                () => '编辑'
                              )
                            : null,
                          props.canDelete
                            ? h(
                                NPopconfirm,
                                { onPositiveClick: () => remove(index) },
                                {
                                  default: () => '确认删除该条记录？删除后不可恢复（演示内存态）。',
                                  trigger: () =>
                                    h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除')
                                }
                              )
                            : null
                        ])
                      : null
                  ])
                )
              )
            ])
          : h(NEmpty, { description: props.emptyText, size: 'small', class: 'c06-dve-empty' }),
        h(
          NModal,
          {
            show: show.value,
            preset: 'card',
            title: editIndex.value === null ? props.addLabel : `编辑${props.title || '记录'}`,
            style: 'width:520px',
            onUpdateShow: (v: boolean) => (show.value = v)
          },
          {
            default: () =>
              h(
                'div',
                { class: 'c06-dve-form' },
                props.primitive
                  ? [
                      h('div', { class: 'c06-dve-frow' }, [
                        h('label', null, '内容'),
                        renderField({ key: 'value', label: '内容', type: 'text', required: true })
                      ])
                    ]
                  : props.fields.map(f =>
                      h('div', { class: 'c06-dve-frow' }, [
                        h('label', null, [f.label, f.required ? h('i', null, '*') : null]),
                        renderField(f)
                      ])
                    )
              ),
            footer: () =>
              h('div', { class: 'c06-dve-modal-foot' }, [
                h(NButton, { size: 'small', onClick: () => (show.value = false) }, () => '取消'),
                h(
                  NButton,
                  { size: 'small', type: 'primary', loading: saving.value, onClick: submit },
                  () => props.saveText
                )
              ])
          }
        )
      ]);
  }
});
