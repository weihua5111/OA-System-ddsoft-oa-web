<script setup lang="ts">
/**
 * 20261013-chenweihua: 可编辑数据表格（FE5.2 数据浏览页的右侧主体）
 *
 * <p>与只读的 {@link ResultTable} 分开的原因：这里多了「单元格改写」「行删除标记」
 * 「主键列锁定」三件事，混进 ResultTable 会让那个被两处复用的组件承担两套语义。
 * 另外<b>不引入第二个虚拟列表库</b>（《规范》§4.5），仍用 naive-ui 的
 * {@code NDataTable + virtual-scroll}。</p>
 */
import { computed, h, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NPopconfirm, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { SqlResultData } from '../types';
import { formatJsonText, isJsonColumn, jsonbToText, parseJsonCell } from '../utils/jsonbCell';

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  pkColumns: () => [],
  editedCells: () => [],
  deletedRows: () => [],
  canEdit: false
});

const emit = defineEmits<{
  (e: 'cell-change', payload: { rowIndex: number; column: string; value: unknown }): void;
  (e: 'cell-invalid', payload: { rowIndex: number; column: string; reason: string }): void;
  (e: 'row-delete', rowIndex: number): void;
  (e: 'row-restore', rowIndex: number): void;
}>();

/**
 * NDataTable 的 row-key 回调只接收 row（拿不到 index），且查询行通常无主键字段。
 * 用 WeakMap 按行对象分配稳定 key，避免每行 key 为 undefined 导致虚拟滚动复用异常。
 */
const rowKeyMap = new WeakMap<object, number>();
let rowKeySeq = 0;
function getRowKey(row: Record<string, unknown>): number {
  const cached = rowKeyMap.get(row);
  if (cached !== undefined) return cached;
  const key = ++rowKeySeq;
  rowKeyMap.set(row, key);
  return key;
}

/**
 * 20261014-chenweihua: 非法 JSON 的单元格（key = `${rowIndex}::${column}` → 原因）
 *
 * <p>只用于标红提示。真正的拦截在 {@code onUpdateValue} 里<b>不登记这次修改</b> ——
 * 标红只是让用户看见，不登记才是「不会把坏数据写进库」的那一道闸。</p>
 */
const invalidCells = ref<Record<string, string>>({});

interface Props {
  data: SqlResultData | null;
  loading?: boolean;
  /** 主键列名（这些列不可编辑） */
  pkColumns?: string[];
  /** 已改动单元格的 key 集合，格式 `${rowIndex}::${column}` */
  editedCells?: string[];
  /** 已标记删除的行下标 */
  deletedRows?: number[];
  /** 是否允许编辑（无编辑权限时只读） */
  canEdit?: boolean;
}

const editedSet = computed(() => new Set(props.editedCells));
const deletedSet = computed(() => new Set(props.deletedRows));

/** 单元格唯一 key */
function cellKey(rowIndex: number, column: string): string {
  return `${rowIndex}::${column}`;
}

/** 某列是否为主键（不可编辑） */
function isPkColumn(colName: string): boolean {
  return props.pkColumns.includes(colName);
}

