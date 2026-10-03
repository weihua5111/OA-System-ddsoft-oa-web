<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import type { CanvasElement } from '@/views/design/types/canvas';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(useMainStore());
const outlineStyle = ref(0);
const handleElement = computed(() => canvasObject.value as CanvasElement);
const hasOutline = computed(() => {
  if (!handleElement.value) return false;
  return Boolean(handleElement.value.stroke);
});
const openOutline = ref(hasOutline.value);

// 20260109-陈伟华-触发object:modified事件，保存到后台
const fireModifiedEvent = () => {
  if (handleElement.value && canvas) {
    canvas.fire('object:modified', { target: handleElement.value });
  }
};

const toggleOutline = () => {
  if (!handleElement.value) return;
  if (openOutline.value) {
    handleElement.value.stroke = '#555';
    handleElement.value.strokeWidth = 1;
  } else {
    handleElement.value.stroke = '';
  }
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const changeOutlineStyle = () => {
  if (!handleElement.value) return;
  handleElement.value.strokeDashArray = null;
  if (outlineStyle.value === 1) {
    handleElement.value.strokeDashArray = [6, 6];
  }
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const updateOutlineColor = (color: string) => {
  handleElement.value.stroke = color;
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};
</script>

<template>
  <div class="element-outline">
    <div class="row">
      <div class="label" style="flex: 2">
        <b>{{ $t('style.enableBorder') }}</b>
      </div>
      <div class="switch-wrapper" style="flex: 3">
        <ElSwitch v-model="openOutline" @change="toggleOutline"></ElSwitch>
      </div>
    </div>
    <template v-if="openOutline">
      <div class="row">
        <div class="label" style="flex: 2">{{ $t('style.borderStyle') }}</div>
        <ElSelect v-model="outlineStyle" style="flex: 3" @change="changeOutlineStyle">
          <ElOption :value="0" :label="$t('style.solidBorder')"></ElOption>
          <ElOption :value="1" :label="$t('style.dashedBorder')"></ElOption>
        </ElSelect>
      </div>
      <div class="row">
        <div class="label" style="flex: 2">{{ $t('style.borderColor') }}</div>
        <ElPopover trigger="click" width="265">
          <template #reference>
            <ColorButton :color="handleElement.stroke" style="flex: 3" />
          </template>
          <ColorPicker
            :model-value="handleElement.stroke"
            @update:modelValue="(color: string) => updateOutlineColor(color)"
          />
        </ElPopover>
      </div>
      <div class="row">
        <div class="label" style="flex: 2">{{ $t('style.borderThickness') }}</div>
        <ElInputNumber v-model="handleElement.strokeWidth" style="flex: 3" @change="changeOutlineStyle"></ElInputNumber>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 描边组件统一紧凑布局与标签样式
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.label {
  font-size: 12px;
  color: $textPrimary;
  font-weight: 500;
}
.switch-wrapper {
  text-align: right;
}
</style>
