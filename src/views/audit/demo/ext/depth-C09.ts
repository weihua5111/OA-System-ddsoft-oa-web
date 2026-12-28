/**
 * 20261227-C09：穿透监督 / 模型风险 / 流程挖掘 / 自动化 / 平台运营 / AI 治理分区
 * 前端演示态深度维护共享工具（仅 C09 分区页面使用，不触碰其它分区与既有 demo 种子）。
 *
 * 边界：所有写操作只落在页面组件内存态（刷新复位），不修改后端与既有演示 ID；
 * 导出均为浏览器真实 Blob 下载（CSV 带 BOM / Word .doc HTML / Markdown）。
 */
import { defineComponent, h, reactive } from 'vue';
import type { PropType } from 'vue';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import dayjs from 'dayjs';
import { toastError } from '../../feedback';

/** 演示态统一操作人（页面可在表单中覆盖） */
export const DEPTH_OPERATOR = '审计管理员（演示）';

const BOM = '\uFEFF';

export interface DepthTrail {
  id: string;
  at: string;
  operator: string;
  action: string;
  detail: string;
}

export function nowStr(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
}

/** 组件内存态流转轨迹：key 为业务对象 ID，模板中 trailMap.get(id) 响应式可见 */
export function useDepthTrail() {
  const trailMap = reactive(new Map<string, DepthTrail[]>());

  function ensure(key: string): DepthTrail[] {
    let list = trailMap.get(key);
    if (!list) {
      list = [];
      trailMap.set(key, list);
    }
    return list;
  }

  function log(key: string, action: string, detail = ''): void {
    ensure(key).push({ id: uid('TR'), at: nowStr(), operator: DEPTH_OPERATOR, action, detail });
  }

  function seed(key: string, entries: Array<[string, string, string?]>): void {
    const list = ensure(key);
    entries.forEach(([action, detail, operator]) => {
      list.push({ id: uid('TR'), at: nowStr(), operator: operator || DEPTH_OPERATOR, action, detail: detail || '' });
    });
  }

  return { trailMap, ensure, log, seed };
}

