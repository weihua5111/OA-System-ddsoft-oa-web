<!--
  2026-10-08 chenweihua
  SystemAppsConfigBlock — 系统应用配置
  对齐 design/SystemAppsConfig.vue：应用分类多选（空 = 全部）
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { categoryIdsToCategories, categoryOptions } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const ids = ref<number[]>([]);

function normalizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(Number).filter(n => Number.isFinite(n));
}

watch(
  () => props.config as Record<string, unknown>,
  val => {
    ids.value = normalizeIds(val.appCategoryIds);
  },
  { immediate: true }
);

function onToggle(id: number, checked: boolean) {
  const next = checked ? [...ids.value, id] : ids.value.filter(v => v !== id);
  ids.value = next;
  emit('commit', { appCategoryIds: [...next], categories: categoryIdsToCategories([...next]) });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">系统应用分类：</span>
      <div style="display: flex; flex-wrap: wrap; gap: 8px 16px; flex: 1">
        <NCheckbox
          v-for="opt in categoryOptions"
          :key="opt.value"
          :checked="ids.includes(opt.value)"
          @update:checked="onToggle(opt.value, $event)"
        >
          {{ opt.label }}
        </NCheckbox>
      </div>
    </div>
    <p class="config-tip">勾选后仅展示所选分类下的应用；清空选择则展示全部分类。</p>
  </div>
</template>

<style scoped>
.config-panel {
  padding: 8px 0;
}
.config-tip {
  font-size: 12px;
  color: #999;
  margin: 0;
}
</style>
