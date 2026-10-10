<!--
  2026-10-08 chenweihua
  DynamicDataConfigBlock — 动态数据源配置
  对齐 design/DynamicDataConfig.vue：数据源勾选（复用 StatSourceEditorBlock）
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { DEFAULT_STAT_SOURCES, type StatSourceLike } from './workbenchOptions';
import StatSourceEditorBlock from './StatSourceEditorBlock.vue';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

function normalize(raw: unknown): StatSourceLike[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_STAT_SOURCES;
  return raw.map(s => ({
    id: String((s as StatSourceLike)?.id ?? ''),
    name: String((s as StatSourceLike)?.name ?? ''),
    enabled: (s as StatSourceLike)?.enabled !== false
  }));
}

const sources = ref<StatSourceLike[]>(normalize((props.config as Record<string, unknown>).statSources));

watch(
  () => props.config as Record<string, unknown>,
  val => {
    sources.value = normalize(val.statSources);
  }
);

function onSources(next: StatSourceLike[]) {
  sources.value = next;
  emit('commit', { statSources: next });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">数据源：</span>
    </div>
    <StatSourceEditorBlock :model-value="sources" @update:model-value="onSources" />
  </div>
</template>

<style scoped>
/* 布局统一走全局 config-block.css（两列网格），本处不覆盖 .config-panel。 */
</style>
