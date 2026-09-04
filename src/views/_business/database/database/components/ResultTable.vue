<script setup lang="ts">
/**
 * SQL查询结果表格组件
 */
import { ref, computed, h } from 'vue';
import { NDataTable, NTag, NButton, NInput, NSpace, NPagination, NEmpty, NSpin, NCard } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


import type { SqlResultData } from '../types';

defineOptions({
  name: 'ResultTable'
});

interface Props {
  data: SqlResultData | null;
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  data: null,
  loading: false,
  total: 0,
  page: 1,
  pageSize: 50
});

const emit = defineEmits<{
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', pageSize: number): void;
}>();

/** 搜索关键字 */
const searchKeyword = ref('');

/** 过滤后的列 */
const filteredColumns = computed(() => {
  if (!props.data?.columns) return [];
  if (!searchKeyword.value) return props.data.columns;

  const keyword = searchKeyword.value.toLowerCase();
  return props.data.columns.filter(
    col => col.name?.toLowerCase().includes(keyword) ||
           col.comment?.toLowerCase().includes(keyword)
  );
});

/** 显示的列名列表 */
const displayColumnNames = computed(() => {
  return filteredColumns.value.map(col => col.name);
});

/** 过滤后的行数据 */
const filteredRows = computed(() => {
  if (!props.data?.rows) return [];
  if (!searchKeyword.value) return props.data.rows;

  const keyword = searchKeyword.value.toLowerCase();
  return props.data.rows.filter(row => {
    return displayColumnNames.value.some(colName => {
      const value = row[colName];
      return value !== null && value !== undefined &&
             String(value).toLowerCase().includes(keyword);
    });
  });
});

/** 表格列定义 */
const columns = computed<DataTableColumns<Record<string, any>>>(() => {
  if (!filteredColumns.value.length) return [];

  return filteredColumns.value.map(col => ({
    key: col.name!,
    title: col.comment || col.name,
    ellipsis: { tooltip: true },
    minWidth: 120,
    resizable: true,
    render: (row: Record<string, any>) => {
      const value = row[col.name!];
      if (value === null || value === undefined) {
        return h('span', { class: 'text-gray-400' }, 'NULL');
      }
      if (typeof value === 'boolean') {
        return h(NTag, { size: 'small', type: value ? 'success' : 'default' }, () => value ? 'true' : 'false');
      }
      if (typeof value === 'number') {
        return h('span', { class: 'text-blue-500 font-mono' }, String(value));
      }
      if (typeof value === 'object') {
        return h('span', { class: 'text-orange-500' }, JSON.stringify(value));
      }
      return h('span', {}, String(value));
    }
  }));
});

/** 分页配置 */
const pagination = computed(() => ({
  page: props.page,
  pageSize: props.pageSize,
  pageSizes: [10, 20, 50, 100, 200],
  showSizePicker: true,
  showQuickJumper: true,
  pageCount: Math.ceil(props.total / props.pageSize) || 1,
  onUpdatePage: (page: number) => emit('page-change', page),
  onUpdatePageSize: (pageSize: number) => emit('page-size-change', pageSize)
}));

/** 格式化数据类型 */
function formatDataType(type: string | undefined): string {
  if (!type) return '-';
  return type.toUpperCase();
}

/** 空状态描述 */
const emptyDescription = computed(() => {
  if (props.loading) return '加载中...';
  if (!props.data) return '请执行SQL查询';
  return '暂无数据';
});
</script>

<template>
  <NCard :bordered="false" size="small" class="result-card">
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-12px">
          <span class="font-medium">查询结果</span>
          <NTag v-if="data" size="small" type="info">
            {{ data.total || filteredRows.length }} 行
          </NTag>
          <NTag v-if="data?.columns" size="small" type="success">
            {{ data.columns.length }} 列
          </NTag>
        </div>
        <div v-if="data?.columns?.length" class="flex items-center gap-8px">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索列名或数据..."
            clearable
            size="small"
            style="width: 200px"
          >
            <template #prefix>
              <icon-material-symbols-search />
            </template>
          </NInput>
        </div>
      </div>
    </template>

    <NSpin :show="loading">
      <div v-if="!data && !loading" class="flex-center h-200px">
        <NEmpty :description="emptyDescription" />
      </div>

      <div v-else-if="data?.columns?.length" class="table-wrapper">
        <NDataTable
          :columns="columns"
          :data="filteredRows"
          :pagination="pagination"
          :scroll-x="Math.max(800, filteredColumns.length * 150)"
          :row-key="(row: Record<string, any>, index: number) => index"
          size="small"
          striped
          virtual-scroll
          :max-height="500"
        />
      </div>

      <div v-else class="flex-center h-200px">
        <NEmpty :description="emptyDescription" />
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.result-card {
  height: 100%;
}

.table-wrapper {
  overflow-x: auto;
}

.font-mono {
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
}

.flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.gap-12px {
  gap: 12px;
}

.gap-8px {
  gap: 8px;
}

.h-200px {
  height: 200px;
}
</style>
