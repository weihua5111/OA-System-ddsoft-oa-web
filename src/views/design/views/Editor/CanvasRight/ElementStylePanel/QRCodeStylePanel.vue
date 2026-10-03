<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { CodeOption } from 'beautify-qrcode';
import {
  encodeData,
  renderer25D,
  rendererCircle,
  rendererDSJ,
  rendererFuncA,
  rendererFuncB,
  rendererImage,
  rendererLine,
  rendererLine2,
  rendererRandRect,
  rendererRandRound,
  rendererRect,
  rendererRound
} from 'beautify-qrcode';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import { QRCodeStyleLibs } from '@/views/design/configs/codeStyles';
import type { QRCodeElement, QRCodeType } from '@/views/design/types/canvas';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementOutline from '../Components/ElementOutline.vue';
import ElementShadow from '../Components/ElementShadow.vue';
const carousel = ref<HTMLFormElement>();
const QRSize = ref(118);
const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(mainStore);

const generateQRCodeMap = {
  A1: rendererRect,
  A2: rendererRound,
  A3: rendererRandRound,
  SP1: rendererDSJ,
  SP2: rendererRandRect,
  SP3: rendererCircle,
  B1: renderer25D,
  C1: rendererImage,
  A_a1: rendererLine,
  A_a2: rendererLine2,
  A_b1: rendererFuncA,
  A_b2: rendererFuncB
};

const handleElement = computed(() => canvasObject.value as QRCodeElement);
const hasShadow = computed(() => Boolean(handleElement.value.shadow));
const initialIndex = computed(() => {
  if (!handleElement.value) return 0;
  const codeItem = QRCodeStyleLibs.filter(item => item.name === handleElement.value.codeOption.codeStyle)[0];
  if (codeItem) return codeItem.index;
  return 0;
});

// 输入二位码内容
const updateCodeContent = () => {
  generateQRCode();
};

// 修改码边距
const updateCodeSpace = () => {
  generateQRCode();
};

// 修改容错率
const updateCodeError = () => {
  generateQRCode();
};

// 获取qrcode
const getEncodeData = (width = QRSize.value, height = QRSize.value) => {
  const codeOption: CodeOption = {
    text: handleElement.value.codeContent,
    width,
    height,
    correctLevel: Number(handleElement.value.codeOption.codeError),
    isSpace: handleElement.value.codeOption.codeSpace
  };
  return encodeData(codeOption);
};

const getC2QRcode = (name: string) => {
  return btoa(generateQRCodeMap[name as QRCodeType](getEncodeData()));
};

const generateQRCode = async (style?: QRCodeType) => {
  const encodeData = getEncodeData();
  if (style) handleElement.value.codeOption.codeStyle = style;
  if (!encodeData) return;
  const codeStyle = handleElement.value.codeOption.codeStyle as QRCodeType;
  const src = `data:image/svg+xml;base64,${btoa(generateQRCodeMap[codeStyle](encodeData))}`;
  const qrcodeElement = canvasObject.value as QRCodeElement;
  await qrcodeElement.setSrc(src);
  templatesStore.modifedElement(qrcodeElement, { src });
  canvas.renderAll();
};
</script>

<template>
  <div class="image-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <div class="title">码样类型：</div>
    <ElCarousel
      ref="carousel"
      type="card"
      :height="QRSize + 'px'"
      :initial-index="initialIndex"
      :autoplay="false"
      trigger="click"
      indicator-position="none"
    >
      <ElCarouselItem v-for="item in QRCodeStyleLibs" :key="item.index" :name="item.name">
        <div
          justify="center"
          role="button"
          tabindex="0"
          @click="generateQRCode(item.name as QRCodeType)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <img
            v-if="item.name !== 'C2'"
            :src="`data:image/svg+xml;base64,` + getC2QRcode(item.name)"
            :alt="item.name"
          />
        </div>
      </ElCarouselItem>
    </ElCarousel>
    <div class="title">码内容：</div>
    <div class="row">
      <ElInput v-model="handleElement.codeContent" @change="updateCodeContent"></ElInput>
    </div>
    <ElDivider style="margin: 12px 0" />
    <div class="title">码边距：</div>
    <div class="row">
      <ElRadioGroup v-model="handleElement.codeOption.codeSpace" class="full-ratio" @change="updateCodeSpace">
        <ElRadioButton :value="true">无边距</ElRadioButton>
        <ElRadioButton :value="false">标准边距</ElRadioButton>
      </ElRadioGroup>
    </div>
    <div class="title">容错率：</div>
    <div class="row">
      <ElRadioGroup v-model="handleElement.codeOption.codeError" class="full-ratio" @change="updateCodeError">
        <ElRadioButton :value="0">7%</ElRadioButton>
        <ElRadioButton :value="1">15%</ElRadioButton>
        <ElRadioButton :value="2">25%</ElRadioButton>
        <ElRadioButton :value="3">30%</ElRadioButton>
      </ElRadioGroup>
    </div>
    <ElDivider style="margin: 12px 0" />
    <ElementOutline />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
    <ElDivider style="margin: 12px 0" />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 二维码面板统一紧凑布局与分组标题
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
    background-color: #c0c0c0;
  }

  .shape {
    width: 40px;
    height: 40px;
    background-color: #e0e0e0;
  }
}
.config-margin {
  display: flex;
  flex: 1;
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
// 2026-10-03 chenweihua：外观tab精致化 - 二维码面板 radio 组与卡片细节优化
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
// 边距/容错率按钮组：首尾圆角衔接，整体圆角组
:deep(.full-ratio .el-radio-button:first-child .el-radio-button__inner) {
  border-radius: 6px 0 0 6px;
}
:deep(.full-ratio .el-radio-button:last-child .el-radio-button__inner) {
  border-radius: 0 6px 6px 0;
}
// 二维码卡片：圆角卡片化，未选中项柔和灰底，选中项独立呈现
.el-carousel__item {
  border-radius: 8px;
  transition: box-shadow 0.15s;
}
.el-carousel__item div {
  color: #475669;
  opacity: 0.75;
  line-height: 118px;
  margin: 0;
  text-align: center;
}
.el-carousel__item:nth-child(2n) {
  background-color: #f5f5f5;
}
.el-carousel__item:nth-child(2n + 1) {
  background-color: #efefef;
}
</style>
