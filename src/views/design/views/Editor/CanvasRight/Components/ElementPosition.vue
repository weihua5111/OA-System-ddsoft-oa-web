<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { AlignCommand, LayerCommand } from '@/views/design/types/elements';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useHandleTool from '@/views/design/hooks/useHandleTool';
import useHandleActive from '@/views/design/hooks/useHandleActive';

const templatesStore = useTemplatesStore();
const { alignElement, layerElement } = useHandleTool();
const { canvasObject } = storeToRefs(useMainStore());
const { handleActive } = useHandleActive();
const left = handleActive('left');
const top = handleActive('top');
const height = handleActive('height');
const width = handleActive('width');
const angle = handleActive('angle');
// const handleElement = computed(() => canvasObject.value as CanvasElement)
// const { x, y } = getWidthHeight(canvas.activeObject.value as FabricObject)

// 修改旋转45度（顺时针或逆时针）
const changeRotate45 = (command: '+' | '-') => {
  const [canvas] = useCanvas();
  if (!canvasObject.value || !canvas) return;
  let _rotate = Math.floor(canvasObject.value.angle / 45) * 45;
  if (command === '+') _rotate += 45;
  else if (command === '-') _rotate -= 45;
  if (_rotate < -180) _rotate = -180;
  if (_rotate > 180) _rotate = 180;
  templatesStore.modifedElement(canvasObject.value, { angle: _rotate });
};

// 20260318-陈伟华-锁定比例状态，从 canvasObject 读取
const isFixed = computed(() => {
  return (
    canvasObject.value?.lockUniScaling === true ||
    (canvasObject.value?.lockScalingX === true && canvasObject.value?.lockScalingY === true)
  );
});

// 20260318-陈伟华-修改锁定的宽高比属性，实际设置到fabric对象
// 20260915-chenweihua-点击时再取 canvas，并判空，避免 setup 时 canvas 仍为 null 报 requestRenderAll
const changeFixedRatio = (status: boolean) => {
  const [canvas] = useCanvas();
  if (!canvasObject.value || !canvas) return;
  canvasObject.value.set('lockUniScaling', status);
  canvasObject.value.set('lockScalingX', status);
  canvasObject.value.set('lockScalingY', status);
  canvasObject.value.set('lockScalingFlipX', status);
  canvasObject.value.set('lockScalingFlipY', status);
  canvas.requestRenderAll();
};
</script>

