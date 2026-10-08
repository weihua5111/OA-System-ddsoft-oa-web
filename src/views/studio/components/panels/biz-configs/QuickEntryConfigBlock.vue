<!--
  2026-10-08 chenweihua
  QuickEntryConfigBlock — 快捷入口配置
  对齐 design/QuickEntryConfig.vue：常用应用多选（默认全选，清空回退全选）
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { DEFAULT_QUICK_APPS, quickAppOptions, quickAppsToAppList } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const ids = ref<number[]>([]);

function normalizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_QUICK_APPS];
  const selected = raw.map(Number).filter(n => Number.isFinite(n) && quickAppOptions.some(o => o.value === n));
  return selected.length ? selected : [...DEFAULT_QUICK_APPS];
}

watch(
  () => props.config as Record<string, unknown>,
  val => {
    ids.value = normalizeIds(val.quickApps);
  },
  { immediate: true }
);

function onToggle(id: number, checked: boolean) {
  const next = checked ? [...ids.value, id] : ids.value.filter(v => v !== id);
  ids.value = next;
  const selected = next.length ? next : [...DEFAULT_QUICK_APPS];
  emit('commit', { quickApps: [...selected], appList: quickAppsToAppList([...selected]) });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">常用应用：</span>
      <div style="display: flex; flex-wrap: wrap; gap: 8px 16px; flex: 1">
        <NCheckbox
          v-for="opt in quickAppOptions"
          :key="opt.value"
          :checked="ids.includes(opt.value)"
          @update:checked="onToggle(opt.value, $event)"
        >
          {{ opt.label }}
        </NCheckbox>
      </div>
    </div>
    <p class="config-tip">勾选的应用将显示在「常用入口」卡片中，可多选、无需全选。</p>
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
