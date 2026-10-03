<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import * as fabric from 'fabric';
import { useMainStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import type { CanvasElement } from '@/views/design/types/canvas';

const props = defineProps({
  hasShadow: {
    type: Boolean,
    required: true
  }
});

const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(useMainStore());

const offsetX = ref<number | undefined>(1);
const offsetY = ref<number | undefined>(1);
const blur = ref<number | undefined>(5);
const shadowColor = ref('#000000');

const handleElement = computed(() => canvasObject.value as CanvasElement);
// const hasShadow = computed(() => {
//   if (!handleElement.value) return false
//   if (handleElement.value.shadow) {
//     offsetX.value = (handleElement.value.shadow as fabric.Shadow).offsetX
//     offsetY.value = (handleElement.value.shadow as fabric.Shadow).offsetY
//     blur.value = (handleElement.value.shadow as fabric.Shadow).blur
//     shadowColor.value = (handleElement.value.shadow as fabric.Shadow).color
//     return true
//   }
//   return false
// })
const openShadow = ref(props.hasShadow);

// 20260109-陈伟华-触发object:modified事件，保存到后台
const fireModifiedEvent = () => {
  if (handleElement.value && canvas) {
    canvas.fire('object:modified', { target: handleElement.value });
  }
};

const updateShadowColor = (color: string) => {
  shadowColor.value = color;
  updateShadowElement();
};

const changeOffsetX = () => {
  updateShadowElement();
};

const changeOffsetY = () => {
  updateShadowElement();
};

const changeBlur = () => {
  updateShadowElement();
};

const updateShadowElement = () => {
  const [canvas] = useCanvas();
  if (!handleElement.value) return;
  handleElement.value.shadow = new fabric.Shadow({
    color: shadowColor.value,
    offsetX: offsetX.value,
    offsetY: offsetY.value,
    blur: blur.value
  });
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const toggleShadow = () => {
  if (!handleElement.value) return;
  if (openShadow.value) {
    updateShadowElement();
  } else {
    handleElement.value.shadow = null;
  }
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};
</script>

<template>
  <div class="element-shadow">
    <div class="row">
      <div class="label" style="flex: 2">
        <b>{{ $t('style.enableShadow') }}</b>
      </div>
      <div class="switch-wrapper" style="flex: 3">
        <ElSwitch v-model="openShadow" @change="toggleShadow()"></ElSwitch>
      </div>
    </div>
    <template v-if="props.hasShadow">
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.horizontalShadow') }}</ElCol>
        <ElCol :span="3"></ElCol>
        <ElCol :span="10">
          <ElSlider v-model="offsetX" class="slider" :min="1" :max="10" @change="changeOffsetX"></ElSlider>
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ offsetX }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.verticalShadow') }}</ElCol>
        <ElCol :span="3"></ElCol>
        <ElCol :span="10">
          <ElSlider v-model="offsetY" class="slider" :min="1" :max="10" @change="changeOffsetY"></ElSlider>
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ offsetY }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.fuzzyDistance') }}</ElCol>
        <ElCol :span="3"></ElCol>
        <ElCol :span="10">
          <ElSlider v-model="blur" class="slider" :min="1" :max="10" @change="changeBlur"></ElSlider>
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ blur }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.shadowColor') }}</ElCol>
        <ElCol :span="3"></ElCol>
        <ElCol :span="14">
          <ElPopover trigger="click" width="265">
            <template #reference>
              <ColorButton :color="shadowColor" style="flex: 3" />
            </template>
            <ColorPicker :model-value="shadowColor" @update:modelValue="(color: string) => updateShadowColor(color)" />
          </ElPopover>
        </ElCol>
      </ElRow>
    </template>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 阴影组件统一紧凑布局与标签样式
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.label {
  font-size: 12px;
  color: #333;
  font-weight: 500;
}
.switch-wrapper {
  text-align: right;
}
.slider {
  flex: 3;
}
.slider-name {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: $textPrimary;
}
.switch-wrapper {
  text-align: right;
}
.slider {
  flex: 3;
}
.slider-name {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: $textPrimary;
}
.slider-num {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: $textMuted;
}
// 2026-10-03 chenweihua：滑杆mark圆角精细化
:deep(.el-slider) {
  .el-slider__runway {
    border-radius: 4px;
  }
  .el-slider__button {
    border-radius: 50%;
  }
}
</style>
