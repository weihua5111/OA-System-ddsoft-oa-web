<!--
  2026-10-06 chenweihua
  QuickEntryConfigBlock — 快捷入口设置块
  对齐 design/QuickEntryConfig.vue：常用应用多选（默认全选，清空回退全选）。
  契约键 quickApps（后端复用）；同时映射为 viewer 消费的 appList 应用列表。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { DEFAULT_QUICK_APPS, quickAppOptions, quickAppsToAppList } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const ids = ref<number[]>([]);

/** 与 design 一致：空/非法回退默认全选 */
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
  // 与 design 语义一致：全部取消视为未配置，回退默认全选
  const selected = next.length ? next : [...DEFAULT_QUICK_APPS];
  emit('commit', { quickApps: [...selected], appList: quickAppsToAppList([...selected]) });
}
</script>

<template>
  <div class="bcfg-field">
    <label class="bcfg-label">展示应用（默认全选）</label>
    <div class="bcfg-check-group">
      <label v-for="opt in quickAppOptions" :key="opt.value" class="bcfg-check">
        <input
          type="checkbox"
          :checked="ids.includes(opt.value)"
          @change="onToggle(opt.value, ($event.target as HTMLInputElement).checked)"
        />
        <span>{{ opt.label }}</span>
      </label>
    </div>
    <p class="bcfg-hint">勾选后仅展示所选应用入口；全部取消时回退为默认全选。</p>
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
