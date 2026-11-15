<script setup lang="ts">
/**
 * 流程应用表格组件
 * 功能：展示流程相关字段信息
 */
import { defineOptions } from 'vue';
import { computed } from 'vue';
import { NGi, NGrid } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {
  rows: () => [
    { label: '工作名称', value: '流程申请工作' },
    { label: '申请人', value: '张三' },
    { label: '申请部门', value: '技术部' },
    { label: '申请时间', value: '2026-04-03' },
    { label: '工作状态', value: '办理中' },
    { label: '当前步骤', value: '部门审批' }
  ],
  columns: 2,
  title: '工作信息'
});

defineOptions({ name: 'ProcessAppTable' });

interface TableRow {
  label: string;
  value: string;
}

interface Props {
  /** 表格数据 */
  rows?: TableRow[];
  /** 列数：2 或 3 */
  columns?: number;
  /** 标题 */
  title?: string;
}

// 计算列宽
const colSpan = computed(() => {
  return props.columns === 3 ? 8 : 12;
});
</script>

<template>
  <div class="process-table">
    <div class="table-header">
      <Icon icon="material-symbols:info-outline" class="header-icon" aria-hidden="true" />
      <span class="header-title">{{ title }}</span>
    </div>

    <div class="table-body">
      <NGrid :cols="columns" :x-gap="0" :y-gap="0">
        <NGi v-for="(row, index) in rows" :key="index">
          <div class="table-row">
            <div class="row-label">{{ row.label }}</div>
            <div class="row-value">{{ row.value }}</div>
          </div>
        </NGi>
      </NGrid>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.process-table {
  width: 100%;
  border: 1px solid var(--line-color);
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
}

.table-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: #f8f9fb;
  border-bottom: 1px solid var(--line-color);

  .header-icon {
    font-size: 18px;
    color: rgb(var(--primary-color));
  }

  .header-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-1);
  }
}

.table-body {
  :deep(.n-grid) {
    border-left: 1px solid var(--line-color);
    border-top: 1px solid var(--line-color);
  }

  :deep(.n-gi) {
    padding: 0;
  }
}

.table-row {
  display: flex;
  border-right: 1px solid var(--line-color);
  border-bottom: 1px solid var(--line-color);
  min-height: 42px;
}

.row-label {
  width: 140px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 12px;
  background: #f8f9fb;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  text-align: center;
  border-right: 1px solid var(--line-color);
}

.row-value {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 10px 16px;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
