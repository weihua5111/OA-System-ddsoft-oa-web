<script setup lang="ts">
import { ref, watch } from 'vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { DEFAULT_MATERIALS, materialOptions } from '../workbenchShared';

// 常用资料配置：管理「资料多选 + 默认布局视图（列表/宫格）」
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>();

const materials = ref<number[]>(
  props.modelValue.materials?.length ? props.modelValue.materials : [...DEFAULT_MATERIALS]
);
const materialView = ref<'list' | 'grid'>(props.modelValue.materialView === 'grid' ? 'grid' : 'list');

watch(
  () => [props.modelValue.materials, props.modelValue.materialView] as const,
  ([mat, view]) => {
    materials.value = mat?.length ? [...mat] : [...DEFAULT_MATERIALS];
    materialView.value = view === 'grid' ? 'grid' : 'list';
  }
);

function onViewChange(v: string | number | boolean) {
  materialView.value = v === 'grid' ? 'grid' : 'list';
  emitAll();
}

function emitAll() {
  emit('update:modelValue', {
    ...props.modelValue,
    materials: [...materials.value],
    materialView: materialView.value
  });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">常用资料：</span>
      <ElSelect
        v-model="materials"
        multiple
        filterable
        placeholder="选择展示的资料"
        style="min-width: 320px"
        @change="emitAll"
      >
        <ElOption v-for="opt in materialOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </ElSelect>
    </div>
    <div class="config-row">
      <span class="config-label">默认布局：</span>
      <ElRadioGroup :model-value="materialView" @change="onViewChange">
        <ElRadio value="list">列表</ElRadio>
        <ElRadio value="grid">宫格</ElRadio>
      </ElRadioGroup>
      <span class="config-hint">设置后生效于工作台预览页面</span>
    </div>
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
.config-hint {
  font-size: 12px;
  color: #999;
}
</style>
