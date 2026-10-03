<script setup lang="ts">
import { reactive, watch } from 'vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';

// 纯色横幅配置：仅管理「配色模式 + 自定义颜色」
const props = defineProps<{ modelValue: WorkbenchComponentConfig }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: WorkbenchComponentConfig): void }>();

const form = reactive<{ bannerColorMode: 'theme' | 'custom'; bannerColor: string }>({
  bannerColorMode: props.modelValue.bannerColorMode === 'custom' ? 'custom' : 'theme',
  bannerColor: props.modelValue.bannerColor || '#0E42D2'
});

watch(
  () => [props.modelValue.bannerColorMode, props.modelValue.bannerColor] as const,
  ([mode, color]) => {
    form.bannerColorMode = mode === 'custom' ? 'custom' : 'theme';
    form.bannerColor = color || '#0E42D2';
  }
);

function onModeChange(v: string | number | boolean) {
  form.bannerColorMode = v === 'custom' ? 'custom' : 'theme';
  emitAll();
}

function onColorChange(color: string | null) {
  form.bannerColor = color || '#0E42D2';
  emitAll();
}

function emitAll() {
  emit('update:modelValue', {
    ...props.modelValue,
    bannerColorMode: form.bannerColorMode,
    bannerColor: form.bannerColor
  });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">配色模式：</span>
      <ElRadioGroup :model-value="form.bannerColorMode" @change="onModeChange">
        <ElRadio value="theme">主题色</ElRadio>
        <ElRadio value="custom">自定义</ElRadio>
      </ElRadioGroup>
    </div>
    <div v-if="form.bannerColorMode === 'custom'" class="config-row">
      <span class="config-label">颜色：</span>
      <ElColorPicker :model-value="form.bannerColor" @change="onColorChange" />
      <span class="color-hex">{{ form.bannerColor }}</span>
    </div>
    <p class="config-tip">「主题色」跟随系统主题，「自定义」可在此选择横幅背景色。</p>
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
.color-hex {
  font-size: 13px;
  color: #909399;
}
.config-tip {
  font-size: 12px;
  color: #999;
  margin: 0;
}
</style>
