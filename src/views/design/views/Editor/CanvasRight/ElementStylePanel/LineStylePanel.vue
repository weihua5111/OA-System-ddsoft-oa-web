<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import type { Polyline } from '@/views/design/extension/object/Polyline';
import { LineElement } from '@/views/design/types/canvas';
import type { LinePoint } from '@/views/design/types/elements';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementShadow from '../Components/ElementShadow.vue';

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject } = storeToRefs(mainStore);
const [canvas] = useCanvas();
const handleElement = computed(() => canvasObject.value as Polyline);
const hasShadow = computed(() => Boolean(handleElement.value.shadow));
const lineStyle = ref<number>(handleElement.value.strokeDashArray ? 1 : 0);

const updateStrokeColor = (color: string) => {
  if (!handleElement.value) return;
  handleElement.value.stroke = color;
  updateTemplateElement({ stroke: color });
};

const changeLineStyle = () => {
  if (!handleElement.value) return;
  const strokeDashArray = lineStyle.value === 1 ? [6, 6] : null;
  handleElement.value.set({ strokeDashArray });
  updateTemplateElement({ strokeDashArray });
};

const changeLineMode = (value: LinePoint, mode: 'start' | 'end') => {
  handleElement.value.setLineMode(value, mode);
  let options: Record<string, any> = { startStyle: value };
  if (mode === 'end') {
    options = { endStyle: value };
  }
  updateTemplateElement(options);
};

const updateTemplateElement = (options: Record<string, any>) => {
  canvas.renderAll();
  templatesStore.modifedElement(handleElement.value, options);
};
</script>

<template>
  <div class="line-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <div class="row">
      <!-- 2026-10-03 chenweihua：外观tab精致化 - 属性标签统一 12px/500/深色 -->
      <div class="label" style="flex: 2">线条样式:</div>
      <ElSelect v-model="lineStyle" style="flex: 3" @change="changeLineStyle">
        <ElOption :value="0" label="实线"></ElOption>
        <ElOption :value="1" label="虚线"></ElOption>
      </ElSelect>
    </div>
    <div class="row">
      <div class="label" style="flex: 2">线条颜色:</div>
      <ElPopover trigger="click" width="265">
        <template #reference>
          <ColorButton :color="handleElement.stroke" style="flex: 3" />
        </template>
        <ColorPicker
          :model-value="handleElement.stroke"
          @update:modelValue="(color: string) => updateStrokeColor(color)"
        />
      </ElPopover>
    </div>
    <div class="row">
      <div class="label" style="flex: 2">线条宽度:</div>
      <ElInputNumber
        v-model="handleElement.strokeWidth"
        :min="1"
        style="flex: 3"
        @change="updateTemplateElement"
      ></ElInputNumber>
    </div>

    <div class="row">
      <div class="label" style="flex: 2">起点样式:</div>
      <ElSelect
        v-model="handleElement.startStyle"
        style="flex: 3"
        @change="(value: LinePoint) => changeLineMode(value, 'start')"
      >
        <ElOption value="" label="无"></ElOption>
        <ElOption value="arrow" label="箭头"></ElOption>
        <ElOption value="dot" label="圆点"></ElOption>
      </ElSelect>
    </div>
    <div class="row">
      <div class="label" style="flex: 2">终点样式:</div>
      <ElSelect
        v-model="handleElement.endStyle"
        style="flex: 3"
        @change="(value: LinePoint) => changeLineMode(value, 'end')"
      >
        <ElOption value="" label="无"></ElOption>
        <ElOption value="arrow" label="箭头"></ElOption>
        <ElOption value="dot" label="圆点"></ElOption>
      </ElSelect>
    </div>

    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 线条面板统一紧凑布局与精致细节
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
.line-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 !important;

  .line-wrapper {
    margin-left: 8px;
  }
}
.line-wrapper {
  overflow: visible;
}
.line-btn-icon {
  width: 30px;
  font-size: 12px;
  margin-top: 2px;
  color: #bfbfbf;
}
.preset-point-style {
  padding: 0 10px;

  & + .preset-point-style {
    margin-top: 10px;
  }
}
</style>
