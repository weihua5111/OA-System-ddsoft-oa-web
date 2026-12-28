/**
 * 20261227-chenweihua：C10（保证协同 / 战略与投资审计 / 专项审计）深度补齐共享工具。
 * 仅本分区 28 个页面使用：真实文件下载（CSV 带 BOM / Word 兼容 HTML / Markdown）、
 * HTML 转义、真实当前时间、前端演示态 ID 生成、页面级内存留痕。
 * 口径：所有写操作均为前端演示内存态，刷新页面后复位（页面需如实披露），不修改既有种子 ID 与跨模块引用。
 */
import { type PropType, computed, defineComponent, h, reactive, ref } from 'vue';
import dayjs from 'dayjs';

const BOM = String.fromCharCode(0xfeff);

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
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 真实 CSV 下载：带 BOM 防 Excel 乱码；headers 与 rows 均为字符串/数字数组 */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const head = headers.map(csvCell).join(',');
  const body = rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  downloadBlob(filename, `${BOM}${head}\r\n${body}`, 'text/csv;charset=utf-8');
}

export interface CsvColumn<T> {
  title: string;
  /** 纯 render 列可省略 key；无 render 时必须提供 key 以取值 */
  key?: keyof T | string;
  render?: (row: T) => unknown;
}

/** 按当前筛选后的全量数据导出 CSV（非当前页） */
export function exportTableCsv<T>(filename: string, columns: Array<CsvColumn<T>>, rows: T[]): void {
  const headers = columns.map(c => c.title);
  const body = rows.map(r =>
    columns.map(c => {
      if (c.render) return c.render(r);
      if (c.key === undefined) return '';
      return (r as Record<string, unknown>)[c.key as string];
    })
  );
  downloadCsv(filename, headers, body);
}

/** Word 兼容 HTML（.doc）下载；bodyHtml 为已拼好的表格/章节 HTML */
export function downloadWord(filename: string, title: string, bodyHtml: string): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:"SimSun","Microsoft YaHei",serif;font-size:12pt;line-height:1.6;}h1{font-size:18pt;text-align:center;}h2{font-size:14pt;}table{border-collapse:collapse;width:100%;margin:8px 0;}th,td{border:1px solid #333;padding:6px;font-size:10.5pt;vertical-align:top;}th{background:#f0f0f0;}.meta{color:#555;font-size:10.5pt;}</style></head>
<body><h1>${escapeHtml(title)}</h1>${bodyHtml}
<p class="meta" style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}（前端演示数据，刷新后复位）</p>
</body></html>`;
  downloadBlob(filename, `${BOM}${html}`, 'application/msword;charset=utf-8');
}

/** Markdown 文件下载 */
export function downloadMarkdown(filename: string, markdown: string): void {
  downloadBlob(filename, `${BOM}${markdown}`, 'text/markdown;charset=utf-8');
}

export interface DepthTrace {
  at?: string;
  /** 兼容页面模板中的 t.time 写法，与 at 同值 */
  time?: string;
  operator: string;
  action: string;
  note?: string;
}

/** 页面级内存留痕：按业务对象 ID 维护时间线，写操作追加（最新在前） */
export interface TracePushExtra {
  note?: string;
  operator?: string;
}

export function createTraceMap(): {
  map: Record<string, DepthTrace[]>;
  ensure: (id: string, seed?: DepthTrace[]) => DepthTrace[];
  push: (id: string, action: string, extra?: TracePushExtra) => void;
} {
  const map = reactive<Record<string, DepthTrace[]>>({});
  function ensure(id: string, seed?: DepthTrace[]): DepthTrace[] {
    let list = map[id];
    if (!list) {
      list = seed ? [...seed] : [];
      map[id] = list;
    }
    return list;
  }
  function push(id: string, action: string, extra?: TracePushExtra): void {
    const list = ensure(id);
    const at = nowText();
    list.unshift({
      at,
      time: at,
      operator: extra?.operator || '内控管理员（演示态）',
      action,
      note: extra?.note
    });
  }
  return { map, ensure, push };
}

export function clampNum(v: unknown, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** 简易必填校验：返回第一条错误文案，全部通过返回空串 */
export function requireFields(fields: Array<{ label: string; value: unknown }>): string {
  for (const f of fields) {
    const v = f.value;
    if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) {
      return `请填写${f.label}`;
    }
  }
  return '';
}

/** 页面级轨迹（不按对象分桶），用于无独立详情抽屉或需在页面统一留痕的页面 */
export function createPageTrail(): {
  items: ReturnType<typeof reactive<DepthTrace[]>>;
  push: (action: string, note?: string, operator?: string) => void;
} {
  const items = reactive<DepthTrace[]>([]);
  function push(action: string, note?: string, operator?: string): void {
    const at = nowText();
    items.unshift({ at, time: at, operator: operator || '内控管理员（演示态）', action, note });
  }
  return { items, push };
}

/** C10 抽屉内统一轨迹列表（渲染函数组件，避免各页重复模板） */
export const C10TraceList = defineComponent({
  name: 'C10TraceList',
  props: {
    items: { type: Array as PropType<DepthTrace[]>, default: () => [] }
  },
  setup(props) {
    return () =>
      h(
        'ul',
        {
          style: {
            listStyle: 'none',
            margin: '0',
            padding: '0',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }
        },
        props.items.length
          ? props.items.map(t =>
              h(
                'li',
                {
                  key: `${t.at || t.time || ''}-${t.action}-${t.operator}`,
                  style: {
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '8px',
                    fontSize: '11px',
                    color: 'var(--pv-muted, #888)',
                    padding: '6px 8px',
                    background: 'var(--pv-fill, rgba(127,127,127,0.12))',
                    borderRadius: '4px'
                  }
                },
                [
                  h(
                    'span',
                    { style: { fontVariantNumeric: 'tabular-nums', color: 'var(--pv-text-2, #666)' } },
                    t.at || t.time || ''
                  ),
                  h('span', { style: { color: 'var(--pv-text, #333)', fontWeight: 600 } }, t.action),
                  h('span', null, `${t.operator}${t.note ? ` · ${t.note}` : ''}`)
                ]
              )
            )
          : h('li', { style: { justifyContent: 'center', textAlign: 'center' } }, '暂无写操作轨迹')
      );
  }
});

/**
 * C10 r3：台账表格批量勾选 + 批量删除状态。
 * 勾选键由 NDataTable 受控（checked-row-keys），删除执行注入页面数据层，
 * 逐行调用 removeOne 并统计成功/失败，结束后清空勾选。
 */
export function useBatchSelection<T extends { id: string }>() {
  const checkedRowKeys = ref<string[]>([]);
  const batchDeleting = ref(false);
  const checkedCount = computed(() => checkedRowKeys.value.length);

  function onCheckedChange(keys: Array<string | number>): void {
    checkedRowKeys.value = keys.map(k => String(k));
  }

  function clearChecked(): void {
    checkedRowKeys.value = [];
  }

  async function batchRemove(
    allRows: T[],
    removeOne: (row: T) => Promise<unknown> | unknown
  ): Promise<{ success: number; failed: number }> {
    const selected = allRows.filter(r => checkedRowKeys.value.includes(r.id));
    if (!selected.length) return { success: 0, failed: 0 };
    batchDeleting.value = true;
    try {
      const results = await Promise.allSettled(selected.map(row => removeOne(row)));
      const success = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.length - success;
      checkedRowKeys.value = [];
      return { success, failed };
    } finally {
      batchDeleting.value = false;
    }
  }

  return { checkedRowKeys, batchDeleting, checkedCount, onCheckedChange, clearChecked, batchRemove };
}
