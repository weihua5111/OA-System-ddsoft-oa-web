<script setup lang="tsx">
/**
 * PDF 预览组件
 *
 * 使用 PDF.js 进行 PDF 文档预览，支持：
 * - 分批流式加载大文件
 * - Office 文档转 PDF 预览
 * - 自适应缩放
 */
import { ref, shallowRef, onMounted, nextTick, computed } from 'vue';
import { NSpin, NEmpty, NButton, useMessage } from 'naive-ui';

import { request } from '@/service/request';
import type { FileInfo, PdfPageItem, PdfLoadConfig } from './file-preview-types';

defineOptions({
  name: 'PdfPreview'
});

interface Props {
  /** 文件ID */
  fileId: string | number;
  /** 文件信息 */
  fileInfo?: FileInfo;
  /** 加载配置 */
  config?: PdfLoadConfig;
  /** 高度 */
  height?: string | number;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({
    batchSize: 10,
    forceFullLoad: false,
    scale: 1.0
  }),
  height: 600
});

const emit = defineEmits<{
  (e: 'fallback'): void;
  (e: 'loaded'): void;
  (e: 'error', error: Error): void;
}>();

const message = useMessage();

// 状态
const pdfLoading = ref(true);
const pdfPages = shallowRef<PdfPageItem[]>([]);
const currentBatchStart = ref(1);
const isOfficeFile = ref(false);
const showCover = ref(false);
const errorMessage = ref('');

// 配置
const batchSize = computed(() => props.config?.batchSize || 10);
const pdfScale = ref(props.config?.scale || 1.0);

// DOM refs
const pdfViewerRef = ref<HTMLDivElement | null>(null);
const canvasRefs = shallowRef<Record<string, HTMLCanvasElement>>({});

// PDF.js 全局对象类型
declare global {
  interface Window {
    pdfjsLib: any;
    pdfjsWorker: any;
  }
}

/**
 * 加载 PDF.js 库
 */
async function loadPdfJs(): Promise<boolean> {
  return new Promise(async (resolve) => {
    // 如果已加载，直接返回
    if (window.pdfjsLib && window.pdfjsLib.getDocument) {
      resolve(true);
      return;
    }

    const timestamp = Date.now();
    const localPaths = {
      main: `/js/pdf.min.js?v=${timestamp}`,
      worker: `/js/pdf.worker.min.js?v=${timestamp}`
    };

    const cdnPaths = {
      main: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js?v=${timestamp}`,
      worker: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js?v=${timestamp}`
    };

    // 尝试加载
    const tryLoad = (paths: typeof localPaths, source: string): Promise<boolean> => {
      return new Promise((res, rej) => {
        const script = document.createElement('script');
        script.src = paths.main;
        const startTime = Date.now();

        script.onload = () => {
          setTimeout(() => {
            if (window.pdfjsLib && window.pdfjsLib.getDocument) {
              window.pdfjsLib.GlobalWorkerOptions.workerSrc = paths.worker;
              res(true);
            } else {
              rej(new Error('PDF.js 初始化失败'));
            }
          }, 200);
        };

        script.onerror = () => {
          console.warn(`PDF.js ${source} 加载失败`);
          rej(new Error(`${source} 加载失败`));
        };

        // 超时
        const timeout = source === '本地' ? 3000 : 10000;
        setTimeout(() => {
          if (!window.pdfjsLib) {
            rej(new Error(`${source} 加载超时`));
          }
        }, timeout);

        document.head.appendChild(script);
      });
    };

    try {
      await tryLoad(localPaths, '本地');
      resolve(true);
    } catch (localError) {
      try {
        await tryLoad(cdnPaths, 'CDN');
        resolve(true);
      } catch (cdnError) {
        console.error('PDF.js 加载失败:', localError, cdnError);
        resolve(false);
      }
    }
  });
}

/**
 * 初始化 PDF 预览
 */
async function initPdfViewer() {
  if (!props.fileId) {
    errorMessage.value = '文件ID无效';
    pdfLoading.value = false;
    return;
  }

  pdfLoading.value = true;
  pdfPages.value = [];
  currentBatchStart.value = 1;

  // 检查是否为 Office 文件
  if (props.fileInfo?.fileShowName) {
    isOfficeFile.value = /\.(doc|docx|ppt|pptx|xls|xlsx)$/i.test(props.fileInfo.fileShowName);
  }

  // 加载 PDF.js
  const loaded = await loadPdfJs();
  if (!loaded) {
    message.warning('PDF预览组件加载失败，将切换为兼容预览模式');
    emit('fallback');
    return;
  }

  // 开始加载第一批
  await loadPdfBatch(props.fileId, 1);
}

/**
 * 加载指定批次的 PDF
 */
