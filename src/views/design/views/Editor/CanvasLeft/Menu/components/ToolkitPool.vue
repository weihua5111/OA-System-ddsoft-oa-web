<template>
  <div>
    <el-row class="layout-search">
      <el-input
        :prefix-icon="Search"
        :placeholder="$t('message.searchTools')"
      ></el-input>
    </el-row>
    <el-row>
      <el-row class="code-common" @click="restoreWorkSpace">
        <el-col :span="4" class="code-icon">
          <IconUndo class="icon-font" />
        </el-col>
        <el-col :span="20" class="code-text">
          <div class="font-middle">恢复工作区</div>
          <div class="font-little">工作区被删除时点此恢复</div>
        </el-col>
      </el-row>
    </el-row>
    <!-- 条形码 - 暂时隐藏
    <el-row>
      <el-row class="code-common" @click="createBarElement">
        <el-col :span="4" class="code-icon">
          <IconPayCodeTwo class="icon-font" />
        </el-col>
        <el-col :span="20" class="code-text">
          <div class="font-middle">{{ $t("message.barCode") }}</div>
          <div class="font-little">{{ $t("message.barCodeTips") }}</div>
        </el-col>
      </el-row>
    </el-row>
    -->
    <!-- 二维码 - 暂时隐藏
    <el-row>
      <el-row class="code-common" @click="createQRElement('A1')">
        <el-col :span="4" class="code-icon">
          <IconTwoDimensionalCodeTwo class="icon-font" />
        </el-col>
        <el-col :span="20" class="code-text">
          <div class="font-middle">{{ $t("message.QRCode") }}</div>
          <div class="font-little">{{ $t("message.QRCodeTips") }}</div>
        </el-col>
      </el-row>
    </el-row>
    -->
    <!-- AI绘图 - 暂时隐藏
    <el-row>
      <el-row class="code-common" @click="openUpload">
        <el-col :span="4" class="code-icon">
          <IconMagicWand class="icon-font" />
        </el-col>
        <el-col :span="20" class="code-text">
          <div class="font-middle">{{ $t("message.AICutoutImage") }}</div>
          <div class="font-little">{{ $t("message.AICutoutImageTips") }}</div>
        </el-col>
      </el-row>
    </el-row>
    -->
    <!-- 图片填充颜色 - 暂时隐藏
    <el-row>
      <el-row class="code-common" @click="openImageFillColor">
        <el-col :span="4" class="code-icon">
          <IconPlatte class="icon-font" />
        </el-col>
        <el-col :span="20" class="code-text">
          <div class="font-middle">{{ $t("message.ColorFillImage") }}</div>
          <div class="font-little">{{ $t("message.ColorFillImageTips") }}</div>
        </el-col>
      </el-row>
    </el-row>
    <ImageMatting :visible="dialogVisible" @close="closeUpload" />
    <ImageFillColor :visible="ImageFillColorVisible" @close="closeImageFillColor" />
    <OpenGpt :visible="openGPTVisible" @close="openGPTVisible = false"  />
    -->
  </div>
</template>

<script lang="ts" setup>
import { ref } from "vue";
import { Search } from "@element-plus/icons-vue";
import { Rect } from "fabric";
import useCanvas from "@/views/design/views/Canvas/useCanvas";
import { WorkSpaceDrawType } from "@/views/design/configs/canvas";
import { useTemplatesStore } from "@/views/design/store";
import { storeToRefs } from "pinia";
import { ElMessage } from "element-plus";

import {
  encodeData,
  renderer25D,
  rendererRect,
  rendererRound,
  rendererRandRound,
  rendererDSJ,
  rendererRandRect,
  rendererImage,
  rendererCircle,
  rendererLine,
  rendererLine2,
  rendererFuncA,
  rendererFuncB,
  CodeOption,
} from "beautify-qrcode";

import { QRCodeType } from "@/views/design/types/canvas";
import JsBarCode from "jsbarcode";
import useHandleCreate from "@/views/design/hooks/useHandleCreate";
import useI18n from "@/views/design/hooks/useI18n";
import { debounce } from "lodash-es";
import { ElMessageBox  } from 'element-plus'
import type { Action } from 'element-plus'

const { t } = useI18n();
const { createQRCodeElement, createBarCodeElement } = useHandleCreate();
const templatesStore = useTemplatesStore();
const { currentTemplate } = storeToRefs(templatesStore);
const codeContent = ref<string>(window.location.href);

