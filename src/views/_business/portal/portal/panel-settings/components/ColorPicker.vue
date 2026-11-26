<script setup lang="ts">
/**
 * 颜色选择器组件
 * 支持预设颜色和自定义颜色
 */
import { computed, ref } from 'vue';
import { NButton, NColorPicker, NInputNumber, NModal, NSpace, useMessage } from 'naive-ui';
import { $t } from '@/locales';

interface Props {
  show: boolean;
  defaultColor?: string;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  defaultColor: 'rgba(255, 69, 0, 0.68)'
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', color: string): void;
}>();

const message = useMessage();

// 状态
const currentColor = ref(props.defaultColor);

// 预设颜色
const presetColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui
  '#e5c100',
  'rgba(120,180,100,0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)',
  '#1890ff',
  '#52c41a',
  '#faad14',
  '#f5222d',
  '#722ed1',
  '#13c2c2',
  '#eb2f96',
  '#fa8c16',
  '#a0d911',
  '#2f54eb',
  '#fadb14',
  '#fang40'
];

// 方法
function handlePresetClick(color: string) {
  currentColor.value = color;
}

function handleColorChange(color: string) {
  currentColor.value = color;
}

function handleConfirm() {
  if (!currentColor.value) {
    message.warning($t('portal.colorPicker.selectColor'));
    return;
  }
  emit('confirm', currentColor.value);
  emit('update:show', false);
}

function handleCancel() {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="$t('portal.colorPicker.selectColor')"
    style="width: 400px"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <div class="color-picker">
      <!-- 预设颜色 -->
      <div class="preset-section">
        <div class="section-label">{{ $t('portal.colorPicker.presetColors') }}</div>
        <div class="preset-colors">
          <div
            v-for="color in presetColors"
            :key="color"
            class="preset-color"
            :style="{ background: color }"
            :class="{ active: currentColor === color }"
            role="button"
            tabindex="0"
            @click="handlePresetClick(color)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          />
        </div>
      </div>

      <!-- 自定义颜色 -->
      <div class="custom-section">
        <div class="section-label">{{ $t('portal.colorPicker.customColors') }}</div>
        <NColorPicker
          :value="currentColor"
          :show-alpha="true"
          :swatches="presetColors"
          @update:value="handleColorChange"
        />
      </div>

      <!-- 当前颜色预览 -->
      <div class="preview-section">
        <div class="section-label">{{ $t('portal.colorPicker.currentColor') }}</div>
        <div class="preview-row">
          <div class="color-preview" :style="{ background: currentColor }" />
          <span class="color-value">{{ currentColor }}</span>
        </div>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleConfirm">{{ $t('portal.common.ok') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.color-picker {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 10px;
  font-weight: 500;
}

.preset-colors {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 8px;
}

.preset-color {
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

.preset-color:hover {
  transform: scale(1.1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.preset-color.active {
  border-color: #333;
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 4px #0088fe;
}

.preview-section {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 12px;
}

.preview-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.color-preview {
  width: 60px;
  height: 32px;
  border-radius: 4px;
  border: 1px solid var(--line-color);
}

.color-value {
  font-size: 13px;
  color: var(--text-1);
  font-family: var(--font-mono);
}
</style>
