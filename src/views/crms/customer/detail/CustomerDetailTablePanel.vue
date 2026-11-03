<script setup lang="ts">
/**
 * 客户详情 · 记录页签的表格骨架（标题行 + 筛选行 + 工具栏 + 表格 + 底栏）
 *
 * 20261029-chenweihua：原型的八个记录页签是同一套骨架 ——
 * 「📋 标题 + 右侧工具栏按钮」在上，表格在中，「全选 / 反选 + 分页器」在下。
 * 各写一遍骨架，漏一个按钮的位置就会在页签之间对不上，
 * 所以把骨架收进这一个组件，页签只提供列与数据。
 *
 * 20261029-chenweihua：分页走服务端（remote）——
 * 一个客户的记录可能有几百条，前端分页会让「共 N 条」与实际能翻到的条数对不上。
 */
import { computed } from 'vue';
import { NDataTable } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { crmScrollX } from '@/views/crms/utils/column';

interface Props {
  /** 页签小标题（原型每张表左上都有一行标题） */
  title: string;
  /** 表格列 */
  columns: DataTableColumns<any>;
  /** 表格数据（当前页） */
  data: any[];
  /** 加载中 */
  loading?: boolean;
  /** 底栏是否给「全选 / 反选」（原型的任务记录与跟进记录没有勾选列） */
  showSelect?: boolean;
  /** 当前页码 */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 总条数 */
  total: number;
  /** 已勾选的主键 */
  checkedRowKeys: string[];
  /** 行主键 */
  rowKey?: (row: any) => string;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  showSelect: true,
  rowKey: (row: any) => String(row?.id ?? '')
});

const emit = defineEmits<{
  'update:checkedRowKeys': [keys: string[]];
  'update:page': [value: number];
  'update:pageSize': [value: number];
  selectAll: [];
  invert: [];
}>();

/** 原型有勾选列的页签，表格第一列是复选框 */
const tableColumns = computed<DataTableColumns<any>>(() => {
  if (!props.showSelect) return props.columns;
  return [{ type: 'selection' }, ...props.columns];
});

/** 勾选状态变化 */
function handleCheckedChange(keys: Array<string | number>): void {
  emit(
    'update:checkedRowKeys',
    keys.map(item => String(item))
  );
}
</script>

<template>
  <div class="crm-customer-detail-panel">
    <div class="crm-customer-detail-panel__bar">
      <span class="crm-customer-detail-panel__title">
        <span class="crm-customer-detail-panel__flag" />
        {{ props.title }}
      </span>
      <NSpace :size="8" align="center" :wrap="true">
        <slot name="toolbar" />
      </NSpace>
    </div>

    <!-- 原型的筛选行在标题行下方、右对齐 -->
    <div v-if="$slots.filters" class="crm-customer-detail-panel__filters">
      <slot name="filters" />
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="tableColumns"
      :data="props.data"
      :loading="props.loading"
      :pagination="false"
      :row-key="props.rowKey"
      :scroll-x="crmScrollX(tableColumns)"
      remote
      :checked-row-keys="props.checkedRowKeys"
      @update:checked-row-keys="handleCheckedChange"
    />

    <CrmListFooter
      :page="props.page"
      :page-size="props.pageSize"
      :item-count="props.total"
      :selected-count="props.checkedRowKeys.length"
      :show-select="props.showSelect"
      @select-all="emit('selectAll')"
      @invert="emit('invert')"
      @update:page="v => emit('update:page', v)"
      @update:page-size="v => emit('update:pageSize', v)"
    >
      <template #actions>
        <slot name="footer-actions" />
      </template>
    </CrmListFooter>
  </div>
</template>

<style scoped>
.crm-customer-detail-panel__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-customer-detail-panel__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}

.crm-customer-detail-panel__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-customer-detail-panel__filters {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
</style>
