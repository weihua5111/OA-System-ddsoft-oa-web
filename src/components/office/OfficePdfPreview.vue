<script setup lang="ts">
/**
 * OfficePdfPreview - Office 文档的 PDF 预览组件
 *
 * 使用 pdf.js 渲染 PDF 文件，支持 Office 转换后的 PDF 预览
 *
 * @example
 * ```vue
 * <OfficePdfPreview
 *   :url="pdfUrl"
 *   :title="'test.pdf'"
 *   @load="onLoad"
 *   @error="onError"
 * />
 * ```
 */
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  NButton,
  NButtonGroup,
  NSlider,
  NSpace,
  NTooltip,
  NSpin,
  NEmpty,
  NInputNumber,
  useMessage
} from 'naive-ui';
import * as pdfjsLib from 'pdfjs-dist';
import { Icon } from '@iconify/vue';

// 设置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

defineOptions({ name: 'OfficePdfPreview' });

interface Props {
  /** PDF 文件 URL */
  url?: string;
  /** PDF 文件二进制数据 */
  data?: ArrayBuffer;
  /** PDF Blob 对象 */
  blob?: Blob;
  /** 标题 */
  title?: string;
  /** 初始缩放比例 */
  initialScale?: number;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
  /** 是否显示页码输入 */
  showPageInput?: boolean;
  /** 是否显示全屏按钮 */
  showFullscreen?: boolean;
  /** 是否显示缩放控制 */
  showZoom?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  url: '',
  title: '',
  initialScale: 1.0,
  showDownload: true,
  showPageInput: true,
  showFullscreen: true,
  showZoom: true
});

