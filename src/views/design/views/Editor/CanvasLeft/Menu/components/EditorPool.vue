<script lang="ts" setup>
import { nextTick, onMounted, ref, watch } from 'vue';
import type { UploadInstance, UploadProps, UploadRawFile } from 'element-plus';
import { ElMessage, genFileId } from 'element-plus';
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
import { loadSVGFromString } from 'fabric';
import JsBarCode from 'jsbarcode';
import { PathListItem, ShapePathFormulasKeys } from '@/views/design/types/elements';
import type { PathPoolItem } from '@/views/design/types/elements';
import type { QRCodeType, Template } from '@/views/design/types/canvas';
import { getImageText } from '@/views/design/utils/image';
import type { LinePoolItem } from '@/views/design/configs/lines';
import { LinePoolItems } from '@/views/design/configs/lines';
import { uploadDesignAsset, uploadFile } from '@/views/design/api/file';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const { t } = useI18n();

// 2026-09-14 chenweihua：编辑菜单参考原型：顶部搜索 + 可折叠分组
const searchKeyword = ref('');
const poolBodyRef = ref<HTMLElement | null>(null);
const activeNames = ref(['files', 'text', 'shape', 'biz', 'module', 'system']);

const applySearchFilter = () => {
  nextTick(() => {
    const root = poolBodyRef.value;
    if (!root) return;
    const kw = searchKeyword.value.trim().toLowerCase();
    root.querySelectorAll('.el-col').forEach(col => {
      const el = col as HTMLElement;
      const textContent = (el.textContent || '').toLowerCase();
      el.style.display = !kw || textContent.includes(kw) ? '' : 'none';
    });
    root.querySelectorAll('.el-collapse-item').forEach(item => {
      const el = item as HTMLElement;
      const cols = Array.from(el.querySelectorAll('.el-col')) as HTMLElement[];
      const anyVisible = !kw || cols.some(c => c.style.display !== 'none');
      el.style.display = anyVisible ? '' : 'none';
    });
    if (kw) {
      activeNames.value = ['files', 'text', 'shape', 'biz', 'module', 'system'];
    }
  });
};

watch(searchKeyword, applySearchFilter);
onMounted(applySearchFilter);

const { addTemplate } = useHandleTemplate();
const { setCanvasTransform } = useCanvasScale();
const {
  createQRCodeElement,
  createBarCodeElement,
  createImageElement,
  createTextElement,
  createPathElement,
  createLineElement,
  createArcTextElement,
  createVerticalTextElement,
  createVideoElement,
  createBusinessContainerElement,
  createBusinessComponentElement,
  createShapeElement
} = useHandleCreate();
const codeContent = ref<string>(window.location.href);
const codeSpace = ref<boolean>(true);
const codeError = ref<number>(0);
const uploadRef = ref<UploadInstance>();
const dialogVisible = ref(false);
const isDragging = ref(false); // 拖拽标记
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
const fileAccept = ref('.pdf,.psd,.cdr,.ai,.svg,.jpg,.jpeg,.png,.webp,.json,.mp4');
const uploading = ref(false);
const PathShapeLibs: PathPoolItem[] = [
  {
    viewBox: [200, 200],
    path: 'M 0 0 L 200 0 L 200 200 L 0 200 Z'
  },
  {
    viewBox: [200, 200],
    path: 'M 100 0 L 0 200 L 200 200 L 100 0 Z',
    pathFormula: ShapePathFormulasKeys.TRIANGLE
  },
  {
    viewBox: [200, 200],
    path: 'M 100 0 A 50 50 0 1 1 100 200 A 50 50 0 1 1 100 0 Z'
  }
];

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

// 上传文件
const uploadHandle = async (option: any) => {
  const [canvas] = useCanvas();
  const filename = option.file.name;
  const fileSuffix = filename.split('.').pop();
  if (!fileAccept.value.split(',').includes(`.${fileSuffix}`)) return;
  if (fileSuffix === 'svg') {
    const dataText = await getImageText(option.file);
    const content = await loadSVGFromString(dataText);
    canvas.add(...(content.objects as any));
    canvas.renderAll();
  }
  if (fileSuffix === 'json') {
    const dataText = await getImageText(option.file);
    const template = JSON.parse(dataText);
    addTemplate(template);
  }
  if (['jpg', 'jpeg', 'png', 'webp'].includes(fileSuffix)) {
    uploading.value = true;
    try {
      const url = await uploadDesignAsset(option.file);
      createImageElement(url);
    } catch (e: any) {
      ElMessage.error(e?.message || '图片上传失败');
    }
    uploading.value = false;
    return;
  }
  if (['mp4'].includes(fileSuffix)) {
    uploading.value = true;
    try {
      const url = await uploadDesignAsset(option.file);
      createVideoElement(url);
    } catch (e: any) {
      ElMessage.error(e?.message || '视频上传失败');
    }
    uploading.value = false;
    return;
  }
  // 20260914-chenweihua-pdf/ai 等仍走 parse 出模板；图片已改统一附件
  uploading.value = true;
  const res = await uploadFile(option.file, fileSuffix);
  uploading.value = false;
  if (res && res.data.code === 200) {
    const template = res.data.data as Template;
    if (!template) return;
    await addTemplate(template);
    setCanvasTransform();
  }
};

const handleExceed: UploadProps['onExceed'] = (files: File[]) => {
  uploadRef.value!.clearFiles();
  const file = files[0] as UploadRawFile;
  file.uid = genFileId();
  uploadRef.value!.handleStart(file);
};

