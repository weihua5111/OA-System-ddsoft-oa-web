<script setup lang="ts">
import { ref, watch } from 'vue';
import { NColorPicker, NDivider, NIcon, NPopover, NSpace, NText } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  predefineColors: () => [
    '#ff4d4f',
    '#fa8c16',
    '#fadb14',
    '#52c41a',
    '#1890ff',
    '#722ed1',
    '#eb2f96',
    '#000000',
    '#ffffff',
    '#f0f0f0',
    '#d9d9d9',
    '#8c8c8c'
  ]
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

defineOptions({
  name: 'ColorPicker'
});

interface Props {
  modelValue?: string;
  predefineColors?: string[];
}

const currentColor = ref(props.modelValue || '');

watch(
  () => props.modelValue,
  val => {
    currentColor.value = val || '';
  }
);

function handleColorSelect(color: string) {
  currentColor.value = color;
  emit('update:modelValue', color);
}

function handleColorChange(value: string) {
  currentColor.value = value;
  emit('update:modelValue', value);
}
</script>

<template>
  <div class="color-picker-wrapper">
    <NPopover trigger="click" placement="bottom-start" :width="280">
      <template #trigger>
        <div class="color-trigger" :style="{ backgroundColor: modelValue || '#ffffff' }">
          <span class="color-value">{{ modelValue || '选择颜色' }}</span>
          <NIcon aria-hidden="true"><ColorPaletteIcon /></NIcon>
        </div>
      </template>
      <div class="color-picker-content">
        <NSpace vertical>
          <NText depth="3" style="font-size: 12px">预设颜色</NText>
          <div class="predefine-colors">
            <div
              v-for="color in predefineColors"
              :key="color"
              class="color-swatch"
              :style="{ backgroundColor: color }"
              :class="{ active: modelValue === color }"
              role="button"
              tabindex="0"
              @click="handleColorSelect(color)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            />
          </div>
          <NDivider style="margin: 8px 0" />
          <NText depth="3" style="font-size: 12px">自定义颜色</NText>
          <NColorPicker :value="modelValue" :show-alpha="false" :modes="['hex']" @update:value="handleColorChange" />
        </NSpace>
      </div>
    </NPopover>
  </div>
</template>

<style scoped>
.color-picker-wrapper {
  display: inline-block;
}

.color-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  cursor: pointer;
  min-width: 100px;
  transition: border-color 0.2s;
}

.color-trigger:hover {
  border-color: rgb(var(--primary-color));
}

.color-value {
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
}

.color-picker-content {
  padding: 12px;
}

.predefine-colors {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.color-swatch {
  width: 32px;
  height: 32px;
  border-radius: 4px;
  cursor: pointer;
  border: 2px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.color-swatch:hover {
  transform: scale(1.1);
}

.color-swatch.active {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}
</style>
