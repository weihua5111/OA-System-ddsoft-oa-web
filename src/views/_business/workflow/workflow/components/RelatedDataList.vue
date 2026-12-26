<script setup lang="ts">
/**
 * 相关数据展示组件
 */
import { computed, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NPagination, NSpace, NTag, NText } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';

interface RelatedDataRecord {
  id: string;
  name?: string;
  type?: string;
  procId?: string;
  procName?: string;
  instId?: string;
  instTitle?: string;
  linkUrl?: string;
  createTime?: string;
  createBy?: string;
  [key: string]: any;
}

const props = withDefaults(
  defineProps<{
    data?: RelatedDataRecord[];
    refreshable?: boolean;
    readonly?: boolean;
    loading?: boolean;
    title?: string;
  }>(),
  {
    data: () => [],
    refreshable: true,
    readonly: false,
    loading: false,
    title: '相关数据'
  }
);

const emit = defineEmits<{
  refresh: [];
  click: [record: RelatedDataRecord];
}>();

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [5, 10, 20, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 独立 computed，避免在 ref 初始化器内自引用导致 TS7022/7024
const pageCount = computed(() => Math.ceil(props.data.length / pagination.value.pageSize));

const columns: DataTableColumns<RelatedDataRecord> = [
  { title: '名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '类型', key: 'type', width: 100 },
  { title: '创建时间', key: 'createTime', width: 180 }
];

const paginatedData = computed(() => {
  const start = (pagination.value.page - 1) * pagination.value.pageSize;
  return props.data.slice(start, start + pagination.value.pageSize);
});

function handleRefresh() {
  emit('refresh');
}

function handlePageChange(page: number) {
  pagination.value.page = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
}

function handleRowClick(row: RelatedDataRecord) {
  emit('click', row);
}
</script>

<template>
  <div class="related-data-list">
    <!-- 头部工具栏 -->
    <div class="toolbar">
      <NText strong>{{ title }}</NText>
      <NSpace>
        <NButton v-if="refreshable" size="small" :loading="loading" @click="handleRefresh">
          <template #icon>
            <Icon icon="ion:-reload-outline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
      </NSpace>
    </div>

    <!-- 数据表格 -->
    <template v-if="data && data.length > 0">
      <NDataTable
        :columns="columns"
        :data="paginatedData"
        :loading="loading"
        :pagination="false"
        bordered
        size="small"
        :row-props="(row: RelatedDataRecord) => ({ style: 'cursor: pointer', onClick: () => handleRowClick(row) })"
      />
      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="pagination.pageSizes"
          :page-count="pageCount"
          show-size-picker
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </template>
    <NEmpty v-else description="暂无相关数据" />
  </div>
</template>