async function loadPdfBatch(fileId: string | number, startPage: number) {
  try {
    const endPage = startPage + batchSize.value - 1;
    // Office 文件使用分页参数，原生 PDF 一次性加载全部
    const pageRange = isOfficeFile.value ? `${startPage}-${endPage}` : undefined;

    console.log(`开始加载批次: ${pageRange || '全量'}`);

    const response = await request<ArrayBuffer>({
      url: '/fe/file_manager/preview/onlinePreview',
      method: 'get',
      params: { fileId, pageRange },
      responseType: 'arraybuffer',
      timeout: 600000
    });

    const arrayBuffer = response;
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      console.log('批次加载结束：返回空数据');
      pdfLoading.value = false;
      return;
    }

    // 解析 PDF
    const getDocument = window.pdfjsLib.getDocument || window.pdfjsLib.PDFDocument;
    const loadingTask = getDocument({
      data: arrayBuffer,
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true
    });

    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    console.log(`批次解析成功，页数: ${numPages}`);

    if (numPages === 0) {
      pdfLoading.value = false;
      return;
    }

    // 首屏加载完即可隐藏 loading
    if (startPage === 1) {
      pdfLoading.value = false;
    }

    // 创建新页面任务
    const newPages: PdfPageItem[] = [];
    for (let i = 1; i <= numPages; i++) {
      newPages.push({
        pdfDoc: pdf,
        pageIndex: i,
        uniqueId: `batch_${startPage}_page_${i}`
      });
    }

    // 追加到总页面列表
    pdfPages.value = [...pdfPages.value, ...newPages];

    // 渲染新页面
    await nextTick();
    for (const pageItem of newPages) {
      await renderPdfPage(pageItem);
      await new Promise(r => setTimeout(r, 10));
    }

    // 继续加载下一批
    if (isOfficeFile.value && numPages >= batchSize.value) {
      setTimeout(() => {
        loadPdfBatch(fileId, startPage + batchSize.value);
      }, 500);
    } else {
      emit('loaded');
    }
  } catch (error: any) {
    console.error('批次加载失败:', error);

    // 第一批加载失败时降级
    if (startPage === 1) {
      let msg = '预览加载失败，将切换为兼容模式';
      if (error.response?.data) {
        try {
          const json = typeof error.response.data === 'string'
            ? JSON.parse(error.response.data)
            : error.response.data;
          msg = json.message || json.msg || msg;
        } catch (_) {}
      }
      message.warning(msg);
      emit('fallback');
    }
    emit('error', error);
  }
}

/**
 * 渲染单个 PDF 页面
 */
async function renderPdfPage(pageItem: PdfPageItem) {
  try {
    const { pdfDoc, pageIndex, uniqueId } = pageItem;
    const page = await pdfDoc.getPage(pageIndex);

    // 计算缩放
    const containerWidth = (pdfViewerRef.value?.clientWidth || 800) - 40;
    const originalViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.5, containerWidth / originalViewport.width);
    const viewport = page.getViewport({ scale });

    // 获取 canvas
    const canvas = canvasRefs.value[uniqueId] || document.querySelector(`[data-canvas-id="${uniqueId}"]`) as HTMLCanvasElement;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    const renderContext = {
      canvasContext: context,
      viewport: viewport
    };

    await page.render(renderContext).promise;
  } catch (e) {
    console.error('页面渲染失败:', e);
  }
}

// 处理封面图加载失败
function handleCoverError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.style.display = 'none';
}

// 计算内容高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? props.height : parseInt(props.height) || 600;
  return {
    height: `${h}px`
  };
});

onMounted(() => {
  initPdfViewer();
});

// 暴露方法
defineExpose({
  reload: initPdfViewer
});
</script>

<template>
  <div class="pdf-preview-container">
    <!-- PDF 预览区域 -->
    <div
      v-if="pdfPages.length > 0 || pdfLoading"
      ref="pdfViewerRef"
      class="pdf-viewer"
      :style="contentHeightStyle"
    >
      <!-- 加载状态 -->
      <div v-if="pdfLoading && pdfPages.length === 0" class="pdf-loading">
        <div class="loading-cover" v-if="showCover && fileInfo?.libraryThumbnailPath">
          <img
            :src="fileInfo.libraryThumbnailPath"
            @error="handleCoverError"
            alt="封面"
          />
        </div>
        <div class="loading-tip">
          <NSpin size="large" />
          <div class="loading-text">正在云端转换格式...</div>
          <div class="loading-subtext">大文件正在分批加载，请稍候</div>
        </div>
      </div>

      <!-- 继续加载提示 -->
      <div v-if="pdfLoading && pdfPages.length > 0" class="pdf-loading-more">
        <NSpin size="small" />
        <span>正在加载剩余页面...</span>
      </div>

      <!-- PDF 页面 -->
      <div class="pdf-pages">
        <canvas
          v-for="pageItem in pdfPages"
          :key="pageItem.uniqueId"
          :ref="(el) => {
            if (el) canvasRefs[pageItem.uniqueId] = el as HTMLCanvasElement;
          }"
          :data-canvas-id="pageItem.uniqueId"
          class="pdf-page"
        />
      </div>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="errorMessage" class="pdf-error">
      <NEmpty :description="errorMessage">
        <template #extra>
          <NButton @click="initPdfViewer">重新加载</NButton>
        </template>
      </NEmpty>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pdf-preview-container {
  width: 100%;
  height: 100%;
}

.pdf-viewer {
  width: 100%;
  border-radius: 12px;
  overflow: auto;
  background: #525659;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 0;
  position: relative;
}

.pdf-loading {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 10;
  background: #525659;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 20px;

  .loading-cover {
    width: 80%;
    max-width: 800px;

    img {
      width: 100%;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
      background: rgb(var(--container-bg-color));
      margin-bottom: 20px;
    }
  }

  .loading-tip {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: #fff;
    font-size: 16px;
    text-align: center;
    background: rgba(0, 0, 0, 0.6);
    padding: 15px 30px;
    border-radius: 8px;

    .loading-text {
      margin-top: 10px;
    }

    .loading-subtext {
      font-size: 13px;
      color: #ccc;
      margin-top: 5px;
    }
  }
}

.pdf-loading-more {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 100;
}

.pdf-pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.pdf-page {
  margin-bottom: 20px;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
  background: rgb(var(--container-bg-color));
}

.pdf-error {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}
</style>
