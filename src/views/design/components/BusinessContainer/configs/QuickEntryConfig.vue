<script setup lang="ts">
import { ref, watch } from 'vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { DEFAULT_QUICK_APPS, quickAppOptions } from '../workbenchShared';

// 常用入口配置：仅管理「常用应用多选」
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>();

const quickApps = ref<number[]>(
  props.modelValue.quickApps?.length ? props.modelValue.quickApps : [...DEFAULT_QUICK_APPS]
);

watch(
  () => props.modelValue.quickApps,
  v => {
    quickApps.value = v?.length ? [...v] : [...DEFAULT_QUICK_APPS];
  }
);

function emitAll() {
  emit('update:modelValue', { ...props.modelValue, quickApps: [...quickApps.value] });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">常用应用：</span>
      <ElSelect
        v-model="quickApps"
        multiple
        filterable
        placeholder="选择展示的快捷应用"
        style="min-width: 320px"
        @change="emitAll"
      >
        <ElOption v-for="opt in quickAppOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </ElSelect>
    </div>
    <p class="config-tip">勾选的应用将显示在「常用入口」卡片中，可多选、无需全选。</p>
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
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.config-label {
  font-size: 14px;
  color: #666;
  white-space: nowrap;
}
.config-tip {
  font-size: 12px;
  color: #999;
  margin: 0;
}
</style>
