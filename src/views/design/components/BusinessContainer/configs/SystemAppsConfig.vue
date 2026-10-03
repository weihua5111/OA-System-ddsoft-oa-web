<script setup lang="ts">
import { ref, watch } from 'vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { categoryOptions } from '../workbenchShared';

// 系统应用配置：仅管理「应用分类多选」（空数组=全部分类）
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>();

const appCategoryIds = ref<number[]>(props.modelValue.appCategoryIds?.length ? props.modelValue.appCategoryIds : []);

watch(
  () => props.modelValue.appCategoryIds,
  v => {
    appCategoryIds.value = v?.length ? [...v] : [];
  }
);

function emitAll() {
  emit('update:modelValue', { ...props.modelValue, appCategoryIds: [...appCategoryIds.value] });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">系统应用分类：</span>
      <ElSelect
        v-model="appCategoryIds"
        multiple
        filterable
        clearable
        placeholder="不选则展示全部分类"
        style="min-width: 320px"
        @change="emitAll"
      >
        <ElOption v-for="opt in categoryOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </ElSelect>
    </div>
    <p class="config-tip">勾选后仅展示所选分类下的应用；清空选择则展示全部分类。</p>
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
