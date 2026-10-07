<!--
  2026-10-06 chenweihua
  DynamicDataConfigBlock — 动态数据设置块
  对齐 design/DynamicDataConfig.vue：仅管理「数据源勾选」（复用 StatSourceEditorBlock）。
  持久化契约键 statSources（后端复用）。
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

// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 配置面板初始快照，后续通过 watch 同步 props 变更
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
  <StatSourceEditorBlock :model-value="sources" @update:model-value="onSources" />
</template>