export function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadBlob(filename: string, content: BlobPart, mime: string): void {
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

/** 真实 CSV 下载（带 UTF-8 BOM，Excel 打开不乱码）；返回数据行数 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): number {
  const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  downloadBlob(filename, `${BOM}${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
  return rows.length;
}

function htmlCell(v: unknown): string {
  return String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

interface WordOptions {
  meta: Array<[string, string]>;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
}

/** 导出 Word 可直接打开的 .doc（HTML 内核，含标题、元信息与表格） */
export function downloadWord(filename: string, title: string, opts: WordOptions): number {
  const { meta, headers, rows } = opts;
  const metaHtml = meta.map(([k, v]) => `<tr><th>${htmlCell(k)}</th><td>${htmlCell(v)}</td></tr>`).join('');
  const headHtml = headers.map(head => `<th>${htmlCell(head)}</th>`).join('');
  const bodyHtml = rows.map(r => `<tr>${r.map(c => `<td>${htmlCell(c)}</td>`).join('')}</tr>`).join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${htmlCell(title)}</title>
<style>body{font-family:"Microsoft YaHei",sans-serif;font-size:12px;}h1{font-size:18px;text-align:center;}table{border-collapse:collapse;width:100%;margin-top:12px;}th,td{border:1px solid #999;padding:6px 8px;font-size:11px;text-align:left;}th{background:#f0f2f5;} .meta th{width:120px;background:#fafafa;}</style></head>
<body><h1>${htmlCell(title)}</h1>
<table class="meta">${metaHtml}</table>
<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>
<p style="margin-top:16px;color:#888;font-size:12px;">由 DDSOFT-OA 审计子系统演示态导出，数据为前端内存演示数据，刷新后复位。</p>
</body></html>`;
  downloadBlob(filename, `${BOM}${html}`, 'application/msword;charset=utf-8');
  return rows.length;
}

/** 导出 Markdown 报告 */
export function downloadMd(
  filename: string,
  title: string,
  sections: Array<{ heading: string; lines: string[] }>
): void {
  const md = [`# ${title}`, '', `> 导出时间：${nowStr()}（演示内存数据，刷新复位）`, ''];
  sections.forEach(s => {
    md.push(`## ${s.heading}`, '', ...s.lines, '');
  });
  downloadBlob(filename, `${BOM}${md.join('\n')}`, 'text/markdown;charset=utf-8');
}

/** 必填校验：fields 为 [值, 字段中文名]；返回错误文案，null 表示通过 */
export function requireFields(
  form: Record<string, unknown>,
  fields: Array<[keyof Record<string, unknown> | string, string]>
): string | null {
  for (const [key, label] of fields) {
    const v = form[key as string];
    if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return `请填写${label}`;
  }
  return null;
}

/** 数值范围校验（闭区间），通过返回 null */
export function checkRange(v: unknown, range: [number, number], label: string): string | null {
  const [min, max] = range;
  const n = typeof v === 'number' ? v : Number(v);
  if (v === null || v === undefined || v === '' || Number.isNaN(n)) return `${label}必须为数字`;
  if (n < min || n > max) return `${label}需在 ${min} ~ ${max} 之间`;
  return null;
}

// ---------------- schema 驱动的演示态表单抽屉（C09 各页复用） ----------------

export interface DepthField {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date' | 'switch';
  options?: Array<{ label: string; value: string | number }>;
  required?: boolean;
  multiple?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
}

/**
 * 通用新增/编辑抽屉：父级持有 reactive model 与 fields，submit 事件由父级执行落库与刷新。
 * 组件内仅做必填/数值范围校验，不修改业务事实。
 */
export const DepthFormDrawer = defineComponent({
  name: 'DepthFormDrawer',
  props: {
    show: { type: Boolean, required: true },
    title: { type: String, default: '编辑' },
    fields: { type: Array as PropType<DepthField[]>, required: true },
    model: { type: Object as PropType<Record<string, any>>, required: true },
    saving: { type: Boolean, default: false },
    width: { type: Number, default: 560 }
  },
  emits: ['update:show', 'submit'],
  setup(props, { emit }) {
    function control(f: DepthField) {
      const m = props.model;
      const on = (v: unknown): void => {
        m[f.key] = v;
      };
      if (f.type === 'textarea') {
        return h(NInput, {
          value: m[f.key],
          'onUpdate:value': on,
          type: 'textarea',
          rows: 3,
          placeholder: f.placeholder || `请输入${f.label}`
        });
      }
      if (f.type === 'number') {
        return h(NInputNumber, {
          value: m[f.key],
          'onUpdate:value': on,
          min: f.min,
          max: f.max,
          style: 'width:100%',
          placeholder: f.placeholder
        });
      }
      if (f.type === 'select') {
        return h(NSelect, {
          value: m[f.key],
          'onUpdate:value': on,
          options: (f.options || []) as SelectOption[],
          multiple: Boolean(f.multiple),
          clearable: !f.required,
          placeholder: f.placeholder || `请选择${f.label}`
        });
      }
      if (f.type === 'date') {
        return h(NDatePicker, {
          formattedValue: m[f.key] || null,
          'onUpdate:formattedValue': on,
          valueFormat: 'yyyy-MM-dd',
          type: 'date',
          clearable: true,
          style: 'width:100%',
          placeholder: f.placeholder || `请选择${f.label}`
        });
      }
      if (f.type === 'switch') {
        return h(NSwitch, { value: Boolean(m[f.key]), 'onUpdate:value': on });
      }
      return h(NInput, {
        value: m[f.key],
        'onUpdate:value': on,
        placeholder: f.placeholder || `请输入${f.label}`
      });
    }

    function submit(): void {
      for (const f of props.fields) {
        const v = props.model[f.key];
        if (f.required && (v === null || v === undefined || (typeof v === 'string' && !v.trim()))) {
          toastError(`请填写${f.label}`);
          return;
        }
        if (f.type === 'number' && v !== null && v !== undefined && v !== '') {
          const n = Number(v);
          if (Number.isNaN(n)) {
            toastError(`${f.label}必须为数字`);
            return;
          }
          if (f.min !== undefined && n < f.min) {
            toastError(`${f.label}不能小于 ${f.min}`);
            return;
          }
          if (f.max !== undefined && n > f.max) {
            toastError(`${f.label}不能大于 ${f.max}`);
            return;
          }
        }
      }
      emit('submit');
    }

    return () =>
      h(
        NDrawer,
        {
          show: props.show,
          'onUpdate:show': (v: boolean) => emit('update:show', v),
          width: props.width,
          placement: 'right'
        },
        {
          default: () =>
            h(
              NDrawerContent,
              { title: props.title, closable: true },
              {
                default: () =>
                  h(NForm, { labelPlacement: 'left', labelWidth: 96, size: 'small' }, () =>
                    props.fields.map(f =>
                      h(
                        NFormItem,
                        { label: f.label, required: Boolean(f.required), key: f.key },
                        { default: () => control(f) }
                      )
                    )
                  ),
                footer: () =>
                  h('div', { style: 'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;' }, [
                    h(NButton, { size: 'small', onClick: () => emit('update:show', false) }, { default: () => '取消' }),
                    h(
                      NButton,
                      { size: 'small', type: 'primary', loading: props.saving, onClick: submit },
                      { default: () => '保存' }
                    )
                  ])
              }
            )
        }
      );
  }
});

/** 轨迹时间线（详情抽屉/弹窗复用） */
export const DepthTrailTimeline = defineComponent({
  name: 'DepthTrailTimeline',
  props: { items: { type: Array as PropType<DepthTrail[]>, default: () => [] } },
  setup(props) {
    return () =>
      props.items.length
        ? h(
            'ul',
            { style: 'list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;' },
            props.items.map(t =>
              h(
                'li',
                {
                  style:
                    'position:relative;padding:8px 10px;background:var(--pv-fill);border-radius:4px;'
                },
                [
                  h('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-size:12px;' }, [
                    h('span', { style: 'font-weight:600;color:var(--pv-text);' }, t.action),
                    h(
                      'span',
                      { style: 'color:var(--pv-muted);font-size:11px;white-space:nowrap;' },
                      `${t.at} · ${t.operator}`
                    )
                  ]),
                  t.detail
                    ? h(
                        'p',
                        { style: 'margin:4px 0 0;font-size:12px;color:var(--pv-text-2);line-height:1.5;' },
                        t.detail
                      )
                    : null
                ]
              )
            )
          )
        : h('div', { style: 'font-size:12px;color:var(--pv-muted);padding:8px 0;' }, '暂无维护轨迹');
  }
});
