<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { Action } from 'element-plus';
import { debounce } from 'lodash-es';
import { Search } from '@element-plus/icons-vue';
import { Rect } from 'fabric';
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
import { ensureDesignCanvas } from '@/views/design/views/Canvas/useCanvas';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { useTemplatesStore } from '@/views/design/store';
import type { QRCodeType } from '@/views/design/types/canvas';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useI18n from '@/views/design/hooks/useI18n';
import {
  POSTER_ASSETS_DISABLED_TIP,
  isPosterAssetsEnabled,
  setPosterAssetsEnabled
} from '@/views/design/configs/designFeatureFlags';

const { t } = useI18n();
const { createQRCodeElement, createBarCodeElement } = useHandleCreate();
const templatesStore = useTemplatesStore();
const { currentTemplate } = storeToRefs(templatesStore);
const codeContent = ref<string>(window.location.href);
/** 2026-09-15 chenweihua：海报图/PDF/SVG 开关，默认关 */
const posterAssetsOn = ref(isPosterAssetsEnabled());

const onPosterAssetsToggle = (val: boolean) => {
  setPosterAssetsEnabled(val);
  posterAssetsOn.value = val;
  ElMessage.success(val ? '已开启海报/图片/PDF/SVG 导入导出' : '已关闭海报能力，仅保留 JSON');
};

onMounted(async () => {
  const { initDesignAuditFromEnv } = await import('@/views/design/utils/designAudit');
  initDesignAuditFromEnv();
});

const exportAuditLog = async () => {
  const { downloadDesignAudit, getDesignAuditEntries } = await import('@/views/design/utils/designAudit');
  if (getDesignAuditEntries().length === 0) {
    ElMessage.info('暂无审计记录');
    return;
  }
  downloadDesignAudit();
  ElMessage.success('已开始下载审计日志');
};

// 恢复工作区
// 20260811-陈伟华-修复：改为 async，保存到后端由 persistEditorToServer 完成，
//          不允许前端"假装成功"。
// 20260913-chenweihua-原先只判断「画布上有没有 id=WorkSpaceDrawType」：
//          对象还在但不可见（透明/尺寸0/飞出视口）时会误报「已存在」。
//          改为：存在且健康 → 尝试重新居中；幽灵态 → 删掉重建。
const isWorkSpaceBroken = (ws: any, canvas: any): string | null => {
  if (!ws) return 'missing';
  if (ws.visible === false) return 'visible=false';
  if ((ws.opacity ?? 1) <= 0.01) return 'opacity≈0';
  const w = (Number(ws.width) || 0) * (Number(ws.scaleX) || 1);
  const h = (Number(ws.height) || 0) * (Number(ws.scaleY) || 1);
  if (w < 2 || h < 2) return `size=${w}x${h}`;
  const fill = ws.fill;
  if (fill === 'transparent' || fill === 'rgba(0,0,0,0)' || fill === '') return 'fill透明';
  try {
    ws.setCoords?.();
    const br = ws.getBoundingRect?.(true, true);
    if (br) {
      const cw = canvas.getWidth?.() ?? 0;
      const ch = canvas.getHeight?.() ?? 0;
      const hit = br.left < cw && br.top < ch && br.left + br.width > 0 && br.top + br.height > 0;
      if (!hit) return '不在视口内';
    }
  } catch {
    /* ignore */
  }
  return null;
};