<template>
  <div class="element-position">
    <div class="mb-10">
      <ElRow>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.leftAlign')">
          <ElCol :span="4" class="align-item" @click="alignElement(AlignCommand.LEFT)">
            <IconAlignLeft />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.verticalCenter')">
          <ElCol :span="4" class="align-item" @click="alignElement(AlignCommand.VERTICAL)">
            <IconAlignHorizontally />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.rightAlign')">
          <ElCol :span="4" class="align-item" @click="alignElement(AlignCommand.RIGHT)">
            <IconAlignRight />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.topAlign')">
          <ElCol :span="4" class="align-item" @click="alignElement(AlignCommand.TOP)">
            <IconAlignTop />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.centerHorizontal')">
          <ElCol :span="4" class="align-item" @click="alignElement(AlignCommand.HORIZONTAL)">
            <IconAlignVertically />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.bottomAlign')">
          <ElCol :span="4" class="align-item" @click="alignElement(AlignCommand.BOTTOM)">
            <IconAlignBottom />
          </ElCol>
        </ElTooltip>
      </ElRow>
    </div>
    <div class="mb-10">
      <ElRow>
        <ElCol :span="11" class="position-col">
          <SwipeInput v-bind="left" content="X" />
        </ElCol>
        <ElCol :span="2" class="fixed-ratio">
          <ElTooltip v-if="isFixed" effect="dark" placement="top" :content="$t('style.unlockAspectRatio')">
            <IconLock class="icon-btn" @click="changeFixedRatio(false)" />
          </ElTooltip>
          <ElTooltip v-else effect="dark" placement="top" :content="$t('style.lockAspectRatio')">
            <IconUnlock class="icon-btn" @click="changeFixedRatio(true)" />
          </ElTooltip>
        </ElCol>
        <ElCol :span="11" class="position-col">
          <SwipeInput v-bind="top" content="Y" />
        </ElCol>
      </ElRow>
    </div>
    <div class="mb-10">
      <ElRow>
        <ElCol :span="11" class="position-col">
          <SwipeInput v-bind="width" content="W" />
        </ElCol>
        <ElCol :span="2" class="fixed-ratio">
          <ElTooltip v-if="isFixed" effect="dark" placement="top" :content="$t('style.unlockAspectRatio')">
            <IconLock class="icon-btn" @click="changeFixedRatio(false)" />
          </ElTooltip>
          <ElTooltip v-else effect="dark" placement="top" :content="$t('style.lockAspectRatio')">
            <IconUnlock class="icon-btn" @click="changeFixedRatio(true)" />
          </ElTooltip>
        </ElCol>
        <ElCol :span="11" class="position-col">
          <SwipeInput v-bind="height" content="H" />
        </ElCol>
      </ElRow>
    </div>
    <div class="mb-10">
      <ElRow>
        <ElCol :span="11" class="position-col">
          <SwipeInput v-bind="angle" content="A" />
        </ElCol>
        <ElCol :span="2" class="fixed-ratio"></ElCol>
        <ElCol :span="5" class="angle-col">
          <div
            role="button"
            tabindex="0"
            @click="changeRotate45('-')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <IconRotate />
            -45°
          </div>
        </ElCol>
        <ElCol :span="1"></ElCol>
        <ElCol :span="5" class="angle-col">
          <div
            role="button"
            tabindex="0"
            @click="changeRotate45('+')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <IconRotate :style="{ transform: 'rotateY(180deg)' }" />
            +45°
          </div>
        </ElCol>
      </ElRow>
    </div>
    <div>
      <ElRow>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.top')">
          <ElCol :span="6" class="align-item" @click="layerElement(LayerCommand.TOP)">
            <IconSendToBack />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.bottom')">
          <ElCol :span="6" class="align-item" @click="layerElement(LayerCommand.BOTTOM)">
            <IconBringToFrontOne />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.down')">
          <ElCol :span="6" class="align-item" @click="layerElement(LayerCommand.DOWN)">
            <IconSendBackward />
          </ElCol>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="$t('style.up')">
          <ElCol :span="6" class="align-item" @click="layerElement(LayerCommand.UP)">
            <IconBringForward />
          </ElCol>
        </ElTooltip>
      </ElRow>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化重构 - ElementPosition 组件样式优化
.align-item {
  height: 28px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  // 2026-10-03 chenweihua：统一圆角，更精致
  border-radius: 6px;
  // 2026-10-03 chenweihua：平滑过渡
  transition: background-color 0.15s ease;
  &:hover {
    background-color: #f0f0f0;
  }
}
.mb-10 {
  margin-bottom: 8px;
}
.fixed-ratio {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}
.position-col {
  :deep(.el-input-number) {
    width: auto;
  }
}
.position-col {
  .swipe-input {
    position: relative;
    &::after {
      width: 25px;
      content: attr(content);
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: absolute;
      right: var(--el-input-number-unit-offset-x);
      color: $textMuted;
    }
  }
}
.angle-col {
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  border-radius: 6px;
  font-size: 12px;
  color: $textSecondary;
  // 2026-10-03 chenweihua：增加过渡动画
  transition: background-color 0.15s ease;
  &:hover {
    background-color: $bgHover;
  }
}
</style>

<style scoped>
:deep(.el-input .el-input-group__prepend) {
  padding: 0 5px;
  width: 7px;
}
:deep(.el-input .el-input-group__append) {
  padding: 0 5px;
}
:deep(.full-ratio .el-radio-button__inner) {
  width: 100%;
}
</style>
