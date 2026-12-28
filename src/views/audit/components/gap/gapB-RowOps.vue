<script setup lang="ts">
// AUDIT-TOP-TIER 3.0 L2-B：表格行操作组（详情 / 编辑 / 删除二次确认）。
// 页面通过 @detail/@edit/@delete 接入既有数据；删除确认由 gapB-ConfirmButton 承载。
import { NButton } from 'naive-ui';
import GapBConfirmButton from './gapB-ConfirmButton.vue';

withDefaults(
  defineProps<{
    // 各页行类型不同，统一用 any 透传。
    row?: any;
    showDetail?: boolean;
    detailText?: string;
    editText?: string;
    deleteText?: string;
    confirmTitle?: string;
    editDisabled?: boolean;
  }>(),
  {
    row: null,
    showDetail: false,
    detailText: '详情',
    editText: '编辑',
    deleteText: '删除',
    confirmTitle: '确认删除该条记录？删除仅作用于当前页面内存态，刷新后复位。',
    editDisabled: false
  }
);

const emit = defineEmits<{
  (e: 'detail', row: any): void;
  (e: 'edit', row: any): void;
  (e: 'delete', row: any): void;
}>();
</script>

<template>
  <div class="gapb-row-ops">
    <NButton v-if="showDetail" text type="primary" size="tiny" @click="emit('detail', row as Record<string, unknown>)">
      {{ detailText }}
    </NButton>
    <NButton
      text
      type="primary"
      size="tiny"
      :disabled="editDisabled"
      @click="emit('edit', row as Record<string, unknown>)"
    >
      {{ editText }}
    </NButton>
    <GapBConfirmButton
      :text="deleteText"
      size="tiny"
      :title="confirmTitle"
      @confirm="emit('delete', row as Record<string, unknown>)"
    />
  </div>
</template>

<style scoped>
.gapb-row-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
</style>
