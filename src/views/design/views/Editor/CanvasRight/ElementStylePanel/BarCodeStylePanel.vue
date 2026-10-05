<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import JsBarCode from 'jsbarcode';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import { BarCodeStyleLibs } from '@/views/design/configs/codeStyles';
import type { BarCodeElement } from '@/views/design/types/canvas';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementOutline from '../Components/ElementOutline.vue';
import ElementShadow from '../Components/ElementShadow.vue';
// const carousel = ref<HTMLFormElement>()
const QRSize = ref(118);
const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(mainStore);

const handleElement = computed(() => canvasObject.value as BarCodeElement);
const hasShadow = computed(() => Boolean(handleElement.value.shadow));

// 更新背景颜色
const updateBackgroundColor = (color: string) => {
  handleElement.value.codeOption.background = color;
  generateBarCode();
};

// 更新条码颜色
const updateLineColor = (color: string) => {
  handleElement.value.codeOption.lineColor = color;
  generateBarCode();
};

// 输入二位码内容
const updateCodeContent = () => {
  generateBarCode();
};

// 修改码边距
const updateCodeSpace = () => {
  generateBarCode();
};

// 修改容错率
const updateCodeError = () => {
  generateBarCode();
};

const generateBarCode = async () => {
  JsBarCode('#barcode', handleElement.value.codeContent, handleElement.value.codeOption);
  const barcode = document.getElementById('barcode');
  if (!barcode) return;
  const src = `data:image/svg+xml;base64,${btoa(new XMLSerializer().serializeToString(barcode))}`;
  await handleElement.value.setSrc(src);
  templatesStore.modifedElement(handleElement.value, { src });
  canvas.renderAll();
};
</script>

<template>
  <div class="image-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <div class="title">{{ $t('style.code') }}:</div>
    <ElSelect v-model="handleElement.codeOption.format" class="full-row mb-10" @change="generateBarCode">
      <ElOption v-for="item in BarCodeStyleLibs" :key="item.index" :value="item.name"></ElOption>
    </ElSelect>
    <div class="title">{{ $t('style.codeValue') }}:</div>
    <div class="row">
      <ElInput v-model="handleElement.codeContent" @change="generateBarCode"></ElInput>
    </div>
    <ElRow>
      <ElCol :span="11">
        <div class="title">{{ $t('style.width') }}:</div>
        <div class="row">
          <ElInput v-model="handleElement.codeOption.width" @change="generateBarCode"></ElInput>
        </div>
      </ElCol>
      <ElCol :span="2"></ElCol>
      <ElCol :span="11">
        <div class="title">{{ $t('style.height') }}:</div>
        <div class="row">
          <ElInput v-model="handleElement.codeOption.height" @change="generateBarCode"></ElInput>
        </div>
      </ElCol>
    </ElRow>

    <ElRow>
      <ElCol :span="11">
        <div class="title">{{ $t('style.bgColor') }}:</div>
        <div class="row">
          <ElPopover trigger="click" width="265">
            <template #reference>
              <ColorButton :color="handleElement.codeOption.background || '#000'" style="flex: 3" />
            </template>
            <ColorPicker
              :model-value="handleElement.codeOption.background"
              @update:modelValue="(value: string) => updateBackgroundColor(value)"
            />
          </ElPopover>
        </div>
      </ElCol>
      <ElCol :span="2"></ElCol>
      <ElCol :span="11">
        <div class="title">{{ $t('style.codeColor') }}:</div>
        <div class="row">
          <ElPopover trigger="click" width="265">
            <template #reference>
              <ColorButton :color="handleElement.codeOption.lineColor || '#000'" style="flex: 3" />
            </template>
            <ColorPicker
              :model-value="handleElement.codeOption.lineColor"
              @update:modelValue="(value: string) => updateLineColor(value)"
            />
          </ElPopover>
        </div>
      </ElCol>
    </ElRow>
    <ElDivider style="margin: 12px 0" />
    <ElementOutline />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
    <ElDivider style="margin: 12px 0" />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 条形码面板统一紧凑布局与分组标题
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.switch-wrapper {
  text-align: right;
}
.origin-image {
  height: 100px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  background-color: $lightGray;
  margin-bottom: 10px;
}
.full-width-btn {
  width: 100%;
  margin-bottom: 10px;
}
.btn-icon {
  margin-right: 3px;
}
.mb-10 {
  margin-bottom: 8px;
}
.clip {
  width: 260px;
  font-size: 12px;

  .title {
    margin-bottom: 5px;
  }
}

// 分组小标题：深色加粗，间距收紧
.title {
  font-size: 12px;
  color: $textPrimary;
  font-weight: 500;
  margin-bottom: 8px;
}
.shape-clip {
  margin-bottom: 10px;

  @include flex-grid-layout();
}
.shape-clip-item {
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;

  @include flex-grid-layout-children(5, 16%);

  &:hover .shape {
    background-color: #ccc;
  }

  .shape {
    width: 40px;
    height: 40px;
    background-color: #e1e1e1;
  }
}
.config-margin {
  display: flex;
  flex: 1;
}
.full-row {
  flex: 1;
  width: 100%;
}
.full-ratio {
  display: flex;
  flex: 1;
  .el-radio-button {
    position: relative;
    display: inline-flex;
    outline: 0;
  }
  .el-radio-button__inner {
    width: 100%;
  }
}
</style>

<style scoped>
:deep(.full-ratio .el-radio-button__inner) {
  width: 100%;
}
:deep(.full-ratio .el-radio-button) {
  position: relative;
  display: inline-flex;
  outline: 0;
  flex: 1;
  width: 25%;
}
/* 2026-10-03 chenweihua：外观tab精致化 - 按钮组首尾圆角衔接 */
:deep(.full-ratio .el-radio-button:first-child .el-radio-button__inner) {
  border-radius: 6px 0 0 6px;
}
:deep(.full-ratio .el-radio-button:last-child .el-radio-button__inner) {
  border-radius: 0 6px 6px 0;
}
.el-carousel__item {
  border-radius: 10px;
}
.el-carousel__item div {
  color: #475669;
  opacity: 0.75;
  line-height: var(--QRSize) + 'px';
  margin: 0;
  text-align: center;
}
.el-carousel__item:nth-child(2n) {
  background-color: #99a9bf;
}
.el-carousel__item:nth-child(2n + 1) {
  background-color: #d3dce6;
}
:deep(.size-row .el-input-group__prepend) {
  min-width: 24px;
}
</style>