/** 把值转成输入框能接受的字符串；null 显示为空但标记为「原为 NULL」 */
function toInputValue(v: unknown, type?: string): string | null {
  if (v === null || v === undefined) return null;
  // JSON 列：先统一取值（含后端 PGobject 包裹的解包），再格式化展示（F3.4）
  if (isJsonColumn(type)) {
    const text = jsonbToText(v, type);
    return text === null ? null : formatJsonText(text);
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** 输入框字符串转回值 */
function fromInputValue(s: string | null, original: unknown): unknown {
  // 空字符串与 NULL 必须区分：用户清空一格，意图是「置空」还是「改成空串」？
  //    这里按「与原值同类型」处理 —— 原值是 null 就写 null，否则写 ''。
  //    这与 Navicat 的行为一致，避免用户不小心把整列写成空串。
  if (s === null || s === '') return original === null ? null : '';
  if (typeof original === 'number') {
    const n = Number(s);
    return Number.isFinite(n) ? n : s;
  }
  if (typeof original === 'boolean') return s === 'true' || s === '1';
  return s;
}

/** 单行是否被标记删除 */
function isRowDeleted(rowIndex: number): boolean {
  return deletedSet.value.has(rowIndex);
}

/** 单元格是否被改过 */
function isEdited(rowIndex: number, column: string): boolean {
  return editedSet.value.has(cellKey(rowIndex, column));
}

/**
 * 单元格行内样式
 *
 * <p> 已标记删除的行：整行置灰 + 删除线。
 * <b>不把行隐藏掉</b>，因为「我删了什么」必须一直可见 ——
 * 隐藏会让用户以为删除没生效，然后反复点删除。</p>
 */
function cellStyle(rowIndex: number, column: string): Record<string, string> {
  if (isRowDeleted(rowIndex)) {
    return { opacity: '0.45', 'text-decoration': 'line-through' };
  }
  if (isEdited(rowIndex, column)) {
    return { background: 'var(--action-color, rgba(24,160,88,0.08))' };
  }
  return {};
}

const columns = computed<DataTableColumns<Record<string, any>>>(() => {
  const cols = props.data?.columns;
  if (!cols?.length) return [];

  return cols.map(col => {
    const colName = col.name!;
    const pk = isPkColumn(colName);
    const editable = props.canEdit && !pk;

    return {
      key: cellKey(0, colName).split('::')[1],
      title: col.comment || colName,
      minWidth: 140,
      width: Math.min(320, Math.max(120, colName.length * 9 + 40)),
      resizable: true,
      ellipsis: { tooltip: true },
      fixed: pk ? 'left' : undefined,
      render: (row: Record<string, any>, rowIndex: number) => {
        const original = row[colName];

        // 已标记删除的行：整行置灰并给出撤销入口。
        //    不直接隐藏是因为「我删了什么」必须一直可见，否则用户会误以为删除没生效。
        const baseStyle = cellStyle(rowIndex, colName);

        if (!editable) {
          return h('div', { style: baseStyle, class: 'cell-static' }, [
            formatStatic(original, col.type),
            pk ? h(NTag, { size: 'tiny', type: 'info', class: 'pk-tag' }, () => 'PK') : null
          ]);
        }

        // JSON 列单独走一套：多行 textarea + 保存前校验。
        //    用单行 input 装不下格式化后的多行 JSON，而不格式化又等于「让用户读压缩串」。
        if (isJsonColumn(col.type)) {
          const key = cellKey(rowIndex, colName);
          const invalid = invalidCells.value[key];
          return h(NInput, {
            value: toInputValue(original, col.type),
            type: 'textarea',
            autosize: { minRows: 1, maxRows: 6 },
            size: 'small',
            placeholder: 'JSON',
            disabled: isRowDeleted(rowIndex),
            status: invalid ? 'error' : undefined,
            'consistent-menu-width': false,
            onUpdateValue: (v: string) => {
              const parsed = parseJsonCell(v);
              if (!parsed.ok) {
                // 非法 JSON：标红 + 上报，且不登记这次修改 ——
                //    既不静默截断，也不兜底成字符串写进库（F3.4）
                invalidCells.value = { ...invalidCells.value, [key]: parsed.reason };
                emit('cell-invalid', { rowIndex, column: colName, reason: parsed.reason });
                return;
              }
              if (invalidCells.value[key]) {
                // 不用 delete：动态键 delete 会触发 no-dynamic-delete，
                // 且重建对象能让 Vue 稳定侦测到引用变化。
                invalidCells.value = Object.fromEntries(Object.entries(invalidCells.value).filter(([k]) => k !== key));
              }
              emit('cell-change', { rowIndex, column: colName, value: parsed.value });
            },
            style: baseStyle
          });
        }

        return h(NInput, {
          value: toInputValue(original, col.type),
          size: 'small',
          disabled: isRowDeleted(rowIndex),
          'consistent-menu-width': false,
          onUpdateValue: (v: string) => {
            emit('cell-change', {
              rowIndex,
              column: colName,
              value: fromInputValue(v, original)
            });
          },
          style: baseStyle
        });
      }
    };
  });
});

/** 静态只读单元格（主键列 / 无编辑权限时） */
function formatStatic(v: unknown, type?: string) {
  if (v === null || v === undefined) return h('span', { class: 'null-text' }, 'NULL');

  // JSON 列禁止字符串截断（F3.4）：截断了就看不出数据已经坏了 ——
  //    用户会以为「这格就这么点内容」，而实际后面还有一大截被切掉了。
  //    超长由列上的 ellipsis + tooltip 兜住，不靠切内容。
  if (isJsonColumn(type)) {
    const text = jsonbToText(v, type);
    return h('span', { class: 'obj-text' }, text === null ? 'NULL' : formatJsonText(text));
  }

  if (typeof v === 'object') return h('span', { class: 'obj-text' }, JSON.stringify(v).slice(0, 200));
  return String(v);
}

/** 行操作列 */
const actionColumn = computed<DataTableColumns<Record<string, any>>>(() => [
  {
    key: '__actions',
    title: '操作',
    width: 96,
    fixed: 'right',
    render: (_row: Record<string, any>, rowIndex: number) => {
      if (!props.canEdit) return null;
      const deleted = isRowDeleted(rowIndex);
      return h(NSpace, { size: 4, justify: 'center' }, () => [
        deleted
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'warning', onClick: () => emit('row-restore', rowIndex) },
              () => '撤销'
            )
          : h(
              NPopconfirm,
              {
                onPositiveClick: () => emit('row-delete', rowIndex)
              },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
                default: () => '标记为删除？应用后才会真正从库里删除。'
              }
            )
      ]);
    }
  }
]);

const allColumns = computed(() => [...columns.value, ...actionColumn.value]);

const pageRows = computed(() => props.data?.rows || []);
</script>

<template>
  <div class="editable-table">
    <NEmpty v-if="!data?.columns?.length && !loading" description="请选择左侧的表以浏览数据" size="small" />

    <div v-else class="table-scroll">
      <NDataTable
        v-if="data?.columns?.length"
        :columns="allColumns"
        :data="pageRows"
        :loading="loading"
        :pagination="false"
        :scroll-x="Math.max(900, (data.columns.length + 1) * 150)"
        :row-key="getRowKey"
        size="small"
        striped
        virtual-scroll
        :max-height="520"
      />
    </div>
  </div>
</template>

<style scoped>
.editable-table {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}

.table-scroll {
  overflow: hidden;
}

.cell-static {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.null-text {
  color: var(--text-3);
  font-style: italic;
}

.obj-text {
  color: #d97706;
}

.pk-tag {
  flex-shrink: 0;
}
</style>
