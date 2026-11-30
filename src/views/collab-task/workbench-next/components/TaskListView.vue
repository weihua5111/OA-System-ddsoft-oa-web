<script setup lang="ts">
/**
 * 任务列表视图：只负责渲染与交互事件，不发请求、不改数据。
 */
import { computed, h } from 'vue';
import { NButton, NDataTable, NEmpty, NPopconfirm, NProgress } from 'naive-ui';
import type { DataTableColumns, DataTableRowKey, DataTableSortState } from 'naive-ui';
import { CT_STATUS_COLOR, CT_STATUS_LABEL, type CtTask, type CtTaskQuery } from '@/types/api/ct';
import { userNameOf } from '../../composables/useUserDirectory';
import { dueMeta, priorityMeta, progressColor } from '../constants';

const props = defineProps<{
  rows: CtTask[];
  loading: boolean;
  total: number;
  page: number;
  pageSize: number;
  checkedKeys: string[];
}>();

const emit = defineEmits<{
  (e: 'update:page', page: number): void;
  (e: 'update:pageSize', size: number): void;
  (e: 'update:checkedKeys', keys: string[]): void;
  (e: 'sort', value: { field: NonNullable<CtTaskQuery['orderBy']>; asc: boolean } | null): void;
  (e: 'open', task: CtTask): void;
  (e: 'edit', task: CtTask): void;
  (e: 'delete', task: CtTask): void;
}>();

const SORT_FIELD: Record<string, NonNullable<CtTaskQuery['orderBy']>> = {
  dueDate: 'due_date',
  priority: 'priority',
  createTime: 'create_time'
};

const pagination = computed(() => ({
  page: props.page,
  pageSize: props.pageSize,
  itemCount: props.total,
  showSizePicker: true,
  pageSizes: [20, 50, 100],
  showQuickJumper: true
}));

const columns = computed<DataTableColumns<CtTask>>(() => [
  { type: 'selection', width: 40, fixed: 'left' },
  {
    key: 'title',
    title: '任务',
    minWidth: 300,
    render: row =>
      h('div', { class: 'task-cell' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            class: 'task-cell__title',
            onClick: () => emit('open', row)
          },
          () => row.title
        ),
        h('span', { class: 'task-cell__sub' }, [row.taskNo, row.setId ? ` · 任务集 ${row.setId}` : ''].join(''))
      ])
  },
  {
    key: 'statusCode',
    title: '状态',
    width: 100,
    render: row =>
      h('span', { class: 'status' }, [
        h('i', { class: 'status__dot', style: { background: CT_STATUS_COLOR[row.statusCode] } }),
        CT_STATUS_LABEL[row.statusCode]
      ])
  },
  {
    key: 'priority',
    title: '优先级',
    width: 88,
    sorter: true,
    render: row => {
      const meta = priorityMeta(row.priority);
      return h('span', { class: 'priority', style: { color: meta.color, background: `${meta.color}14` } }, meta.text);
    }
  },
  {
    key: 'ownerId',
    title: '负责人',
    width: 110,
    render: row => h('span', { class: 'owner', title: row.ownerId || '' }, userNameOf(row.ownerId))
  },
  {
    key: 'dueDate',
    title: '截止',
    width: 110,
    sorter: true,
    render: row => {
      const meta = dueMeta(row);
      return h(
        'span',
        {
          class: ['due', meta.overdue ? 'due--overdue' : '', meta.today ? 'due--today' : ''].filter(Boolean).join(' '),
          title: row.dueDate || ''
        },
        meta.text
      );
    }
  },
  {
    key: 'progress',
    title: '进度',
    width: 140,
    render: row =>
      h('div', { class: 'progress' }, [
        h(NProgress, {
          type: 'line',
          percentage: row.progress,
          height: 4,
          showIndicator: false,
          color: progressColor(row)
        }),
        h('span', { class: 'progress__text' }, `${row.progress}%`)
      ])
  },
  {
    key: 'createTime',
    title: '创建时间',
    width: 118,
    sorter: true,
    render: row => h('span', { class: 'muted' }, row.createTime ? row.createTime.slice(0, 10) : '—')
  },
  {
    key: 'actions',
    title: '操作',
    width: 136,
    fixed: 'right',
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => emit('open', row) }, () => '查看'),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => emit('edit', row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => emit('delete', row) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '删除后不可恢复，确认删除该任务？'
          }
        )
      ])
  }
]);

function onSorterChange(sorter: DataTableSortState | DataTableSortState[] | null) {
  const current = Array.isArray(sorter) ? sorter[0] : sorter;
  const field = current?.columnKey ? SORT_FIELD[String(current.columnKey)] : undefined;
  if (!current?.order || !field) {
    emit('sort', null);
    return;
  }
  emit('sort', { field, asc: current.order === 'ascend' });
}

function onChecked(keys: DataTableRowKey[]) {
  emit('update:checkedKeys', keys.map(String));
}
</script>

<template>
  <NDataTable
    class="task-table"
    flex-height
    remote
    size="small"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="row => row.id"
    :checked-row-keys="props.checkedKeys"
    :pagination="pagination"
    :scroll-x="1180"
    @update:checked-row-keys="onChecked"
    @update:page="page => emit('update:page', page)"
    @update:page-size="size => emit('update:pageSize', size)"
    @update:sorter="onSorterChange"
  >
    <template #empty>
      <NEmpty description="暂无任务" size="small" />
    </template>
  </NDataTable>
</template>

<style scoped>
.task-table {
  flex: 1 1 auto;
  min-height: 240px;
}

.task-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.task-cell__title {
  justify-content: flex-start;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.task-cell__sub {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  white-space: nowrap;
}

.status__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: 0 0 auto;
}

.priority {
  display: inline-block;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.owner {
  color: var(--text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: inline-block;
  max-width: 100%;
}

.due {
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.due--overdue {
  color: #f53f3f;
  font-weight: 600;
}

.due--today {
  color: #ff7d00;
  font-weight: 600;
}

.progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress :deep(.n-progress) {
  flex: 1 1 auto;
  margin: 0;
}

.progress__text {
  width: 34px;
  text-align: right;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.muted {
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.row-actions {
  display: flex;
  gap: 2px;
  align-items: center;
}
</style>
