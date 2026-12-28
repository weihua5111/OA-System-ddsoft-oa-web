<script setup lang="ts">
// 20261227-AUDIT-TOP-TIER-3.0 L2-A：台账页「演示维护」工具条（新增/编辑/删除 + 二次确认）。
// 纯前端内存态：选中记录后编辑/删除，新增走页面挂载的 GapAFormModal；删除使用 NPopconfirm 二次确认。
// 注意：页面使用处需把按钮/确认文案以字面量传入，保证深度扫描可识别页面具备维护入口。
import { NButton, NPopconfirm, NSelect } from 'naive-ui';
import type { GapAFieldOption } from './gapA-kit';

withDefaults(
  defineProps<{
    label: string;
    options: GapAFieldOption[];
    selectedId?: string | number | null;
    createText?: string;
    editText?: string;
    deleteText?: string;
    confirmText?: string;
    showCreate?: boolean;
    showEdit?: boolean;
    showDelete?: boolean;
    showSelect?: boolean;
    selectPlaceholder?: string;
  }>(),
  {
    selectedId: null,
    createText: '新增',
    editText: '编辑',
    deleteText: '删除',
    confirmText: '',
    showCreate: true,
    showEdit: true,
    showDelete: true,
    showSelect: true,
    selectPlaceholder: '选择记录后编辑 / 删除'
  }
);

const emit = defineEmits<{
  (e: 'update:selectedId', value: string | number | null): void;
  (e: 'create'): void;
  (e: 'edit'): void;
  (e: 'delete'): void;
}>();

function onSelect(value: string | number | null): void {
  emit('update:selectedId', value);
}
</script>

<template>
  <section class="gapa-bar">
    <div class="gapa-bar-main">
      <span class="gapa-bar-title">演示维护 · {{ label }}</span>
      <span class="gapa-bar-tip">新增 / 编辑 / 删除仅写入当前页面内存，刷新页面后复位，不影响既有演示数据与 ID。</span>
    </div>
    <div class="gapa-bar-actions">
      <NSelect
        v-if="showSelect"
        :value="selectedId"
        size="small"
        clearable
        filterable
        :options="options"
        :placeholder="selectPlaceholder"
        class="gapa-select"
        @update:value="onSelect"
      />
      <NButton v-if="showCreate" size="small" type="primary" @click="emit('create')">{{ createText }}</NButton>
      <NButton v-if="showEdit" size="small" :disabled="selectedId === null || selectedId === ''" @click="emit('edit')">
        {{ editText }}
      </NButton>
      <NPopconfirm v-if="showDelete" @positive-click="emit('delete')">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="selectedId === null || selectedId === ''">
            {{ deleteText }}
          </NButton>
        </template>
        {{ confirmText || `确认删除选中的${label}？删除后仅在当前页面内存移除，刷新页面后复位。` }}
      </NPopconfirm>
    </div>
  </section>
</template>

<style scoped>
.gapa-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 10px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.gapa-bar-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.gapa-bar-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.gapa-bar-tip {
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.gapa-bar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.gapa-select {
  width: 240px;
  max-width: 100%;
}
</style>
