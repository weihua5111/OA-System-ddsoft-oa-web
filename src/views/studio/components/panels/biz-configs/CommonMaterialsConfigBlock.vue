<!--
  2026-10-08 chenweihua
  CommonMaterialsConfigBlock — 常用资料配置
  对齐 design/CommonMaterialsConfig.vue：资料多选 + 默认布局视图（列表/宫格）
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NRadio, NRadioGroup, NSelect } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';
import { DEFAULT_MATERIALS, materialIdsToList, materialOptions } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const ids = ref<number[]>(normalizeIds((props.config as Record<string, unknown>).materials));
const view = computed(() => ((props.config as Record<string, unknown>).materialView as string) || 'list');

function normalizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_MATERIALS];
  const selected = raw.map(Number).filter(n => Number.isFinite(n) && materialOptions.some(o => o.value === n));
  return selected.length ? selected : [...DEFAULT_MATERIALS];
}

watch(
  () => props.config as Record<string, unknown>,
  val => {
    ids.value = normalizeIds(val.materials);
  }
);

function onSelect(values: Array<string | number> | null) {
  const next = (values ?? []).map(Number).filter(n => Number.isFinite(n) && materialOptions.some(o => o.value === n));
  ids.value = next;
  const selected = next.length ? next : [...DEFAULT_MATERIALS];
  emit('commit', { materials: [...selected], list: materialIdsToList([...selected]) });
}

function onView(val: 'list' | 'grid') {
  emit('commit', { materialView: val, view: val });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">常用资料：</span>
      <NSelect
        multiple
        filterable
        :value="ids"
        :options="materialOptions"
        placeholder="选择展示的资料"
        style="min-width: 320px"
        @update:value="onSelect"
      />
    </div>
    <div class="config-row">
      <span class="config-label">默认布局：</span>
      <NRadioGroup :value="view" @update:value="onView">
        <NRadio value="list">列表</NRadio>
        <NRadio value="grid">宫格</NRadio>
      </NRadioGroup>
      <span class="config-hint">设置后生效于工作台预览页面</span>
    </div>
  </div>
</template>

<style scoped>
.config-panel {
  padding: 8px 0;
}
.config-hint {
  font-size: 12px;
  color: #999;
}
</style>
