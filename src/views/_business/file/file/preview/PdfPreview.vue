<script setup lang="tsx">
/**
 * PDF预览组件
 */
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import {
  NIcon,
  NButton,
  NSpin,
  NText,
  NSpace
} from 'naive-ui';
import {
  DownloadOutline
} from '@vicons/ionicons5';;;
import { useRoute } from 'vue-router';
import { fetchGetFileInfoToById, fetchOnlinePreview } from '@/service/api/document-api';

defineOptions({
  name: 'PdfPreview'
});

interface Props {
  /** 文件ID */
  fileId: string | number;
  /** 文件名 */
  fileName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: any): void;
}>();

const route = useRoute();

// 状态
const loading = ref(true);
const pdfDoc = ref<any>(null);
const currentPage = ref(1);
const totalPages = ref(0);
const scale = ref(1.0);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLDivElement | null>(null);
const error = ref<string | null>(null);

// PDF.js 对象
const pdfjsLib = ref<any>(null);

// 加载 PDF.js
async function loadPdfJs() {
  if (window.pdfjsLib) {
    pdfjsLib.value = window.pdfjsLib;
    return;
  }

  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/js/pdf.min.js';
    script.onload = () => {
      // 设置 worker
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/pdf.worker.min.js';
        pdfjsLib.value = window.pdfjsLib;
        resolve();
      } else {
        reject(new Error('PDF.js 加载失败'));
      }
    };
    script.onerror = () => reject(new Error('PDF.js 加载失败'));
    document.head.appendChild(script);
  });
}

// 加载 PDF 文件
async function loadPdf() {
  loading.value = true;
  error.value = null;

  try {
    // 加载 PDF.js
    await loadPdfJs();

    // 获取文件预览
    const response = await fetchOnlinePreview({
      fileId: props.fileId
    });

    // 加载 PDF 文档
    const loadingTask = pdfjsLib.value.getDocument({
      data: response,
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true
    });

    pdfDoc.value = await loadingTask.promise;
    totalPages.value = pdfDoc.value.numPages;

    // 渲染第一页
    await renderPage(1);
    
    emit('load');
  } catch (err: any) {
    console.error('PDF 加载失败:', err);
    error.value = err.message || 'PDF 加载失败';
    emit('error', err);
  } finally {
    loading.value = false;
  }
}

// 渲染页面
async function renderPage(pageNum: number) {
  if (!pdfDoc.value || !canvasRef.value) return;

  try {
    const page = await pdfDoc.value.getPage(pageNum);
    
    // 计算缩放比例
    const containerWidth = containerRef.value?.clientWidth || 800;
    const viewport = page.getViewport({ scale: 1 });
    const scaledScale = Math.min(2, containerWidth / viewport.width);
    
    const scaledViewport = page.getViewport({ scale: scaledScale * scale.value });
    
    const canvas = canvasRef.value;
    const context = canvas.getContext('2d');
    
    if (!context) return;

    canvas.width = scaledViewport.width;
    canvas.height = scaledViewport.height;

    await page.render({
      canvasContext: context,
      viewport: scaledViewport
    }).promise;
  } catch (err) {
    console.error('页面渲染失败:', err);
  }
}

// 上一页
function handlePrevPage() {
  if (currentPage.value > 1) {
    currentPage.value--;
    renderPage(currentPage.value);
  }
}

// 下一页
function handleNextPage() {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
    renderPage(currentPage.value);
  }
}

// 放大
function handleZoomIn() {
  scale.value = Math.min(3, scale.value + 0.25);
  renderPage(currentPage.value);
}

// 缩小
function handleZoomOut() {
  scale.value = Math.max(0.5, scale.value - 0.25);
  renderPage(currentPage.value);
}

// 下载
function handleDownload() {
  const url = `/api/fe/file_manager/download?fileId=${props.fileId}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = props.fileName || 'document.pdf';
  link.click();
}

// 打印
function handlePrint() {
  window.print();
}

// 监听文件ID变化
watch(() => props.fileId, () => {
  loadPdf();
}, { immediate: true });

// 生命周期
onMounted(() => {
  loadPdf();
});

onBeforeUnmount(() => {
  if (pdfDoc.value) {
    pdfDoc.value.destroy();
  }
});

const formatPercent = (value: number) => {
  return Math.round(value * 100);
};
</script>

<template>
  <div class="pdf-preview">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace align="center">
        <NButton
          size="small"
          :disabled="currentPage <= 1"
          @click="handlePrevPage"
        >
          <template #icon>
            <Icon icon="ion:-chevron-back-circle-outline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NText>
          {{ currentPage }} / {{ totalPages }}
        </NText>
        
        <NButton
          size="small"
          :disabled="currentPage >= totalPages"
          @click="handleNextPage"
        >
          <template #icon>
            <Icon icon="ion:-chevron-forward-circle-outline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NDivider vertical />
        
        <NButton size="small" :disabled="scale >= 3" @click="handleZoomOut">
          <template #icon>
            <Icon icon="ion:-zoom-out-outline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NText>{{ formatPercent(scale) }}%</NText>
        
        <NButton size="small" :disabled="scale <= 0.5" @click="handleZoomIn">
          <template #icon>
            <Icon icon="ion:-zoom-in-outline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NDivider vertical />
        
        <NButton size="small" @click="handleDownload">
          <template #icon>
            <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
          </template>
        </NButton>
        
        <NButton size="small" @click="handlePrint">
          <template #icon>
            <Icon icon="ion:-print-outline" aria-hidden="true" />
          </template>
        </NButton>
      </NSpace>
    </div>

    <!-- PDF 容器 -->
    <div ref="containerRef" class="pdf-container">
      <NSpin v-if="loading" />
      
      <NText v-else-if="error" type="error">
        {{ error }}
      </NText>
      
      <canvas v-show="!loading && !error" ref="canvasRef" class="pdf-canvas" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.pdf-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #525659;
  
  .toolbar {
    flex-shrink: 0;
    padding: 12px 16px;
    background: rgb(var(--container-bg-color));
    border-bottom: 1px solid #f0f0f0;
  }
  
  .pdf-container {
    flex: 1;
    overflow: auto;
    display: flex;
    justify-content: center;
    padding: 20px;
    
    .pdf-canvas {
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      background: rgb(var(--container-bg-color));
    }
  }
}
</style>
