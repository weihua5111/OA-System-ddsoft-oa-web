<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import { ElementNames } from '@/views/design/types/elements';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
const { canvasObject } = storeToRefs(useMainStore());

const handleElement = computed(() => canvasObject.value);

const elementFlip = computed(() => {
  const flips: string[] = [];
  if (!handleElement.value) return flips;
  const handleType = handleElement.value.type;
  if (handleType === ElementNames.IMAGE || handleType === ElementNames.PATH) {
    if (handleElement.value.flipX) {
      flips.push('flipX');
    }
    if (handleElement.value.flipY) {
      flips.push('flipY');
    }
  }
  return flips;
});

const handleFlip = ref<string[]>(elementFlip.value);

const changeElementFlip = (value: string[]) => {
  const [canvas] = useCanvas();
  if (!handleElement.value) return;
  const handleType = handleElement.value.type;
  if (handleType === ElementNames.IMAGE || handleType === ElementNames.PATH) {
    handleElement.value.flipX = value.includes('flipX');
    handleElement.value.flipY = value.includes('flipY');
  }
  canvas.renderAll();
  // 20260109-陈伟华-触发 object:modified 事件，保存到后台
  canvas.fire('object:modified', { target: handleElement.value });
};
</script>

<template>
  <ElRow>
    <ElCheckboxGroup v-model="handleFlip" class="full-group" @change="changeElementFlip">
      <ElCheckboxButton value="flipY">
        <IconFlipVertically />
        {{ $t('style.flipVertical') }}
      </ElCheckboxButton>
      <ElCheckboxButton value="flipX">
        <IconFlipHorizontally />
        {{ $t('style.flipHorizontal') }}
      </ElCheckboxButton>
    </ElCheckboxGroup>
  </ElRow>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 翻转组件统一紧凑布局与圆角按钮
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.full-group {
  display: flex;
  flex: 1;

  .el-checkbox-button {
    width: 50%;
  }

  // 首尾按钮圆角衔接，形成整体圆角组
  :deep(.el-checkbox-button:first-child .el-checkbox-button__inner) {
    border-radius: 6px 0 0 6px;
  }
  :deep(.el-checkbox-button:last-child .el-checkbox-button__inner) {
    border-radius: 0 6px 6px 0;
  }
}
</style>

<style scoped>
:deep(.full-group .el-checkbox-button__inner) {
  width: 100%;
}
</style>