const emit = defineEmits<{
  (e: 'load', pageCount: number): void;
  (e: 'error', error: Error): void;
  (e: 'pageChange', currentPage: number): void;
  (e: 'download'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const loadingProgress = ref(0);
const loadingText = ref('正在加载...');
const pageCount = ref(0);
const currentPage = ref(1);
const scale = ref(props.initialScale);
const containerRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

// PDF 文档
let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;

// 缩放范围
const minScale = 0.25;
const maxScale = 4.0;
const scaleStep = 0.1;

// 缩放选项
const scaleOptions = [
  { label: '25%', value: 0.25 },
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1.0 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2.0 },
  { label: '300%', value: 3.0 },
  { label: '400%', value: 4.0 }
];

// 计算属性
const hasPrevPage = ref(false);
const hasNextPage = ref(false);

// 加载 PDF
async function loadPdf() {
  if (!props.url && !props.data && !props.blob) {
    return;
  }

  loading.value = true;
  loadingProgress.value = 0;
  loadingText.value = '正在加载...';

  try {
    // 清理旧文档
    if (pdfDoc) {
      pdfDoc.destroy();
      pdfDoc = null;
    }

    let loadingTask: pdfjsLib.PDFDocumentLoadingTask;

    if (props.blob) {
      const arrayBuffer = await props.blob.arrayBuffer();
      loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    } else if (props.data) {
      const dataToUse = props.data instanceof Uint8Array ? props.data : new Uint8Array(props.data);
      loadingTask = pdfjsLib.getDocument({ data: dataToUse });
    } else {
      loadingTask = pdfjsLib.getDocument(props.url);
    }

    loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
      if (progress.total > 0) {
        loadingProgress.value = Math.round((progress.loaded / progress.total) * 100);
        loadingText.value = `加载中 ${loadingProgress.value}%`;
      }
    };

    pdfDoc = await loadingTask.promise;
    pageCount.value = pdfDoc.numPages;
    currentPage.value = 1;

    emit('load', pageCount.value);

    await renderPage(1);
  } catch (error) {
    console.error('PDF 加载失败:', error);
    message.error('PDF 文件加载失败');
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

// 渲染指定页面
async function renderPage(pageNum: number) {
  if (!pdfDoc || !canvasRef.value) return;

  try {
    const page = await pdfDoc.getPage(pageNum);
    const canvas = canvasRef.value;
    const context = canvas.getContext('2d');

    if (!context) return;

    const viewport = page.getViewport({ scale: scale.value });

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    const renderContext = {
      canvasContext: context,
      viewport: viewport
    };

    await page.render(renderContext).promise;
    currentPage.value = pageNum;
    emit('pageChange', pageNum);

    // 更新分页状态
    hasPrevPage.value = pageNum > 1;
    hasNextPage.value = pageNum < pageCount.value;
  } catch (error) {
    console.error('页面渲染失败:', error);
  }
}

// 上一页
function prevPage() {
  if (currentPage.value > 1) {
    renderPage(currentPage.value - 1);
  }
}

// 下一页
function nextPage() {
  if (currentPage.value < pageCount.value) {
    renderPage(currentPage.value + 1);
  }
}

// 跳转到指定页
function goToPage(pageNum: number) {
  if (pageNum >= 1 && pageNum <= pageCount.value) {
    renderPage(pageNum);
  }
}

// 放大
function zoomIn() {
  if (scale.value < maxScale) {
    scale.value = Math.min(+(scale.value + scaleStep).toFixed(2), maxScale);
  }
}

// 缩小
function zoomOut() {
  if (scale.value > minScale) {
    scale.value = Math.max(+(scale.value - scaleStep).toFixed(2), minScale);
  }
}

// 重置缩放
function resetZoom() {
  scale.value = 1.0;
}

// 适应宽度
async function fitWidth() {
  if (!containerRef.value || !pdfDoc) return;

  await nextTick();
  const containerWidth = containerRef.value.clientWidth - 40;
  const page = await pdfDoc.getPage(currentPage.value);
  const viewport = page.getViewport({ scale: 1.0 });

  scale.value = +(containerWidth / viewport.width).toFixed(2);
}

// 适应页面
async function fitPage() {
  if (!containerRef.value || !pdfDoc) return;

  await nextTick();
  const containerWidth = containerRef.value.clientWidth - 40;
  const containerHeight = containerRef.value.clientHeight - 40;

  const page = await pdfDoc.getPage(currentPage.value);
  const viewport = page.getViewport({ scale: 1.0 });

  const scaleX = (containerWidth - 40) / viewport.width;
  const scaleY = (containerHeight - 40) / viewport.height;

  scale.value = +Math.min(scaleX, scaleY).toFixed(2);
}

// 下载 PDF
function downloadPdf() {
  if (!props.url && !props.blob) {
    message.warning('无法获取文件');
    return;
  }

  const fileName = props.title || 'document.pdf';
  const link = document.createElement('a');

  if (props.blob) {
    link.href = URL.createObjectURL(props.blob);
  } else if (props.url) {
    link.href = props.url;
  }

  link.download = fileName;
  link.click();

  emit('download');
}

// 全屏
function openFullscreen() {
  containerRef.value?.requestFullscreen?.();
}

// 监听缩放变化
watch(scale, () => {
  if (pdfDoc) {
    renderPage(currentPage.value);
  }
});

// 监听 URL 变化
watch(() => props.url, () => {
  loadPdf();
});

// 监听数据变化
watch(() => props.data, () => {
  loadPdf();
});

watch(() => props.blob, () => {
  loadPdf();
});

// 组件挂载
onMounted(() => {
  if (props.url || props.data || props.blob) {
    loadPdf();
  }
});

// 组件卸载
onBeforeUnmount(() => {
  if (pdfDoc) {
    pdfDoc.destroy();
    pdfDoc = null;
  }
});

// 暴露方法
defineExpose({
  goToPage,
  zoomIn,
  zoomOut,
  resetZoom,
  fitWidth,
  fitPage,
  downloadPdf,
  loadPdf
});
</script>

<template>
  <div class="office-pdf-preview">
    <!-- 工具栏 -->
    <div class="pdf-toolbar">
      <NSpace :size="12" align="center" :wrap="false">
        <!-- 页码导航 -->
        <NButtonGroup v-if="pageCount > 0" size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :disabled="!hasPrevPage"
                quaternary
                @click="prevPage"
               :aria-label="$t('common.ariaLabel.back')">
                <template #icon>
                  <Icon icon="material-symbols:chevron-left" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            上一页
          </NTooltip>

          <div class="page-info">
            <NInputNumber
              v-if="showPageInput"
              v-model:value="currentPage"
              size="small"
              :min="1"
              :max="pageCount"
              :show-button="false"
              style="width: 50px; text-align: center;"
              @change="goToPage"
            />
            <span v-else>{{ currentPage }}</span>
            <span class="page-separator">/</span>
            <span>{{ pageCount }}</span>
          </div>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :disabled="!hasNextPage"
                quaternary
                @click="nextPage"
               :aria-label="$t('common.ariaLabel.next')">
                <template #icon>
                  <Icon icon="material-symbols:chevron-right" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            下一页
          </NTooltip>
        </NButtonGroup>

        <!-- 缩放控制 -->
        <NButtonGroup v-if="showZoom" size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary :disabled="scale <= minScale" @click="zoomOut">
                <template #icon>
                  <Icon icon="material-symbols:zoom-out" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            缩小
          </NTooltip>

          <NSpace :size="4" align="center">
            <span class="scale-value">{{ Math.round(scale * 100) }}%</span>
          </NSpace>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary :disabled="scale >= maxScale" @click="zoomIn">
                <template #icon>
                  <Icon icon="material-symbols:zoom-in" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            放大
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="fitWidth">
                <template #icon>
                  <Icon icon="material-symbols:fit-width" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            适应宽度
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="fitPage">
                <template #icon>
                  <Icon icon="material-symbols:fit-screen" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            适应页面
          </NTooltip>
        </NButtonGroup>

        <!-- 操作按钮 -->
        <NSpace :size="8">
          <NTooltip v-if="showDownload" :delay="300">
            <template #trigger>
              <NButton size="small" quaternary @click="downloadPdf" :aria-label="$t('common.ariaLabel.download')">
                <template #icon>
                  <Icon icon="material-symbols:download" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            下载
          </NTooltip>

          <NTooltip v-if="showFullscreen" :delay="300">
            <template #trigger>
              <NButton size="small" quaternary @click="openFullscreen" :aria-label="$t('common.ariaLabel.fullscreen')">
                <template #icon>
                  <Icon icon="material-symbols:fullscreen" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            全屏
          </NTooltip>
        </NSpace>
      </NSpace>
    </div>

    <!-- PDF 内容区 -->
    <div ref="containerRef" class="pdf-container">
      <NSpin :show="loading" :description="loadingText">
        <!-- 加载进度 -->
        <div v-if="loading && loadingProgress > 0" class="loading-progress">
          <div class="progress-bar" :style="{ width: `${loadingProgress}%` }" />
        </div>

        <!-- PDF Canvas -->
        <div class="pdf-canvas-wrapper">
          <canvas ref="canvasRef" class="pdf-canvas" />
        </div>

        <!-- 空状态 -->
        <NEmpty
          v-if="!loading && !url && !data && !blob"
          description="暂无 PDF 文件"
          style="margin-top: 100px;"
        />

        <NEmpty
          v-if="!loading && pageCount === 0 && (url || data || blob)"
          description="PDF 文件加载失败"
          style="margin-top: 100px;"
        >
          <template #extra>
            <NButton size="small" @click="loadPdf">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.office-pdf-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.pdf-toolbar {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
  flex-shrink: 0;
  overflow-x: auto;
}

.page-info {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  font-size: 13px;
  color: var(--n-text-color-2);
}

.page-separator {
  color: var(--n-text-color-3);
  margin: 0 2px;
}

.scale-value {
  font-size: 12px;
  color: var(--n-text-color-2);
  min-width: 40px;
  text-align: center;
}

.pdf-container {
  flex: 1;
  overflow: auto;
  position: relative;
  background: #525659;
  padding: 20px;
}

.pdf-canvas-wrapper {
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.pdf-canvas {
  background: white;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  display: block;
}

.loading-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: rgba(255, 255, 255, 0.2);
  z-index: 10;
}

.progress-bar {
  height: 100%;
  background: var(--n-primary-color, #18a058);
  transition: width 0.3s ease;
}

@media (max-width: 768px) {
  .pdf-toolbar {
    flex-wrap: wrap;
    gap: 8px;
  }
}
</style>