// 添加标题文字
const drawText = (fontSize: number, textStyle: 'transverse' | 'direction' = 'transverse', textHollow = false) => {
  createTextElement(fontSize, textStyle, textHollow);
};

// 添加环形文字
const drawArcText = () => {
  createArcTextElement(36);
};

const drawVerticalText = (fontSize: number) => {
  createVerticalTextElement(fontSize);
};

// 添加形状
const drawPath = (shape: PathPoolItem, index?: number) => {
  // 如果是矩形（第一个形状），使用 Rect 类型以支持圆角
  if (index === 0 || shape.path === 'M 0 0 L 200 0 L 200 200 L 0 200 Z') {
    createShapeElement('rect');
  } else {
    createPathElement(shape.path);
  }
};

// 添加线条
const drawLine = (line: LinePoolItem) => {
  const strokeDashArray: [number, number] | undefined = line.style === 'dashed' ? [6, 6] : undefined;
  createLineElement(line.data, line.points[0], line.points[1], strokeDashArray);
};

// 形状拖拽开始
const handleShapeDragStart = (e: DragEvent, shape: PathPoolItem) => {
  if (!e.dataTransfer) return;
  isDragging.value = true; // 设置拖拽标记
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'path',
      data: shape
    })
  );
};

// 鼠标按下
const handleShapeMouseDown = () => {
  isDragging.value = false; // 重置拖拽标记
};

// 鼠标松开
const handleShapeMouseUp = (shape: PathPoolItem, index: number) => {
  // 只有在非拖拽状态下才创建元素（即点击）
  if (!isDragging.value) {
    drawPath(shape, index);
  } else {
    // 延迟重置拖拽标记
    setTimeout(() => {
      isDragging.value = false;
    }, 100);
  }
};

// 线条拖拽开始
const handleLineDragStart = (e: DragEvent, line: LinePoolItem) => {
  if (!e.dataTransfer) return;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'line',
      data: line
    })
  );
};

// 文字拖拽开始
const handleTextDragStart = (
  e: DragEvent,
  fontSize: number,
  textStyle: 'transverse' | 'direction' = 'transverse',
  textHollow = false
) => {
  if (!e.dataTransfer) return;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'text',
      data: { fontSize, textStyle, textHollow }
    })
  );
};

// 环形文字拖拽开始
const handleArcTextDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'arcText',
      data: { fontSize: 36 }
    })
  );
};

// 条形码拖拽开始
const handleBarCodeDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'barcode',
      data: { content: codeContent.value }
    })
  );
};

// 二维码拖拽开始
const handleQRCodeDragStart = (e: DragEvent, type: string) => {
  if (!e.dataTransfer) return;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'qrcode',
      data: { type, content: codeContent.value }
    })
  );
};

// AI抠图拖拽开始
const handleAIImageDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'aiImage',
      data: {}
    })
  );
};

// 业务容器拖拽标记
const isBusinessContainerDragging = ref(false);

// 20260422-新增系统业务组件的拖拽标记
const isBusinessComponentDragging = ref<Record<string, boolean>>({
  page: false,
  menu: false,
  carousel: false,
  app: false,
  folder: false,
  articleList: false,
  search: false,
  serviceHall: false,
  procurement: false,
  employeeService: false,
  appWorkbench: false,
  helpCenter: false,
  projectManage: false,
  contractManage: false,
  hrManage: false,
  appCenter: false,
  homeTemplate: false,
  loginPage: false,
  trainingPlatform: false,
  // 20260428-首页面板业务组件
  userInfoOne: false,
  userInfoTwo: false,
  userInfoThree: false,
  quickApp: false,
  quickApp2: false,
  quickApp3: false,
  recentApp: false,
  businessPanel: false,
  processStart: false,
  flowReport: false,
  comment: false,
  messagePanel1: false,
  messagePanel2: false,
  newsPanel: false,
  newsPanel2: false,
  noticePanel: false,
  noticePanel2: false,
  calendar: false,
  calendar1: false,
  calendar2: false,
  conferencePanel: false,
  conferencePanel2: false,
  projectPanel: false,
  projectPanel2: false,
  taskPanel: false,
  taskPanel1: false,
  taskPanel2: false,
  taskPanel3: false,
  backlogPanel: false,
  backlogPanel2: false,
  workGroup: false,
  keyTask: false,
  fliePanel: false,
  checkIn: false,
  checkIn2: false,
  checkIn3: false,
  checkIn4: false,
  checkInPanel1: false,
  weather: false,
  dataSelector: false,
  tableComponent: false,
  rankingList: false,
  dataCenter: false,
  statistical: false,
  slideshow: false,
  carouselPanel: false,
  // 20260429-思维导图
  mindmap: false,
  addressBook: false,
  addressBook2: false,
  addressBook3: false,
  mealPanel: false,
  dutyManagement: false,
  affairsTopic: false,
  newFlow: false,
  affairsPlatformNav: false
});

// 业务容器鼠标按下
const handleBusinessContainerMouseDown = () => {
  isBusinessContainerDragging.value = false;
};

// 业务容器鼠标松开（点击创建）
const handleBusinessContainerMouseUp = () => {
  if (!isBusinessContainerDragging.value) {
    createBusinessContainerElement();
  } else {
    setTimeout(() => {
      isBusinessContainerDragging.value = false;
    }, 100);
  }
};

