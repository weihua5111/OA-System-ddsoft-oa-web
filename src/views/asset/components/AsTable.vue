<script setup lang="ts">
// 20261219-chenweihua：资产模块通用列表工作区（关键词检索 + 下拉筛选 + 卡片化数据表 + 分页 + 行操作）。
// 依赖：naive-ui NInput/NSelect/NDataTable/NButton/NPagination/NEmpty。被依赖：资产模块各列表页。
// 约束：表格必须卡片化、size=small、不加 striped（UI 规范 §9.3）；分页默认 20 条，前端切片仅为演示层行为。
import { computed, h, ref, watch } from 'vue';
import { type DataTableColumns, NButton } from 'naive-ui';

export interface AsFilter {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

const props = withDefaults(
  defineProps<{
    rows: any[];
    columns: DataTableColumns<any>;
    rowKey?: string;
    searchKeys?: string[];
    searchPlaceholder?: string;
    filters?: AsFilter[];
    createLabel?: string;
    pageSize?: number;
    actions?: ('view' | 'edit')[];
    /** 行动作语义与默认「查看/编辑」不同时，由页面显式改名（默认行为不变） */
    actionLabels?: Partial<Record<'view' | 'edit', string>>;
    emptyText?: string;
    /** 外部传入的检索关键字（如顶栏全局搜索 / 路由 query），变化时同步到检索框 */
    keyword?: string;
    /** 页面把检索条搬到面板头时关闭内置工具栏（默认 false，既有页面不受影响） */
    hideToolbar?: boolean;
  }>(),
  {
    rowKey: 'id',
    searchKeys: () => [],
    searchPlaceholder: '搜索编码 / 名称…',
    filters: () => [],
    createLabel: '',
    pageSize: 10,
    actions: () => ['view'],
    actionLabels: () => ({}),
    emptyText: '暂无数据',
    keyword: '',
    hideToolbar: false
  }
);

const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'view', row: any): void;
  (e: 'edit', row: any): void;
}>();

const kw = ref('');
const filterValues = ref<Record<string, string | null>>({});

// 20261219-chenweihua：顶栏全局搜索 / 路由 query 带进来的关键字同步到检索框（台账页用）
watch(
  () => props.keyword,
  v => {
    kw.value = v ?? '';
  },
  { immediate: true }
);
const page = ref(1);

const filtered = computed(() => {
  const key = kw.value.trim().toLowerCase();
  return props.rows.filter(row => {
    if (key && props.searchKeys.length) {
      const hit = props.searchKeys.some(k =>
        String(row[k] ?? '')
          .toLowerCase()
          .includes(key)
      );
      if (!hit) return false;
    }
    return props.filters.every(f => {
      const v = filterValues.value[f.key];
      if (v === null || v === undefined || v === '') return true;
      return String(row[f.key] ?? '') === v;
    });
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / props.pageSize)));
const paged = computed(() => filtered.value.slice((page.value - 1) * props.pageSize, page.value * props.pageSize));

// 检索或筛选变化后回到第一页，否则停在空页上会让人以为没数据
watch([kw, filterValues], () => {
  page.value = 1;
});

// 检索条上移到面板头后由外部筛行：行数变少可能把当前页顶出范围，越界时收到末页
watch(pageCount, count => {
  if (page.value > count) page.value = count;
});

const tableColumns = computed<DataTableColumns<any>>(() => {
  if (!props.actions.length) return props.columns;
  const actionCol: any = {
    title: '操作',
    key: '__actions',
    width: props.actions.length > 1 ? 132 : 76,
    fixed: 'right',
    render: (row: any) =>
      h(
        'div',
        { class: 'as-row-actions' },
        props.actions.map(a =>
          h(
            NButton,
            {
              size: 'tiny',
              text: true,
              type: 'primary',
              onClick: () => {
                if (a === 'view') emit('view', row);
                else emit('edit', row);
              }
            },
            { default: () => props.actionLabels[a] ?? (a === 'view' ? '查看' : '编辑') }
          )
        )
      )
  };
  return [...props.columns, actionCol];
});
</script>

<template>
  <div class="as-table">
    <div v-if="!hideToolbar" class="as-toolbar">
      <NInput
        v-if="searchKeys.length"
        v-model:value="kw"
        class="as-search"
        size="small"
        clearable
        :placeholder="searchPlaceholder"
      />
      <NSelect
        v-for="f in filters"
        :key="f.key"
        v-model:value="filterValues[f.key]"
        class="as-filter"
        size="small"
        clearable
        :placeholder="f.label"
        :options="f.options"
      />
      <div class="as-toolbar-right">
        <slot name="toolbar" />
        <NButton v-if="createLabel" size="small" type="primary" @click="emit('create')">{{ createLabel }}</NButton>
      </div>
    </div>

    <NDataTable
      :columns="tableColumns"
      :data="paged"
      :row-key="(r: any) => r[rowKey]"
      :bordered="false"
      size="small"
      :max-height="560"
      :scroll-x="960"
    >
      <template #empty>
        <NEmpty :description="emptyText" size="small" />
      </template>
    </NDataTable>

    <div class="as-footer">
      <span class="as-total">共 {{ filtered.length }} 条</span>
      <NPagination v-model:page="page" size="small" :page-count="pageCount" />
    </div>
  </div>
</template>

<style scoped>
.as-table {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.as-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.as-search {
  width: 240px;
}

.as-filter {
  width: 160px;
}

.as-toolbar-right {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}

.as-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.as-total {
  font-size: 12px;
  color: var(--text-3);
}

/* 表格卡片化：表面色 + 细边 + 圆角（UI 规范 §9.3） */
:deep(.n-data-table) {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

:deep(.n-data-table .n-data-table-th) {
  font-size: 12px;
  color: var(--text-2);
}

:deep(.n-data-table .n-data-table-td) {
  font-size: 13px;
  color: var(--text-1);
}

:deep(.as-row-actions) {
  display: flex;
  gap: 8px;
}

/* cell.ts 渲染出的单元格样式：主副两行都截断，不折成四行（UI 规范 §9.3） */
:deep(.cell-money),
:deep(.cell-num) {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

:deep(.cell-two) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

:deep(.cell-main) {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

:deep(.cell-sub) {
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
