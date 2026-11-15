<script setup lang="ts">
/**
 * 链接设置组件
 * 打开方式选择
 */
import { NSelect } from 'naive-ui';
import { $t } from '@/locales';
import { OPEN_MODE_OPTIONS } from './carouselTypes';

const props = defineProps<{
  modelValue: 'current' | 'new';
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: 'current' | 'new'): void;
}>();

function updateOpenMode(value: 'current' | 'new') {
  emit('update:modelValue', value);
}
</script>

<template>
  <div class="link-settings">
    <div class="setting-item">
      <span class="setting-label">{{ $t('portal.carousel.openModeLabel') }}</span>
      <NSelect
        :value="modelValue"
        :options="OPEN_MODE_OPTIONS"
        size="small"
        style="width: 140px"
        @update:value="updateOpenMode"
      />
    </div>
  </div>
</template>

<style scoped>
.link-settings {
  width: 100%;
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0;
}

.setting-label {
  font-size: 14px;
  color: var(--text-2);
}
</style>