const restoreWorkSpace = async () => {
  // 2026-09-17 chenweihua：画布必须存在；ensure 失败抛错，禁止无画布操作
  let canvas;
  try {
    canvas = await ensureDesignCanvas(8000);
  } catch (e) {
    console.error('[ToolkitPool] 画布不存在', e);
    ElMessage.error('画布必须存在，初始化失败请刷新页面');
    return;
  }

  const { designAuditCritical } = await import('@/views/design/utils/designAudit');
  const existingWorkSpace = canvas.getObjects().find((obj: any) => obj.id === WorkSpaceDrawType);
  const brokenReason = isWorkSpaceBroken(existingWorkSpace, canvas);

  // 对象还在且健康：多半是视口没对准，先居中再判定
  if (existingWorkSpace && !brokenReason) {
    try {
      const { Point } = await import('fabric');
      const { useFabricStore } = await import('@/views/design/store');
      const fabricStore = useFabricStore();
      const z = fabricStore.scalePercentage / 100;
      fabricStore.zoom = z;
      canvas.setZoom(z);
      const centerX =
        (existingWorkSpace.left || 0) + ((existingWorkSpace.width || 0) * (existingWorkSpace.scaleX || 1)) / 2;
      const centerY =
        (existingWorkSpace.top || 0) + ((existingWorkSpace.height || 0) * (existingWorkSpace.scaleY || 1)) / 2;
      canvas.absolutePan(new Point(centerX, centerY).scalarMultiply(z).subtract(canvas.getCenterPoint()), true);
      canvas.renderAll();
    } catch (e) {
      console.warn('[ToolkitPool] 居中工作区失败', e);
    }
    const stillBroken = isWorkSpaceBroken(existingWorkSpace, canvas);
    if (!stillBroken) {
      designAuditCritical('workspace.restore.skipHealthy', { reason: 'already-visible' });
      ElMessage.warning('工作区已存在且可见，已重新对准画布中心');
      return;
    }
  }

  // 幽灵工作区：先删再重建
  if (existingWorkSpace) {
    designAuditCritical('workspace.restore.rebuildGhost', { brokenReason: brokenReason || 'recenter-failed' });
    canvas.remove(existingWorkSpace);
  } else {
    designAuditCritical('workspace.restore.createMissing', {});
  }

  // 获取当前模板的尺寸，确保有效值
  // 2026-09-17 chenweihua：currentTemplate 可能尚未就绪，禁止对 null 写 width
  let width = currentTemplate.value?.width;
  let height = currentTemplate.value?.height;
  let zoom = currentTemplate.value?.zoom;

  if (!width || isNaN(width) || width <= 0) width = 1920;
  if (!height || isNaN(height) || height <= 0) height = 1080;
  if (!zoom || isNaN(zoom) || zoom <= 0) zoom = 1;

  if (currentTemplate.value) {
    currentTemplate.value.width = width;
    currentTemplate.value.height = height;
    currentTemplate.value.zoom = zoom;
  } else {
    ElMessage.warning('当前模板未就绪，已按默认尺寸 1920×1080 重建工作区');
  }

  const workSpace = new Rect({
    id: WorkSpaceDrawType,
    name: 'rect',
    left: 0,
    top: 0,
    width: width / zoom,
    height: height / zoom,
    fill: 'rgba(255,255,255,1)',
    selectable: true,
    evented: true,
    hasControls: false,
    hoverCursor: 'default',
    strokeWidth: 0,
    lockMovementX: true,
    lockMovementY: true,
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true,
    opacity: 1,
    visible: true
  });

  canvas.add(workSpace);
  canvas.sendObjectToBack(workSpace);
  canvas.renderAll();

  try {
    const { Point } = await import('fabric');
    const { useFabricStore } = await import('@/views/design/store');
    const fabricStore = useFabricStore();
    const z = fabricStore.scalePercentage / 100;
    fabricStore.zoom = z;
    canvas.setZoom(z);
    const centerX = workSpace.width! / 2;
    const centerY = workSpace.height! / 2;
    canvas.absolutePan(new Point(centerX, centerY).scalarMultiply(z).subtract(canvas.getCenterPoint()), true);
    canvas.renderAll();
  } catch {
    /* ignore */
  }

  // 20260913-chenweihua-先写回 store.objects，避免 canvasBoundKey 未绑定时 persist 跳过 saveCurrentCanvas
  if (currentTemplate.value) {
    const { propertiesToInclude } = await import('@/views/design/configs/canvas');
    const { isPersistedGridLine } = await import('@/views/design/utils/gridLineFilter');
    const serialized = canvas
      .getObjects()
      .filter((obj: any) => {
        if (isPersistedGridLine(obj)) return false;
        const id = obj.id || '';
        if (id === WorkSpaceDrawType) return true;
        if (String(id).includes('WorkSpace')) return false;
        return true;
      })
      .map((obj: any) => {
        try {
          return obj.toObject(propertiesToInclude);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    currentTemplate.value.objects = serialized as any;
    (currentTemplate.value as any).objectsLoaded = true;
  }

  try {
    const ok = await templatesStore.persistEditorToServer();
    if (ok) {
      ElMessage.success(existingWorkSpace ? '已强制重建工作区并保存' : '工作区已恢复并保存到后端');
    }
  } catch (err) {
    console.error('[ToolkitPool] 保存工作区失败:', err);
    ElMessage.error(`工作区恢复失败: ${(err as Error)?.message || '请稍后重试'}`);
  }
};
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
    <!-- 2026-09-15 chenweihua：海报位图/PDF 能力开关（默认关） -->
    <ElRow class="poster-flag-row">
      <span class="poster-flag-label">海报/图片/PDF/SVG</span>
      <ElSwitch v-model="posterAssetsOn" @change="onPosterAssetsToggle" />
    </ElRow>
    <p class="poster-flag-tip">{{ posterAssetsOn ? '已开启导入导出图/PDF/SVG' : POSTER_ASSETS_DISABLED_TIP }}</p>
    <ElRow>
      <ElRow class="code-common" @click="restoreWorkSpace">
        <ElCol :span="4" class="code-icon">
          <IconUndo class="icon-font" />
        </ElCol>
        <ElCol :span="20" class="code-text">
          <div class="font-middle">恢复工作区</div>
          <div class="font-little">工作区被删除时点此恢复</div>
        </ElCol>
      </ElRow>
      <ElRow class="code-common" @click="exportAuditLog">
        <ElCol :span="4" class="code-icon">
          <IconUndo class="icon-font" />
        </ElCol>
        <ElCol :span="20" class="code-text">
          <div class="font-middle">导出行为审计日志</div>
          <div class="font-little">含切页/工作区关键记录</div>
        </ElCol>
      </ElRow>
    </ElRow>
    <!--
 条形码 - 暂时隐藏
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
    <!--
 二维码 - 暂时隐藏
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
    <!--
 AI绘图 - 暂时隐藏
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
    <!--
 图片填充颜色 - 暂时隐藏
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

<style lang="scss" scoped>
.layout-search {
  margin: 0 auto;
  width: 68%;
  padding: 20px 10px 10px;
}
.poster-flag-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 20px 4px;
  padding: 8px 12px;
  background: #f6f6f6;
  border-radius: 5px;
  border: 1px solid $borderColor;
}
.poster-flag-label {
  font-size: 13px;
  color: #333;
}
.poster-flag-tip {
  margin: 0 20px 16px;
  font-size: 11px;
  color: #909399;
  line-height: 1.4;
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
