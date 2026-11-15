<script setup lang="ts">
/**
 * 批量操作组件
 *
 * 提供合同的批量操作功能
 */
import { NButton, NIcon, NPopconfirm, NSpace, useMessage } from 'naive-ui';
// 2026-11-04 chenweihua：图标组件未引入会导致 NIcon 渲染空 <i>，这里补上取消/删除图标
import { CloseOutline, TrashOutline } from '@vicons/ionicons5';
import type { ContractDetail } from '../../types';

interface Props {
  /** 已选择的合同列表 */
  selectedRows: ContractDetail[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'batch-delete'): void;
  (e: 'batch-export'): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

/** 批量删除 */
function handleBatchDelete() {
  emit('batch-delete');
}

/** 批量导出 */
function handleBatchExport() {
  emit('batch-export');
  message.success(`已选择 ${props.selectedRows.length} 条合同数据`);
}

/** 取消选择 */
function handleCancel() {
  emit('cancel');
}
</script>

<template>
  <div class="batch-actions">
    <div class="batch-info">
      <span>
        已选择
        <strong>{{ selectedRows.length }}</strong>
        项
      </span>
    </div>
    <NSpace>
      <NButton size="small" @click="handleCancel">
        <template #icon>
          <NIcon :component="CloseOutline" aria-hidden="true" />
        </template>
        取消
      </NButton>
      <NButton size="small" type="info" @click="handleBatchExport">批量导出</NButton>
      <NPopconfirm @positive-click="handleBatchDelete">
        <template #trigger>
          <NButton size="small" type="error">
            <template #icon>
              <NIcon :component="TrashOutline" aria-hidden="true" />
            </template>
            批量删除
          </NButton>
        </template>
        确定要删除选中的 {{ selectedRows.length }} 个合同吗？
      </NPopconfirm>
    </NSpace>
  </div>
</template>

<style scoped>
.batch-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--primary-color) / 0.06);
  border: 1px solid #91d5ff;
  border-radius: 8px;
  margin-bottom: 16px;
}

.batch-info {
  font-size: 14px;
  color: rgb(var(--primary-color));
}

.batch-info strong {
  font-weight: 600;
}
</style>