// 业务容器拖拽开始
const handleBusinessContainerDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return;
  isBusinessContainerDragging.value = true;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'businessContainer',
      data: {}
    })
  );
};

// 20260318-陈伟华-新增7个独立业务组件的鼠标按下处理
const handleBusinessComponentMouseDown = (contentType: string) => {
  isBusinessComponentDragging.value[contentType] = false;
};

// 20260318-陈伟华-新增7个独立业务组件的鼠标松开（点击创建）处理
const handleBusinessComponentMouseUp = (contentType: string) => {
  if (!isBusinessComponentDragging.value[contentType]) {
    createBusinessComponentElement(contentType as any);
  } else {
    setTimeout(() => {
      isBusinessComponentDragging.value[contentType] = false;
    }, 100);
  }
};

// 20260318-陈伟华-新增7个独立业务组件的拖拽开始处理
const handleBusinessComponentDragStart = (e: DragEvent, contentType: string) => {
  if (!e.dataTransfer) return;
  isBusinessComponentDragging.value[contentType] = true;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(
    'application/json',
    JSON.stringify({
      type: 'businessComponent',
      data: { contentType }
    })
  );
};
</script>

<template>
  <div class="edit-pool">
    <div class="edit-search">
      <ElInput
        v-model="searchKeyword"
        clearable
        :prefix-icon="Search"
        placeholder="搜索组件"
        @input="applySearchFilter"
        @clear="applySearchFilter"
      />
    </div>
    <div ref="poolBodyRef" class="edit-pool-body">
      <ElCollapse v-model="activeNames" class="edit-collapse">
        <ElCollapseItem name="files" class="edit-collapse-item">
          <template #title>
            <span class="edit-collapse-title">{{ $t('message.files') }}</span>
          </template>
          <ElRow :gutter="8" class="mt-10">
            <ElCol :span="6">
              <ElUpload
                ref="uploadRef"
                v-loading="uploading"
                :on-exceed="handleExceed"
                action="http"
                :http-request="uploadHandle"
                :limit="1"
                :accept="fileAccept"
                class="edit-upload"
              >
                <div class="item-box">
                  <span class="item-icon tone-blue"><IconUpload theme="outline" :size="22" :stroke-width="3" /></span>
                  <div class="mt-8px">{{ $t('message.uploadFiles') }}</div>
                </div>
              </ElUpload>
            </ElCol>
          </ElRow>
        </ElCollapseItem>
        <ElCollapseItem name="text" class="edit-collapse-item">
          <template #title>
            <span class="edit-collapse-title">{{ $t('message.text') }}</span>
          </template>
          <ElRow :gutter="8" class="mt-10">
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="drawText(80)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleTextDragStart(e, 80, 'transverse', false)"
              >
                <span class="item-icon tone-blue"><IconH1 theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">{{ $t('message.title') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="drawText(60)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleTextDragStart(e, 60, 'transverse', false)"
              >
                <span class="item-icon tone-blue"><IconH3 theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">{{ $t('message.subtitle') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="drawText(36)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleTextDragStart(e, 36, 'transverse', false)"
              >
                <span class="item-icon tone-blue">
                  <IconTextRotationNone theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">{{ $t('message.horizontalText') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="drawVerticalText(36)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleTextDragStart(e, 36, 'direction', false)"
              >
                <span class="item-icon tone-indigo">
                  <IconTextRotationDown theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">{{ $t('message.verticalText') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="drawText(36, undefined, true)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleTextDragStart(e, 36, 'transverse', true)"
              >
                <span class="item-icon tone-gray"><IconText theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">{{ $t('message.hollowOutText') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="drawArcText"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleArcTextDragStart(e)"
              >
                <span class="item-icon tone-orange">
                  <IconDistortion theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">{{ $t('message.circularText') }}</div>
              </div>
            </ElCol>
          </ElRow>
        </ElCollapseItem>
        <ElCollapseItem name="shape" class="edit-collapse-item">
          <template #title>
            <span class="edit-collapse-title">{{ $t('message.shape') }}</span>
          </template>
          <ElRow :gutter="8" class="mt-10">
            <ElCol v-for="(shape, index) in PathShapeLibs" :key="index" :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleShapeMouseDown"
                @mouseup="handleShapeMouseUp(shape, index)"
                @dragstart="e => handleShapeDragStart(e, shape)"
              >
                <span class="item-icon tone-gray">
                  <svg overflow="visible" width="22" height="22">
                    <g
                      :transform="`scale(${22 / shape.viewBox[0]}, ${22 / shape.viewBox[1]}) translate(0,0) matrix(1,0,0,1,0,0)`"
                    >
                      <path
                        class="shape-path"
                        :class="{ outlined: shape.outlined }"
                        vector-effect="non-scaling-stroke"
                        stroke-linecap="butt"
                        stroke-miterlimit="8"
                        :fill="shape.outlined ? '#5b6b8a' : 'transparent'"
                        :stroke="shape.outlined ? 'transparent' : '#5b6b8a'"
                        stroke-width="1.5"
                        :d="shape.path"
                      ></path>
                    </g>
                  </svg>
                </span>
              </div>
            </ElCol>
            <!-- 20260318-陈伟华-业务容器（保留原入口，供老项目使用） -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessContainerMouseDown"
                @mouseup="handleBusinessContainerMouseUp"
                @dragstart="handleBusinessContainerDragStart"
              >
                <span class="item-icon tone-gray"><IconLayers theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">业务容器</div>
              </div>
            </ElCol>

            <!-- 20260318-陈伟华-新增7个独立业务组件 -->
            <!-- 页面 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('page')"
                @mouseup="handleBusinessComponentMouseUp('page')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'page')"
              >
                <span class="item-icon tone-blue">
                  <IconPageTemplate theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">页面</div>
              </div>
            </ElCol>
            <!-- 菜单 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('menu')"
                @mouseup="handleBusinessComponentMouseUp('menu')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'menu')"
              >
                <span class="item-icon tone-blue">
                  <IconHamburgerButton theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">菜单</div>
              </div>
            </ElCol>
            <!-- 轮播图 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('carousel')"
                @mouseup="handleBusinessComponentMouseUp('carousel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'carousel')"
              >
                <span class="item-icon tone-blue"><IconShuffleOne theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">轮播图</div>
              </div>
            </ElCol>
            <!-- 应用 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('app')"
                @mouseup="handleBusinessComponentMouseUp('app')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'app')"
              >
                <span class="item-icon tone-blue">
                  <IconAllApplication theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">应用</div>
              </div>
            </ElCol>
            <!-- 文件 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('folder')"
                @mouseup="handleBusinessComponentMouseUp('folder')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'folder')"
              >
                <span class="item-icon tone-blue">
                  <IconFolderClose theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">文件</div>
              </div>
            </ElCol>
            <!-- 文章列表 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('articleList')"
                @mouseup="handleBusinessComponentMouseUp('articleList')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'articleList')"
              >
                <span class="item-icon tone-blue"><IconListView theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">文章列表</div>
              </div>
            </ElCol>
            <!-- 搜索 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('search')"
                @mouseup="handleBusinessComponentMouseUp('search')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'search')"
              >
                <span class="item-icon tone-blue">
                  <IconPreviewOpen theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">搜索</div>
              </div>
            </ElCol>
            <ElCol v-for="(line, j) in LinePoolItems" :key="j" :span="6" @click="drawLine(line)">
              <div class="item-box" draggable="true" @dragstart="e => handleLineDragStart(e, line)">
                <span class="item-icon tone-gray">
                  <svg overflow="visible" width="22" height="22">
                    <defs>
                      <LinePointMarker
                        v-if="line.points[0]"
                        :id="`preset-line-${j}`"
                        class="line-marker"
                        position="start"
                        :type="line.points[0]"
                        color="currentColor"
                        :base-size="2"
                      />
                      <LinePointMarker
                        v-if="line.points[1]"
                        :id="`preset-line-${j}`"
                        class="line-marker"
                        position="end"
                        :type="line.points[1]"
                        color="currentColor"
                        :base-size="2"
                      />
                    </defs>
                    <path
                      class="line-path"
                      :d="line.path"
                      stroke="#999"
                      fill="none"
                      stroke-width="2"
                      :stroke-dasharray="line.style === 'solid' ? '0, 0' : '4, 1'"
                      :marker-start="line.points[0] ? `url(#${`preset-line-${j}`}-${line.points[0]}-start)` : ''"
                      :marker-end="line.points[1] ? `url(#${`preset-line-${j}`}-${line.points[1]}-end)` : ''"
                    ></path>
                  </svg>
                </span>
              </div>
            </ElCol>
          </ElRow>
        </ElCollapseItem>
        <!-- 20260428-新增首页面板业务组件分类 -->
        <ElCollapseItem name="biz" class="edit-collapse-item">
          <template #title><span class="edit-collapse-title">业务组件</span></template>
          <ElRow :gutter="8" class="mt-10">
            <!-- 用户信息类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('userInfoOne')"
                @mouseup="handleBusinessComponentMouseUp('userInfoOne')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'userInfoOne')"
              >
                <span class="item-icon tone-blue"><IconPeoples theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">用户信息1</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('userInfoTwo')"
                @mouseup="handleBusinessComponentMouseUp('userInfoTwo')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'userInfoTwo')"
              >
                <span class="item-icon tone-green"><IconPeoples theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">用户信息2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('userInfoThree')"
                @mouseup="handleBusinessComponentMouseUp('userInfoThree')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'userInfoThree')"
              >
                <span class="item-icon tone-orange"><IconPeoples theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">用户信息3</div>
              </div>
            </ElCol>
            <!-- 快捷入口类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('quickApp')"
                @mouseup="handleBusinessComponentMouseUp('quickApp')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'quickApp')"
              >
                <span class="item-icon tone-blue">
                  <IconAllApplication theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">快捷应用</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('quickApp2')"
                @mouseup="handleBusinessComponentMouseUp('quickApp2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'quickApp2')"
              >
                <span class="item-icon tone-green">
                  <IconAllApplication theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">快捷应用2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('quickApp3')"
                @mouseup="handleBusinessComponentMouseUp('quickApp3')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'quickApp3')"
              >
                <span class="item-icon tone-orange">
                  <IconAllApplication theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">快捷应用3</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('recentApp')"
                @mouseup="handleBusinessComponentMouseUp('recentApp')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'recentApp')"
              >
                <span class="item-icon tone-orange">
                  <IconStopwatchStart theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">最近应用</div>
              </div>
            </ElCol>
            <!-- 业务流程类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('businessPanel')"
                @mouseup="handleBusinessComponentMouseUp('businessPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'businessPanel')"
              >
                <span class="item-icon tone-blue"><IconCheckOne theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">业务面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('processStart')"
                @mouseup="handleBusinessComponentMouseUp('processStart')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'processStart')"
              >
                <span class="item-icon tone-green"><IconPlayOne theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">新建流程</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('flowReport')"
                @mouseup="handleBusinessComponentMouseUp('flowReport')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'flowReport')"
              >
                <span class="item-icon tone-orange">
                  <IconChartHistogram theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">流程报表</div>
              </div>
            </ElCol>
            <!-- 消息资讯类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('comment')"
                @mouseup="handleBusinessComponentMouseUp('comment')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'comment')"
              >
                <span class="item-icon tone-gray"><IconQuote theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">评论</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('messagePanel1')"
                @mouseup="handleBusinessComponentMouseUp('messagePanel1')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'messagePanel1')"
              >
                <span class="item-icon tone-blue"><IconMail theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">消息面板1</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('messagePanel2')"
                @mouseup="handleBusinessComponentMouseUp('messagePanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'messagePanel2')"
              >
                <span class="item-icon tone-green"><IconMail theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">消息面板2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('newsPanel')"
                @mouseup="handleBusinessComponentMouseUp('newsPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'newsPanel')"
              >
                <span class="item-icon tone-blue"><IconListView theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">新闻面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('newsPanel2')"
                @mouseup="handleBusinessComponentMouseUp('newsPanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'newsPanel2')"
              >
                <span class="item-icon tone-indigo"><IconListView theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">新闻面板2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('noticePanel')"
                @mouseup="handleBusinessComponentMouseUp('noticePanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'noticePanel')"
              >
                <span class="item-icon tone-orange">
                  <IconVolumeNotice theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">公告面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('noticePanel2')"
                @mouseup="handleBusinessComponentMouseUp('noticePanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'noticePanel2')"
              >
                <span class="item-icon tone-red">
                  <IconVolumeNotice theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">公告面板2</div>
              </div>
            </ElCol>
            <!-- 日历类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('calendar')"
                @mouseup="handleBusinessComponentMouseUp('calendar')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'calendar')"
              >
                <span class="item-icon tone-blue">
                  <IconStopwatchStart theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">日历</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('calendar1')"
                @mouseup="handleBusinessComponentMouseUp('calendar1')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'calendar1')"
              >
                <span class="item-icon tone-green">
                  <IconStopwatchStart theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">日历1</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('calendar2')"
                @mouseup="handleBusinessComponentMouseUp('calendar2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'calendar2')"
              >
                <span class="item-icon tone-orange">
                  <IconStopwatchStart theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">日历2</div>
              </div>
            </ElCol>
            <!-- 会议类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('conferencePanel')"
                @mouseup="handleBusinessComponentMouseUp('conferencePanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'conferencePanel')"
              >
                <span class="item-icon tone-blue"><IconPeoples theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">会议面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('conferencePanel2')"
                @mouseup="handleBusinessComponentMouseUp('conferencePanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'conferencePanel2')"
              >
                <span class="item-icon tone-indigo"><IconPeoples theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">会议面板2</div>
              </div>
            </ElCol>
            <!-- 项目类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('projectPanel')"
                @mouseup="handleBusinessComponentMouseUp('projectPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'projectPanel')"
              >
                <span class="item-icon tone-blue"><IconPpt theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">项目面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('projectPanel2')"
                @mouseup="handleBusinessComponentMouseUp('projectPanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'projectPanel2')"
              >
                <span class="item-icon tone-green"><IconPpt theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">项目面板2</div>
              </div>
            </ElCol>
            <!-- 任务类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('taskPanel')"
                @mouseup="handleBusinessComponentMouseUp('taskPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'taskPanel')"
              >
                <span class="item-icon tone-blue">
                  <IconOrderedList theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">任务面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('taskPanel1')"
                @mouseup="handleBusinessComponentMouseUp('taskPanel1')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'taskPanel1')"
              >
                <span class="item-icon tone-green">
                  <IconOrderedList theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">任务面板1</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('taskPanel2')"
                @mouseup="handleBusinessComponentMouseUp('taskPanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'taskPanel2')"
              >
                <span class="item-icon tone-orange">
                  <IconOrderedList theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">任务面板2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('taskPanel3')"
                @mouseup="handleBusinessComponentMouseUp('taskPanel3')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'taskPanel3')"
              >
                <span class="item-icon tone-indigo">
                  <IconOrderedList theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">我的任务</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('backlogPanel')"
                @mouseup="handleBusinessComponentMouseUp('backlogPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'backlogPanel')"
              >
                <span class="item-icon tone-blue"><IconList theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">待办面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('backlogPanel2')"
                @mouseup="handleBusinessComponentMouseUp('backlogPanel2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'backlogPanel2')"
              >
                <span class="item-icon tone-green"><IconList theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">待办事项</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('workGroup')"
                @mouseup="handleBusinessComponentMouseUp('workGroup')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'workGroup')"
              >
                <span class="item-icon tone-blue"><IconGroup theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">工作小组</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('keyTask')"
                @mouseup="handleBusinessComponentMouseUp('keyTask')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'keyTask')"
              >
                <span class="item-icon tone-orange">
                  <IconHighLight theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">重点任务</div>
              </div>
            </ElCol>
            <!-- 文件类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('fliePanel')"
                @mouseup="handleBusinessComponentMouseUp('fliePanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'fliePanel')"
              >
                <span class="item-icon tone-blue">
                  <IconFolderClose theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">文件面板</div>
              </div>
            </ElCol>
            <!-- 考勤类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('checkIn')"
                @mouseup="handleBusinessComponentMouseUp('checkIn')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'checkIn')"
              >
                <span class="item-icon tone-blue"><IconClickTap theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">考勤打卡</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('checkIn2')"
                @mouseup="handleBusinessComponentMouseUp('checkIn2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'checkIn2')"
              >
                <span class="item-icon tone-green"><IconClickTap theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">考勤打卡2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('checkIn3')"
                @mouseup="handleBusinessComponentMouseUp('checkIn3')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'checkIn3')"
              >
                <span class="item-icon tone-orange"><IconClickTap theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">考勤打卡3</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('checkIn4')"
                @mouseup="handleBusinessComponentMouseUp('checkIn4')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'checkIn4')"
              >
                <span class="item-icon tone-indigo"><IconClickTap theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">考勤打卡4</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('checkInPanel1')"
                @mouseup="handleBusinessComponentMouseUp('checkInPanel1')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'checkInPanel1')"
              >
                <span class="item-icon tone-purple"><IconClickTap theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">考勤面板1</div>
              </div>
            </ElCol>
            <!-- 天气数据类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('weather')"
                @mouseup="handleBusinessComponentMouseUp('weather')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'weather')"
              >
                <span class="item-icon tone-orange"><IconTheme theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">天气</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('dataSelector')"
                @mouseup="handleBusinessComponentMouseUp('dataSelector')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'dataSelector')"
              >
                <span class="item-icon tone-blue">
                  <IconTransferData theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">数据选择</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('tableComponent')"
                @mouseup="handleBusinessComponentMouseUp('tableComponent')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'tableComponent')"
              >
                <span class="item-icon tone-blue">
                  <IconInsertTable theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">表格组件</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('rankingList')"
                @mouseup="handleBusinessComponentMouseUp('rankingList')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'rankingList')"
              >
                <span class="item-icon tone-orange">
                  <IconChartProportion theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">排行榜</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('dataCenter')"
                @mouseup="handleBusinessComponentMouseUp('dataCenter')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'dataCenter')"
              >
                <span class="item-icon tone-blue"><IconChartPie theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">数据中心</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('statistical')"
                @mouseup="handleBusinessComponentMouseUp('statistical')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'statistical')"
              >
                <span class="item-icon tone-green"><IconChartLine theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">统计分析</div>
              </div>
            </ElCol>
            <!-- 展示类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('slideshow')"
                @mouseup="handleBusinessComponentMouseUp('slideshow')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'slideshow')"
              >
                <span class="item-icon tone-blue"><IconPicture theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">轮播展示</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('carouselPanel')"
                @mouseup="handleBusinessComponentMouseUp('carouselPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'carouselPanel')"
              >
                <span class="item-icon tone-indigo">
                  <IconShuffleOne theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">轮播图</div>
              </div>
            </ElCol>
            <!-- 图表类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('mindmap')"
                @mouseup="handleBusinessComponentMouseUp('mindmap')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'mindmap')"
              >
                <span class="item-icon tone-blue"><IconConnection theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">思维导图</div>
              </div>
            </ElCol>
            <!-- 通讯录类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('addressBook')"
                @mouseup="handleBusinessComponentMouseUp('addressBook')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'addressBook')"
              >
                <span class="item-icon tone-blue"><IconIdCard theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">通讯录</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('addressBook2')"
                @mouseup="handleBusinessComponentMouseUp('addressBook2')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'addressBook2')"
              >
                <span class="item-icon tone-green"><IconIdCard theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">通讯录2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('addressBook3')"
                @mouseup="handleBusinessComponentMouseUp('addressBook3')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'addressBook3')"
              >
                <span class="item-icon tone-orange"><IconIdCard theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">通讯录3</div>
              </div>
            </ElCol>
            <!-- 生活服务类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('mealPanel')"
                @mouseup="handleBusinessComponentMouseUp('mealPanel')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'mealPanel')"
              >
                <span class="item-icon tone-orange"><IconHome theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">用餐面板</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('dutyManagement')"
                @mouseup="handleBusinessComponentMouseUp('dutyManagement')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'dutyManagement')"
              >
                <span class="item-icon tone-blue"><IconShield theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">值班管理</div>
              </div>
            </ElCol>
            <!-- 办事专题类 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('affairsTopic')"
                @mouseup="handleBusinessComponentMouseUp('affairsTopic')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'affairsTopic')"
              >
                <span class="item-icon tone-blue"><IconEdit theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">办事专题</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('newFlow')"
                @mouseup="handleBusinessComponentMouseUp('newFlow')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'newFlow')"
              >
                <span class="item-icon tone-green">
                  <IconNewlybuild theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">新建流程2</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('affairsPlatformNav')"
                @mouseup="handleBusinessComponentMouseUp('affairsPlatformNav')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'affairsPlatformNav')"
              >
                <span class="item-icon tone-blue"><IconNavigation theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">平台导航</div>
              </div>
            </ElCol>
            <!-- 20260822-工作台卡片业务组件（/wecom/workbench 8 张卡片） -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('carouselBanner')"
                @mouseup="handleBusinessComponentMouseUp('carouselBanner')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'carouselBanner')"
              >
                <span class="item-icon tone-blue"><IconPicture theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">轮播横幅</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('solidBanner')"
                @mouseup="handleBusinessComponentMouseUp('solidBanner')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'solidBanner')"
              >
                <span class="item-icon tone-indigo"><IconFill theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">纯色横幅</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('dynamicData')"
                @mouseup="handleBusinessComponentMouseUp('dynamicData')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'dynamicData')"
              >
                <span class="item-icon tone-green">
                  <IconChartHistogramOne theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">动态数据</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('todoData')"
                @mouseup="handleBusinessComponentMouseUp('todoData')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'todoData')"
              >
                <span class="item-icon tone-orange"><IconCheckOne theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">待办数据</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('noticeColumn')"
                @mouseup="handleBusinessComponentMouseUp('noticeColumn')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'noticeColumn')"
              >
                <span class="item-icon tone-gray"><IconCopyOne theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">信息栏目</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('quickEntry')"
                @mouseup="handleBusinessComponentMouseUp('quickEntry')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'quickEntry')"
              >
                <span class="item-icon tone-blue">
                  <IconAllApplication theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">常用入口</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('systemApps')"
                @mouseup="handleBusinessComponentMouseUp('systemApps')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'systemApps')"
              >
                <span class="item-icon tone-green">
                  <IconApplicationMenu theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">系统应用</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('commonMaterials')"
                @mouseup="handleBusinessComponentMouseUp('commonMaterials')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'commonMaterials')"
              >
                <span class="item-icon tone-orange">
                  <IconFolderClose theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">常用资料</div>
              </div>
            </ElCol>
          </ElRow>
        </ElCollapseItem>
        <ElCollapseItem name="module" class="edit-collapse-item">
          <template #title>
            <span class="edit-collapse-title">{{ $t('message.module') }}</span>
          </template>
          <ElRow :gutter="8" class="mt-10">
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="createBarElement"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleBarCodeDragStart(e)"
              >
                <span class="item-icon tone-blue"><IconPayCodeTwo theme="outline" :size="22" :stroke-width="3" /></span>
                <div class="mt-5px">{{ $t('message.barCode') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="createQRElement('A1')"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleQRCodeDragStart(e, 'A1')"
              >
                <span class="item-icon tone-blue">
                  <IconTwoDimensionalCodeTwo theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">{{ $t('message.QRCode') }}</div>
              </div>
            </ElCol>
            <ElCol :span="6">
              <div
                class="item-box"
                role="button"
                tabindex="0"
                draggable="true"
                @click="openUpload"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @dragstart="e => handleAIImageDragStart(e)"
              >
                <span class="item-icon tone-purple">
                  <IconMagicWand theme="outline" :size="22" :stroke-width="3" />
                </span>
                <div class="mt-5px">{{ $t('message.AICutoutImage') }}</div>
              </div>
            </ElCol>
          </ElRow>
        </ElCollapseItem>
        <!-- 20260422-新增系统业务组件 -->
        <ElCollapseItem name="system" class="edit-collapse-item">
          <template #title><span class="edit-collapse-title">系统</span></template>
          <ElRow :gutter="8" class="mt-10">
            <!-- 办事大厅 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('serviceHall')"
                @mouseup="handleBusinessComponentMouseUp('serviceHall')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'serviceHall')"
              >
                <span class="item-icon tone-blue"><IconGuideBoard theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">办事大厅</div>
              </div>
            </ElCol>
            <!-- 招标采购 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('procurement')"
                @mouseup="handleBusinessComponentMouseUp('procurement')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'procurement')"
              >
                <span class="item-icon tone-orange"><IconPpt theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">招标采购</div>
              </div>
            </ElCol>
            <!-- 自助大厅 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('employeeService')"
                @mouseup="handleBusinessComponentMouseUp('employeeService')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'employeeService')"
              >
                <span class="item-icon tone-blue">
                  <IconApplicationMenu theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">自助大厅</div>
              </div>
            </ElCol>
            <!-- 应用工作台 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('appWorkbench')"
                @mouseup="handleBusinessComponentMouseUp('appWorkbench')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'appWorkbench')"
              >
                <span class="item-icon tone-indigo">
                  <IconAllApplication theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">应用工作台</div>
              </div>
            </ElCol>
            <!-- 帮助中心 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('helpCenter')"
                @mouseup="handleBusinessComponentMouseUp('helpCenter')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'helpCenter')"
              >
                <span class="item-icon tone-blue"><IconHelpcenter theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">帮助中心</div>
              </div>
            </ElCol>
            <!-- 项目管理 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('projectManage')"
                @mouseup="handleBusinessComponentMouseUp('projectManage')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'projectManage')"
              >
                <span class="item-icon tone-blue"><IconPpt theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">项目管理</div>
              </div>
            </ElCol>
            <!-- 合同管理 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('contractManage')"
                @mouseup="handleBusinessComponentMouseUp('contractManage')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'contractManage')"
              >
                <span class="item-icon tone-green"><IconCopyOne theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">合同管理</div>
              </div>
            </ElCol>
            <!-- 人事系统 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('hrManage')"
                @mouseup="handleBusinessComponentMouseUp('hrManage')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'hrManage')"
              >
                <span class="item-icon tone-purple"><IconPeoples theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">人事系统</div>
              </div>
            </ElCol>
            <!-- 应用中心 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('appCenter')"
                @mouseup="handleBusinessComponentMouseUp('appCenter')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'appCenter')"
              >
                <span class="item-icon tone-blue">
                  <IconApplicationMenu theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">应用中心</div>
              </div>
            </ElCol>
            <!-- 主页模板 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('homeTemplate')"
                @mouseup="handleBusinessComponentMouseUp('homeTemplate')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'homeTemplate')"
              >
                <span class="item-icon tone-blue"><IconHome theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">主页模板</div>
              </div>
            </ElCol>
            <!-- 登录页面 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('loginPage')"
                @mouseup="handleBusinessComponentMouseUp('loginPage')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'loginPage')"
              >
                <span class="item-icon tone-blue"><IconLock theme="outline" :size="20" :stroke-width="3" /></span>
                <div class="mt-5px">登录页面</div>
              </div>
            </ElCol>
            <!-- 培训平台 -->
            <ElCol :span="6">
              <div
                class="item-box"
                draggable="true"
                @mousedown="handleBusinessComponentMouseDown('trainingPlatform')"
                @mouseup="handleBusinessComponentMouseUp('trainingPlatform')"
                @dragstart="e => handleBusinessComponentDragStart(e, 'trainingPlatform')"
              >
                <span class="item-icon tone-blue">
                  <IconGraphicDesign theme="outline" :size="20" :stroke-width="3" />
                </span>
                <div class="mt-5px">培训平台</div>
              </div>
            </ElCol>
          </ElRow>
        </ElCollapseItem>
      </ElCollapse>
    </div>
    <ImageMatting :visible="dialogVisible" @close="closeUpload" />
  </div>
</template>

<style lang="scss" scoped>
.edit-pool {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 40px);
  overflow: hidden;
  background: #fff;
}
.edit-search {
  flex-shrink: 0;
  padding: 12px 14px 8px;
}
.edit-pool-body {
  flex: 1;
  overflow: auto;
  padding: 0 8px 16px;
}
.edit-collapse {
  border: none;
  --el-collapse-header-height: 40px;
}
.edit-collapse-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2329;
}
.mt-10 {
  margin-top: 4px;
}
.item-box {
  background-color: #f5f6f8;
  border-radius: 12px;
  padding: 10px 2px 8px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  flex-direction: column;
  font-size: 11px;
  line-height: 1.25;
  color: #4e5969;
  margin-bottom: 8px;
  min-height: 70px;
  box-sizing: border-box;
  transition:
    background-color 0.15s ease,
    transform 0.15s ease,
    box-shadow 0.15s ease;
  user-select: none;
  overflow: hidden;
  &:hover {
    background-color: #ebedf0;
    /* 20260914-chenweihua-Figma 风格：hover 保留主题蓝描边，反馈更精致。
       Apple 扁平化叠加：微抬升 1px + 柔和浮起投影，卡片浮起感 */
    box-shadow:
      0 4px 12px rgba(0, 0, 0, 0.1),
      0 0 0 1px rgba(13, 153, 255, 0.35);
    transform: translateY(-1px);
  }
  &:active {
    transform: scale(0.97);
  }
}
.item-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  box-shadow: 0 1px 2px rgba(31, 35, 41, 0.06);
  color: #3370ff;
  flex-shrink: 0;
  :deep(svg) {
    display: block;
  }
  // IconPark outline 默认 fill 色，按色板覆盖更统一
  :deep(svg path),
  :deep(svg circle),
  :deep(svg rect),
  :deep(svg line),
  :deep(svg polyline),
  :deep(svg polygon) {
    stroke: currentColor !important;
  }
  &.tone-blue {
    color: #3370ff;
    background: linear-gradient(180deg, #f3f7ff 0%, #fff 100%);
  }
  &.tone-indigo {
    color: #4c51f0;
    background: linear-gradient(180deg, #f3f3ff 0%, #fff 100%);
  }
  &.tone-green {
    color: #2f9e44;
    background: linear-gradient(180deg, #f1faf3 0%, #fff 100%);
  }
  &.tone-orange {
    color: #f08c00;
    background: linear-gradient(180deg, #fff8eb 0%, #fff 100%);
  }
  &.tone-red {
    color: #e03131;
    background: linear-gradient(180deg, #fff1f0 0%, #fff 100%);
  }
  &.tone-purple {
    color: #7950f2;
    background: linear-gradient(180deg, #f5f0ff 0%, #fff 100%);
  }
  &.tone-gray {
    color: #5b6b8a;
    background: linear-gradient(180deg, #f5f6f8 0%, #fff 100%);
  }
}
.mt-5px,
.mt-8px {
  margin-top: 6px;
  max-width: 100%;
  padding: 0 1px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  letter-spacing: -0.02em;
  word-break: keep-all;
}
.edit-upload {
  .item-box {
    width: 100%;
  }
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
  height: 20px;
}
:deep(.edit-upload .el-upload) {
  width: 100%;
}
:deep(.edit-collapse .el-collapse-item__header) {
  border: none;
  background: transparent;
  padding: 0 6px;
  height: 40px;
  line-height: 40px;
  font-size: 14px;
  color: #1f2329;
}
:deep(.edit-collapse .el-collapse-item__wrap) {
  border: none;
  background: transparent;
}
:deep(.edit-collapse .el-collapse-item__content) {
  padding: 0 6px 8px;
}
:deep(.edit-collapse .el-collapse-item__arrow) {
  margin: 0 0 0 6px;
  color: #86909c;
}
:deep(.edit-search .el-input__wrapper) {
  /* 20260914-chenweihua-Apple 扁平化：搜索框圆角 10px、清透灰底 + 细内描边，近 iOS 搜索栏。
     不用 !important，保留 EP focus 态内描边反馈 */
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
  background: #f6f7f9;
}
</style>
