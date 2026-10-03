<script lang="ts" setup>
import { ref } from 'vue';
import { ElMessageBox } from 'element-plus';
import type { Action } from 'element-plus';
import { debounce } from 'lodash-es';
import { Search } from '@element-plus/icons-vue';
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
import JsBarCode from 'jsbarcode';
import type { QRCodeType } from '@/views/design/types/canvas';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useI18n from '@/views/design/hooks/useI18n';

const { t } = useI18n();
const { createQRCodeElement, createBarCodeElement } = useHandleCreate();
const codeContent = ref<string>(window.location.href);
const codeSpace = ref<boolean>(true);
const codeError = ref<number>(0);
const dialogVisible = ref(false);
const ImageFillColorVisible = ref(false);
const openGPTVisible = ref(false);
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

// 获取qrcode
const getEncodeData = (width = 118, height = 118) => {
  const codeOption: CodeOption = {
    text: codeContent.value,
    width,
    height,
    correctLevel: codeError.value,
    isSpace: codeSpace.value
  };
  return encodeData(codeOption);
};

const createBarElement = () => {
  const codeOption: JsBarCode.BaseOptions = {
    format: 'pharmacode',
    lineColor: '#0aa',
    width: 4,
    height: 40,
    displayValue: false
  };
  JsBarCode('#barcode', '1234', codeOption);
  const barcode = document.getElementById('barcode');
  if (!barcode) return;
  const s = new XMLSerializer().serializeToString(barcode);
  const src = `data:image/svg+xml;base64,${btoa(s)}`;
  createBarCodeElement(src, '1234', codeOption);
};

const createQRElement = (style: QRCodeType) => {
  const src = `data:image/svg+xml;base64,${btoa(generateQRCodeMap[style](getEncodeData(118, 118)))}`;
  const codeOption = {
    codeStyle: style,
    codeSpace: codeSpace.value,
    codeError: codeError.value
  };
  createQRCodeElement(src, codeOption, codeContent.value);
};

const openUpload = () => {
  dialogVisible.value = true;
};

const closeUpload = () => {
  dialogVisible.value = false;
};

const openImageFillColor = () => {
  ImageFillColorVisible.value = true;
};

const closeImageFillColor = () => {
  ImageFillColorVisible.value = false;
};
const openUseGPT = debounce(function () {
  ElMessageBox.alert('功能开发中，敬请期待', '提示', {
    confirmButtonText: '我知道了',
    callback: (action: Action) => {
      // console.log(action)
    }
  });
}, 250);
const openGPTServer = debounce(function () {
  openGPTVisible.value = true;
}, 250);
</script>

<template>
  <div>
    <ElRow class="layout-search">
      <ElInput :prefix-icon="Search" :placeholder="$t('message.searchTools')"></ElInput>
    </ElRow>
    <ElRow>
      <ElRow class="code-common" @click="openUseGPT">
        <ElCol :span="4" class="code-icon">
          <i class="iconfont icon-gpt" />
        </ElCol>
        <ElCol :span="20" class="code-text">
          <div class="font-middle">{{ $t('gpt.gptTitle') }}</div>
          <div class="font-little">{{ $t('gpt.gptIntro') }}</div>
        </ElCol>
      </ElRow>
    </ElRow>
    <ElRow>
      <ElRow class="code-common" @click="openGPTServer">
        <ElCol :span="4" class="code-icon">
          <i class="iconfont icon-gpt" />
        </ElCol>
        <ElCol :span="20" class="code-text">
          <div class="font-middle">{{ $t('gpt.openGPTTitle') }}</div>
          <div class="font-little">{{ $t('gpt.openGPTIntro') }}</div>
        </ElCol>
      </ElRow>
    </ElRow>
    <OpenGpt :visible="openGPTVisible" @close="openGPTVisible = false" />
  </div>
</template>

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
.code-common {
  width: 100%;
  height: 80px;
  border: 1px solid $borderColor;
  border-radius: 5px;
  margin: 0 20px 20px 20px;
  background: #f6f6f6;
  display: flex;
  cursor: pointer;
  &:hover {
    filter: brightness(90%);
  }
}
.code-icon {
  width: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.code-text {
  display: flex;
  justify-content: center;
  flex-direction: column;
}
.font-middle {
  font-size: 12px;
  font-weight: 500;
  color: #31363f;
  line-height: 12px;
  margin: 5px 0;
}
.font-little {
  font-size: 12px;
  font-weight: 400;
  color: #31363f;
  line-height: 12px;
  margin: 5px 0;
}
.icon-font {
  font-size: 20px;
}
</style>
