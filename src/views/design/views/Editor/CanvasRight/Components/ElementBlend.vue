<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { Image } from 'fabric';
import { useMainStore } from '@/views/design/store';
import { BlendModes } from '@/views/design/configs/key';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const { canvasObject } = storeToRefs(useMainStore());
const handleElement = computed(() => canvasObject.value as Image);
const imageBlend = computed(() => handleElement.value.globalCompositeOperation);
const elementBlend = ref(imageBlend.value);

const changeBlendMode = (globalCompositeOperation: string) => {
  const [canvas] = useCanvas();
  handleElement.value.set({ globalCompositeOperation });
  canvas.renderAll();
  // 20260109-陈伟华-触发 object:modified 事件，保存到后台
  canvas.fire('object:modified', { target: handleElement.value });
};
</script>

<template>
  <div class="element-blend">
    <ElRow class="blend-row">
      <ElCol :span="12" class="belnd-col">
        <div class="blend-name">{{ $t('style.blendMode') }}</div>
      </ElCol>
      <ElCol :span="12">
        <ElSelect v-model="elementBlend" @change="changeBlendMode">
          <ElOption v-for="item in BlendModes" :key="item.id" :value="item.key" :label="item.name"></ElOption>
        </ElSelect>
      </ElCol>
    </ElRow>
  </div>
</template>

<style lang="scss" scoped>
.blend-row {
  margin-top: 10px;
}
.belnd-col {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
}
</style>
