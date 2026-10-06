<!--
  2026-10-06 chenweihua
  SystemAppsConfigBlock — 系统应用设置块
  对齐 design/SystemAppsConfig.vue：应用分类多选（空 = 全部）。
  契约键 appCategoryIds（后端复用）；同时映射为 viewer 消费的 categories 分类列表。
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
  <div class="bcfg-field">
    <label class="bcfg-label">展示分类（全不选 = 全部）</label>
    <div class="bcfg-check-group">
      <label v-for="opt in categoryOptions" :key="opt.value" class="bcfg-check">
        <input
          type="checkbox"
          :checked="ids.includes(opt.value)"
          @change="onToggle(opt.value, ($event.target as HTMLInputElement).checked)"
        />
        <span>{{ opt.label }}</span>
      </label>
    </div>
    <p class="bcfg-hint">勾选后仅展示勾选分类下的应用；清空全部则展示所有分类。</p>
  </div>
</template>

<style scoped>
.bcfg-check-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
}
</style>
