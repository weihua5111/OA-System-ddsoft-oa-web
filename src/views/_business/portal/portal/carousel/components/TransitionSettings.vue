<script setup lang="ts">
/**
 * 过渡设置组件
 * 自动播放、时间、速度配置
 */
import { NInputNumber, NSpace, NSwitch } from 'naive-ui';
import { $t } from '@/locales';
import type { PlaySettings } from './carouselTypes';

const props = defineProps<{
  modelValue: PlaySettings;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: PlaySettings): void;
}>();

const localValue = computed({
  get: () => props.modelValue,
  set: val => emit('update:modelValue', val)
});

function updateAutoPlay(value: boolean) {
  emit('update:modelValue', { ...props.modelValue, autoPlay: value });
}

function updateDisplayTime(value: number | null) {
  if (value !== null) {
    emit('update:modelValue', { ...props.modelValue, displayTime: value });
  }
}

function updateTransitionSpeed(value: number | null) {
  if (value !== null) {
    emit('update:modelValue', { ...props.modelValue, transitionSpeed: value });
  }
}
</script>

<template>
  <div class="transition-settings">
    <NSpace vertical :size="12">
      <div class="setting-item">
        <span class="setting-label">{{ $t('portal.carousel.autoPlay') }}</span>
        <NSwitch :value="localValue.autoPlay" @update:value="updateAutoPlay" />
      </div>

      <div class="setting-item">
        <span class="setting-label">{{ $t('portal.carousel.displayTime') }}</span>
        <NInputNumber
          :value="localValue.displayTime"
          :min="1"
          :max="10"
          :step="0.5"
          :precision="1"
          size="small"
          style="width: 120px"
          @update:value="updateDisplayTime"
        />
      </div>

      <div class="setting-item">
        <span class="setting-label">{{ $t('portal.carousel.transitionSpeed') }}</span>
        <NInputNumber
          :value="localValue.transitionSpeed"
          :min="0.3"
          :max="3"
          :step="0.1"
          :precision="1"
          size="small"
          style="width: 120px"
          @update:value="updateTransitionSpeed"
        />
      </div>
    </NSpace>
  </div>
</template>

<style scoped>
.transition-settings {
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
