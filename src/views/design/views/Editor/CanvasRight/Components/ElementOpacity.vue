<script lang="ts" setup>
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
const { canvasObject } = storeToRefs(useMainStore());

const opacity = ref<number>(canvasObject.value ? canvasObject.value.opacity : 1);

const updateOpacity = () => {
  const [canvas] = useCanvas();
  if (!canvasObject.value) return;
  canvasObject.value.opacity = opacity.value;
  canvas.renderAll();
  // 20260109-陈伟华-触发 object:modified 事件，保存到后台
  canvas.fire('object:modified', { target: canvasObject.value });
};
</script>

<template>
  <div class="element-opacity">
    <ElRow>
      <ElCol :span="7" class="slider-name">
        <b>{{ $t('style.opacity') }}</b>
      </ElCol>
      <ElCol :span="13">
        <ElSlider v-model="opacity" class="slider" :min="0" :max="1" :step="0.01" @change="updateOpacity"></ElSlider>
      </ElCol>
      <ElCol :span="4" class="slider-num">{{ opacity }}</ElCol>
    </ElRow>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 优化滑块区域样式
.element-opacity {
  .slider-name {
    font-size: 13px;
    color: $textPrimary;
    font-weight: 500;
  }

  .slider-num {
    font-size: 12px;
    color: $textSecondary;
    font-weight: 500;
  }
}

.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.slider {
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
