<script lang="ts" setup>
import { ref } from 'vue';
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
import type { QRCodeType } from '@/views/design/types/canvas';
import { QRCodeStyleLibs } from '@/views/design/configs/codeStyles';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useI18n from '@/views/design/hooks/useI18n';

const { t } = useI18n();
const { createQRCodeElement } = useHandleCreate();
const codeContent = ref<string>(window.location.href);
const codeSpace = ref<boolean>(true);
const codeError = ref<number>(0);
const c2QRURL = ref<string>('');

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

// 输入二位码内容
const updateCodeContent = () => {
  getEncodeData();
};

// 修改码边距
const updateCodeSpace = () => {
  getEncodeData();
};

// 修改容错率
const updateCodeError = () => {
  getEncodeData();
};

// 获取qrcode
const getEncodeData = (width = 135, height = 135) => {
  const codeOption = {
    text: codeContent.value,
    width,
    height,
    correctLevel: codeError.value,
    isSpace: codeSpace.value
  };
  return encodeData(codeOption);
};

const getC2QRcode = (name: string) => {
  return btoa(generateQRCodeMap[name as QRCodeType](getEncodeData()));
};

const createElement = (style: QRCodeType) => {
  const src = `data:image/svg+xml;base64,${btoa(generateQRCodeMap[style](getEncodeData(50, 50)))}`;
  const codeOption = {
    codeStyle: style,
    codeSpace: codeSpace.value,
    codeError: codeError.value
  };
  createQRCodeElement(src, codeOption, codeContent.value);
};
</script>

<template>
  <div class="layout-pool">
    <ElRow class="layout-search">
      <ElInput></ElInput>
    </ElRow>
    <div class="code-content">
      <div class="title">{{ t('message.codeStyle') }}:</div>
      <ElCarousel type="card" height="135px" :autoplay="false" trigger="click" indicator-position="none">
        <ElCarouselItem v-for="item in QRCodeStyleLibs" :key="item">
          <div
            justify="center"
            role="button"
            tabindex="0"
            @click="createElement(item.name as QRCodeType)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <img
              v-if="item.name !== 'C2'"
              :src="`data:image/svg+xml;base64,` + getC2QRcode(item.name)"
              :alt="item.name"
            />
            <img v-else :src="c2QRURL" alt="" />
          </div>
        </ElCarouselItem>
      </ElCarousel>
      <div class="title">{{ t('message.codeContent') }}:</div>
      <div class="row">
        <ElInput v-model="codeContent" @change="updateCodeContent"></ElInput>
      </div>
      <div class="title">{{ t('message.codeMargin') }}:</div>
      <div class="row">
        <ElRadioGroup v-model="codeSpace" class="full-ratio" @change="updateCodeSpace">
          <ElRadioButton :value="true">{{ t('message.nonMargin') }}</ElRadioButton>
          <ElRadioButton :value="false">{{ t('message.standardMargin') }}</ElRadioButton>
        </ElRadioGroup>
      </div>
      <div class="title">{{ t('message.errorRate') }}:</div>
      <div class="row">
        <ElRadioGroup v-model="codeError" class="full-ratio" @change="updateCodeError">
          <ElRadioButton :value="0">7%</ElRadioButton>
          <ElRadioButton :value="1">15%</ElRadioButton>
          <ElRadioButton :value="2">25%</ElRadioButton>
          <ElRadioButton :value="3">30%</ElRadioButton>
        </ElRadioGroup>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
.code-content {
  width: 90%;
  margin: 0 auto;
}
.code-style {
  display: flex;
  position: relative;
  box-sizing: border-box;
  flex-direction: row;
  flex-wrap: nowrap;
  justify-content: flex-start;
  overflow-x: auto;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}
.code-item {
  width: 100px;
  height: 100px;
  margin-top: 10px;
  background: pink;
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
.layout-templates {
  display: flex;
  flex-wrap: wrap;
  padding: 2px;
  .thumbnail {
    display: flex;
    width: 124px;
    margin: 2px;
  }
  .thumbnail img {
    outline: 1px solid $borderColor;
    margin: 0 5px;
    cursor: pointer;
    &:hover {
      outline-color: $themeColor;
    }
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
.el-carousel__item {
  border-radius: 10px;
}
.el-carousel__item div {
  color: #475669;
  opacity: 0.75;
  line-height: 135px;
  margin: 0;
  text-align: center;
}
.el-carousel__item:nth-child(2n) {
  background-color: #99a9bf;
}
.el-carousel__item:nth-child(2n + 1) {
  background-color: #d3dce6;
}
</style>
