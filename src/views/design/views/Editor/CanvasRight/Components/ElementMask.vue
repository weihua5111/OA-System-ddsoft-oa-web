<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { Image } from 'fabric';
import { filters } from 'fabric';
import { useMainStore } from '@/views/design/store';
import { ImageElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const BlendColorFilter = 'BlendColor';
const maskColor = ref('');
const maskMode = ref('add');
const maskAlpha = ref(0.3);
const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(useMainStore());

const handleElement = computed(() => canvasObject.value as Image);

// 20260109-陈伟华-触发object:modified事件，保存到后台
const fireModifiedEvent = () => {
  if (handleElement.value && canvas) {
    canvas.fire('object:modified', { target: handleElement.value });
  }
};

const hasColorMask = computed(() => {
  if (!handleElement.value || handleElement.value.type !== ElementNames.IMAGE) return false;
  const blendColorFilter = handleElement.value.filters.filter(
    obj => obj.type === BlendColorFilter
  )[0] as filters.BlendColor;
  if (blendColorFilter) {
    maskColor.value = blendColorFilter.color;
    maskAlpha.value = blendColorFilter.alpha;
    maskMode.value = blendColorFilter.mode;
    return true;
  }
  return false;
});
const openColorMask = ref(hasColorMask.value);

const updateMaskColor = (color: string) => {
  maskColor.value = color;
  changeImageFilter();
};

const updateMaskAlpha = () => {
  changeImageFilter();
};

const changeImageFilter = () => {
  const blendFilter = new filters.BlendColor({
    color: maskColor.value,
    mode: maskMode.value,
    alpha: maskAlpha.value
  });
  handleElement.value.filters = handleElement.value.filters.filter(obj => obj.type !== BlendColorFilter);
  handleElement.value.filters.push(blendFilter as filters.BaseFilter);
  handleElement.value.applyFilters();
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const toggleColorMask = () => {
  if (!handleElement.value) return;
  const [canvas] = useCanvas();
  if (openColorMask.value) {
    const blendColorFilter = handleElement.value.filters.filter(obj => obj.type === BlendColorFilter)[0];
    if (!blendColorFilter) {
      const blendFilter = new filters.BlendColor({
        color: maskColor.value,
        mode: 'add',
        alpha: maskAlpha.value
      });
      handleElement.value.filters.push(blendFilter as filters.BaseFilter);
      handleElement.value.applyFilters();
    }
  } else {
    handleElement.value.filters = handleElement.value.filters.filter(obj => obj.type !== BlendColorFilter);
    handleElement.value.applyFilters();
  }
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};
</script>

<template>
  <div class="element-color-mask">
    <div class="row">
      <div style="flex: 1">
        <b>{{ $t('style.enableMask') }}:</b>
      </div>
      <div class="switch-wrapper" style="flex: 1">
        <ElSwitch v-model="openColorMask" @change="toggleColorMask"></ElSwitch>
      </div>
    </div>
    <template v-if="openColorMask">
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.maskColor') }}:</ElCol>
        <ElCol :span="3"></ElCol>
        <ElCol :span="14">
          <ElPopover trigger="click" width="265">
            <template #reference>
              <ColorButton :color="maskColor" style="flex: 3" />
            </template>
            <ColorPicker :model-value="maskColor" @update:modelValue="(color: string) => updateMaskColor(color)" />
          </ElPopover>
        </ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.opacity') }}:</ElCol>
        <ElCol :span="3"></ElCol>
        <ElCol :span="10">
          <ElSlider
            v-model="maskAlpha"
            class="slider"
            :min="0"
            :max="1"
            :step="0.01"
            @change="updateMaskAlpha"
          ></ElSlider>
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ maskAlpha }}</ElCol>
      </ElRow>
      <ElRow>
        <ElSelect v-model="maskMode" @change="changeImageFilter">
          <ElOption value="add" label="add"></ElOption>
          <ElOption value="difference" label="difference"></ElOption>
          <ElOption value="subtract" label="subtract"></ElOption>
          <ElOption value="multiply" label="multiply"></ElOption>
          <ElOption value="screen" label="screen"></ElOption>
          <ElOption value="lighten" label="lighten"></ElOption>
          <ElOption value="darken" label="darken"></ElOption>
          <ElOption value="overlay" label="overlay"></ElOption>
          <ElOption value="exclusion" label="exclusion"></ElOption>
          <ElOption value="tint" label="tint"></ElOption>
        </ElSelect>
      </ElRow>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}
.switch-wrapper {
  text-align: right;
}
.opacity-slider {
  flex: 3;
}
.slider-name {
  display: flex;
  align-items: center;
}
.slider-num {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
