<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import type { TextboxElement } from '@/views/design/types/canvas';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const props = defineProps({
  hasStroke: {
    type: Boolean,
    required: true
  }
});

const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(useMainStore());

const handleElement = computed(() => canvasObject.value as TextboxElement);
const openStroke = ref(props.hasStroke);

// 20260109-陈伟华-触发object:modified事件，保存到后台
const fireModifiedEvent = () => {
  if (handleElement.value && canvas) {
    canvas.fire('object:modified', { target: handleElement.value });
  }
};

const updateStrokeColor = (stroke: string) => {
  if (!handleElement.value) return;
  handleElement.value.set({ stroke });
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const updateStrokeWidth = (strokeWidth: number) => {
  if (!handleElement.value) return;
  handleElement.value.set({ strokeWidth });
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const updateStrokeLineCap = (strokeLineCap: string) => {
  if (!handleElement.value) return;
  handleElement.value.set({ strokeLineCap });
  updateStrokeWidth(handleElement.value.strokeWidth - 1);
  updateStrokeWidth(handleElement.value.strokeWidth + 1);
};

const updateStrokeLineJoin = (strokeLineJoin: string) => {
  if (!handleElement.value) return;
  handleElement.value.set({ strokeLineJoin });
  updateStrokeWidth(handleElement.value.strokeWidth - 1);
  updateStrokeWidth(handleElement.value.strokeWidth + 1);
};

const toggleStroke = () => {
  if (!handleElement.value) return;
  const stroke = openStroke.value ? (!handleElement.value.stroke ? '#000' : '') : '';
  const strokeWidth = openStroke.value ? (!handleElement.value.stroke ? 1 : 0) : 0;
  const paintFirst = openStroke.value ? 'stroke' : 'fill';
  handleElement.value.set({ stroke, strokeWidth, paintFirst });
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};
</script>

<template>
  <div class="element-shadow">
    <div class="row">
      <div class="stroke-name">
        <b>{{ $t('style.enableStroke') }}:</b>
      </div>
      <div class="stroke-option switch-wrapper">
        <ElSwitch v-model="openStroke" @change="toggleStroke()"></ElSwitch>
      </div>
    </div>
    <template v-if="openStroke">
      <div class="row">
        <div class="stroke-name">{{ $t('style.strokeWidth') }}:</div>
        <ElSlider v-model="handleElement.strokeWidth" class="slider" @change="updateStrokeWidth"></ElSlider>
      </div>
      <!--
 <div class="row">
        <div class="stroke-name">线条端点样式:</div>
        <el-select class="stroke-option" v-model="handleElement.strokeLineCap" @change="updateStrokeLineCap">
          <el-option value="butt" label="平直"></el-option>
          <el-option value="round" label="圆形"></el-option>
          <el-option value="square" label="方形"></el-option>
        </el-select>
      </div> 
-->
      <div class="row">
        <div class="stroke-name">{{ $t('style.cornerStyle') }}:</div>
        <ElSelect v-model="handleElement.strokeLineJoin" class="stroke-option" @change="updateStrokeLineJoin">
          <ElOption value="bevel" :label="$t('style.bevel')"></ElOption>
          <ElOption value="round" :label="$t('style.round')"></ElOption>
          <ElOption value="miter" :label="$t('style.miter')"></ElOption>
        </ElSelect>
      </div>
      <div class="row">
        <div class="stroke-name">{{ $t('style.strokeColor') }}:</div>
        <ElPopover trigger="click" width="265">
          <template #reference>
            <ColorButton :color="handleElement.stroke" class="stroke-option" />
          </template>
          <ColorPicker
            :model-value="handleElement.stroke"
            @update:modelValue="(color: string) => updateStrokeColor(color)"
          />
        </ElPopover>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 边框组件统一紧凑布局与标签样式
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.stroke-name {
  flex: 2;
  font-size: 12px;
  color: $textPrimary;
  font-weight: 500;
}
.stroke-option {
  flex: 3;
}
.switch-wrapper {
  text-align: right;
}
.slider {
  flex: 3;
  width: 80%;
}
</style>
