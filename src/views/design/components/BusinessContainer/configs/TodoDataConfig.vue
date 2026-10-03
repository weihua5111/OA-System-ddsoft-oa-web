<script setup lang="ts">
import { computed } from 'vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import StatSourceEditor from './StatSourceEditor.vue';

// 待办数据配置：仅管理「数据源勾选」
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>();

const sources = computed(() => props.modelValue.statSources || []);

function onSources(list: WorkbenchComponentConfig['statSources']) {
  emit('update:modelValue', { ...props.modelValue, statSources: list });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">数据源：</span>
    </div>
    <StatSourceEditor :model-value="sources" @update:modelValue="onSources" />
  </div>
</template>

<style scoped>
.config-panel {
  padding: 8px 0;
}
.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.config-label {
  font-size: 14px;
  color: #666;
  white-space: nowrap;
}
</style>