// 恢复工作区
// 20260811-陈伟华-修复：改为 async，保存到后端由 persistEditorToServer 完成，
//          不允许前端"假装成功"。
const restoreWorkSpace = async () => {
  const [canvas] = useCanvas();
  if (!canvas) {
    ElMessage.error('画布未初始化');
    return;
  }
  
  // 检查工作区是否存在
  const existingWorkSpace = canvas.getObjects().find((obj: any) => obj.id === WorkSpaceDrawType);
  if (existingWorkSpace) {
    ElMessage.warning('工作区已存在，无需恢复');
    return;
  }
  
  // 获取当前模板的尺寸，确保有效值
  let width = currentTemplate.value?.width;
  let height = currentTemplate.value?.height;
  let zoom = currentTemplate.value?.zoom;
  
  // 如果尺寸无效，使用默认值
  if (!width || isNaN(width) || width <= 0) width = 1920;
  if (!height || isNaN(height) || height <= 0) height = 1080;
  if (!zoom || isNaN(zoom) || zoom <= 0) zoom = 1;
  
  // 修正模板数据
  currentTemplate.value.width = width;
  currentTemplate.value.height = height;
  currentTemplate.value.zoom = zoom;
  
  // 创建新的工作区，默认锁定
  const workSpace = new Rect({
    id: WorkSpaceDrawType,
    name: 'rect',
    left: 0,
    top: 0,
    width: width / zoom,
    height: height / zoom,
    fill: 'rgba(255,255,255,1)',
    selectable: false,
    hasControls: false,
    hoverCursor: 'default',
    strokeWidth: 0,
    lockMovementX: true,
    lockMovementY: true,
  });
  
  // 将工作区添加到画布最底层
  canvas.add(workSpace);
  canvas.sendObjectToBack(workSpace);
  canvas.renderAll();

  // 20260811-陈伟华-修复：保存画布到后端，不允许前端"假装成功"。
  //          原代码只调 saveCurrentCanvas（仅内存）然后显示"工作区已恢复"，
  //          用户刷新后工作区丢失。改为调 persistEditorToServer 真的落库。
  try {
    const ok = await templatesStore.persistEditorToServer()
    if (ok) {
      ElMessage.success('工作区已恢复并保存到后端')
    }
    // 失败时 store 内部已弹 ElMessage.error
  } catch (err) {
    console.error('[ToolkitPool] 保存工作区失败:', err)
    ElMessage.error('工作区恢复失败: ' + (err as Error)?.message || '请稍后重试')
  }
};
const codeSpace = ref<boolean>(true);
const codeError = ref<number>(0);
const dialogVisible = ref(false);
const ImageFillColorVisible = ref(false);
const openGPTVisible = ref(false)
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
  A_b2: rendererFuncB,
};

// 获取qrcode
const getEncodeData = (width = 118, height = 118) => {
  const codeOption: CodeOption = {
    text: codeContent.value,
    width,
    height,
    correctLevel: codeError.value,
    isSpace: codeSpace.value,
  };
  return encodeData(codeOption);
};

const createBarElement = () => {
  const codeOption: JsBarCode.BaseOptions = {
    format: "pharmacode",
    lineColor: "#0aa",
    width: 4,
    height: 40,
    displayValue: false,
  };
  JsBarCode("#barcode", "1234", codeOption);
  const barcode = document.getElementById("barcode");
  if (!barcode) return;
  const s = new XMLSerializer().serializeToString(barcode);
  const src = `data:image/svg+xml;base64,` + btoa(s);
  createBarCodeElement(src, "1234", codeOption);
};

const createQRElement = (style: QRCodeType) => {
  const src =
    `data:image/svg+xml;base64,` +
    btoa(generateQRCodeMap[style](getEncodeData(118, 118)));
  const codeOption = {
    codeStyle: style,
    codeSpace: codeSpace.value,
    codeError: codeError.value,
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
const openUseGPT = debounce(function() {
  ElMessageBox.alert('功能开发中，敬请期待', '提示', {
    confirmButtonText: '我知道了',
    callback: (action: Action) => {
      //console.log(action)
    },
  })
}, 250)
const openGPTServer = debounce(function() {
  openGPTVisible.value = true
}, 250)
</script>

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
