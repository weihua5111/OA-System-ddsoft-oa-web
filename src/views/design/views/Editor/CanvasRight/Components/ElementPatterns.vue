<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { Pattern, util } from 'fabric';
import { useMainStore } from '@/views/design/store';
import type { TPatternRepeat, TextboxElement } from '@/views/design/types/canvas';
import { PatternImages } from '@/views/design/configs/key';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const props = defineProps({
  hasPatterns: {
    type: Boolean,
    required: true
  }
});

const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(useMainStore());

const handleElement = computed(() => canvasObject.value as TextboxElement);

const repeatPattern = ref<TPatternRepeat>('repeat');
const sourcePattern = ref<string>(PatternImages[0].name);

// const hasPattern = computed(() => {
//   if (!handleElement.value) return false
//   return handleElement.value.fillType === 1
// })

const openPattern = ref(props.hasPatterns);

// 20260109-陈伟华-触发object:modified事件，保存到后台
const fireModifiedEvent = () => {
  if (handleElement.value && canvas) {
    canvas.fire('object:modified', { target: handleElement.value });
  }
};

const updatePatternElement = async () => {
  const imageURL = PatternImages.filter(item => item.name === sourcePattern.value)[0].url;
  if (!imageURL) return;
  const imgElement = await util.loadImage(imageURL);
  const workSpacePattern = new Pattern({
    source: imgElement,
    repeat: repeatPattern.value
  });
  handleElement.value.fillRepeat = repeatPattern.value ? repeatPattern.value : 'repeat';
  handleElement.value.fillURL = imageURL;
  handleElement.value.fill = workSpacePattern;
  handleElement.value.fillType = 1;
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};

const togglePatterns = () => {
  if (!handleElement.value) return;
  if (handleElement.value.fillType === 0) {
    handleElement.value.color = handleElement.value.fill as string;
    updatePatternElement();
  } else {
    handleElement.value.fill = handleElement.value.color;
    handleElement.value.fillType = 0;
  }
  canvas.renderAll();
  fireModifiedEvent(); // 20260109-陈伟华-触发保存
};
</script>

<template>
  <div class="element-shadow">
    <div class="row">
      <div style="flex: 2">
        <b>{{ $t('style.enableShading') }}</b>
      </div>
      <div class="switch-wrapper" style="flex: 3">
        <ElSwitch v-model="openPattern" @change="togglePatterns()"></ElSwitch>
      </div>
    </div>
    <template v-if="props.hasPatterns">
      <div class="row">
        <div style="flex: 2">{{ $t('style.shadingMode') }}</div>
        <ElSelect v-model="repeatPattern" class="select" @change="updatePatternElement">
          <ElOption value="repeat" :label="$t('style.collage')"></ElOption>
          <ElOption value="repeat-x" :label="$t('style.horizontal')"></ElOption>
          <ElOption value="repeat-y" :label="$t('style.vertical')"></ElOption>
        </ElSelect>
      </div>
      <div class="row">
        <div style="flex: 2">{{ $t('style.shadingImage') }}</div>
        <ElSelect v-model="sourcePattern" class="select" @change="updatePatternElement">
          <ElOption v-for="item in PatternImages" :key="item.name" :value="item.name" :label="item.name"></ElOption>
        </ElSelect>
      </div>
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
.slider {
  flex: 3;
}
.select {
  flex: 3;
}
</style>
