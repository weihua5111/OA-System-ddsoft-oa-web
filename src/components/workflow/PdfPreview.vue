/**
 * PdfPreview - PDF预览组件
 *
 * 功能:
 * 1. 使用 pdf.js 渲染 PDF 文件
 * 2. 支持缩放
 * 3. 支持页码导航
 * 4. 支持下载
 */
<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  NButton,
  NButtonGroup,
  NSlider,
  NSpace,
  NTooltip,
  NSpin,
  NEmpty,
  useMessage
} from 'naive-ui';
import * as pdfjsLib from 'pdfjs-dist';

// 设置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

defineOptions({ name: 'PdfPreview' });

interface Props {
  /** PDF 文件 URL */
  url?: string;
  /** PDF 文件二进制数据 */
  data?: ArrayBuffer;
  /** 标题 */
  title?: string;
  /** 初始缩放比例 */
  initialScale?: number;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
  /** 是否显示页码输入 */
  showPageInput?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  url: '',
  title: '',
  initialScale: 1.0,
  showDownload: true,
  showPageInput: true
});

const emit = defineEmits<{
  (e: 'load', pageCount: number): void;
  (e: 'error', error: Error): void;
  (e: 'pageChange', currentPage: number): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const pageCount = ref(0);
const currentPage = ref(1);
const scale = ref(props.initialScale);
const containerRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

// PDF 文档
let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;

// 缩放范围
const minScale = 0.5;
const maxScale = 3.0;
const scaleStep = 0.1;

// 缩放选项
const scaleOptions = [
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1.0 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2.0 }
];

// 加载 PDF
async function loadPdf() {
  if (!props.url && !props.data) {
    return;
  }

  loading.value = true;

  try {
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask;

    if (props.data) {
      loadingTask = pdfjsLib.getDocument({ data: props.data });
    } else {
      loadingTask = pdfjsLib.getDocument(props.url);
    }

    pdfDoc = await loadingTask.promise;
    pageCount.value = pdfDoc.numPages;

    emit('load', pageCount.value);

    await renderPage(currentPage.value);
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

    // 设置 canvas 尺寸
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    // 渲染页面
    const renderContext = {
      canvasContext: context,
      viewport: viewport
    };

    await page.render(renderContext).promise;
    emit('pageChange', pageNum);
  } catch (error) {
    console.error('页面渲染失败:', error);
  }
}

// 上一页
function prevPage() {
  if (currentPage.value > 1) {
    currentPage.value--;
    renderPage(currentPage.value);
  }
}

// 下一页
function nextPage() {
  if (currentPage.value < pageCount.value) {
    currentPage.value++;
    renderPage(currentPage.value);
  }
}

// 跳转到指定页
function goToPage(pageNum: number) {
  if (pageNum >= 1 && pageNum <= pageCount.value) {
    currentPage.value = pageNum;
    renderPage(currentPage.value);
  }
}

// 放大
function zoomIn() {
  if (scale.value < maxScale) {
    scale.value = Math.min(scale.value + scaleStep, maxScale);
  }
}

// 缩小
function zoomOut() {
  if (scale.value > minScale) {
    scale.value = Math.max(scale.value - scaleStep, minScale);
  }
}

// 重置缩放
function resetZoom() {
  scale.value = 1.0;
}

// 适应宽度
function fitWidth() {
  if (!containerRef.value || !pdfDoc) return;

  nextTick(async () => {
    const containerWidth = containerRef.value?.clientWidth || 800;
    const page = await pdfDoc!.getPage(currentPage.value);
    const viewport = page.getViewport({ scale: 1.0 });

    scale.value = (containerWidth - 40) / viewport.width;
  });
}

// 适应页面
function fitPage() {
  if (!containerRef.value || !pdfDoc) return;

  nextTick(async () => {
    const containerWidth = containerRef.value?.clientWidth || 800;
    const containerHeight = containerRef.value?.clientHeight || 600;

    const page = await pdfDoc!.getPage(currentPage.value);
    const viewport = page.getViewport({ scale: 1.0 });

    const scaleX = (containerWidth - 40) / viewport.width;
    const scaleY = (containerHeight - 40) / viewport.height;

    scale.value = Math.min(scaleX, scaleY);
  });
}

// 下载 PDF
function downloadPdf() {
  if (!props.url) return;

  const link = document.createElement('a');
  link.href = props.url;
  link.download = props.title || 'document.pdf';
  link.click();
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

// 组件挂载
onMounted(() => {
  if (props.url || props.data) {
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
  downloadPdf
});
</script>

<template>
  <div class="pdf-preview">
    <!-- 工具栏 -->
    <div class="pdf-toolbar">
      <NSpace :size="12" align="center">
        <!-- 页码导航 -->
        <NButtonGroup size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :disabled="currentPage <= 1"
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
            <NInput
              v-if="showPageInput"
              v-model:value="currentPage"
              size="small"
              :min="1"
              :max="pageCount"
              type="number"
              :show-button="false"
              style="width: 50px; text-align: center;"
              @blur="goToPage(currentPage)"
              @keyup.enter="goToPage(currentPage)"
            />
            <span v-else>{{ currentPage }}</span>
            <span class="page-separator">/</span>
            <span>{{ pageCount }}</span>
          </div>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :disabled="currentPage >= pageCount"
                quaternary
                @click="nextPage"
              >
                <template #icon>
                  <Icon icon="material-symbols:chevron-right" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            下一页
          </NTooltip>
        </NButtonGroup>

        <!-- 缩放控制 -->
        <NButtonGroup size="small">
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

          <NSelect
            v-model:value="scale"
            :options="scaleOptions"
            size="small"
            style="width: 90px;"
            @update:value="(val) => scale = val"
          />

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

        <!-- 下载按钮 -->
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary @click="downloadPdf" :aria-label="$t('common.ariaLabel.download')">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载 PDF
        </NTooltip>
      </NSpace>
    </div>

    <!-- PDF 内容区 -->
    <div ref="containerRef" class="pdf-container">
      <NSpin :show="loading" description="正在加载 PDF...">
        <div class="pdf-canvas-wrapper">
          <canvas v-show="!loading && pageCount > 0" ref="canvasRef" class="pdf-canvas" />

          <NEmpty
            v-if="!loading && !url && !data && pageCount === 0"
            description="暂无 PDF 文件"
            style="margin-top: 100px;"
          />

          <NEmpty
            v-if="!loading && pageCount === 0 && (url || data)"
            description="PDF 文件加载失败"
            style="margin-top: 100px;"
          >
            <template #extra>
              <NButton size="small" @click="loadPdf">重新加载</NButton>
            </template>
          </NEmpty>
        </div>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.pdf-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow: hidden;
}

.pdf-toolbar {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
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

.pdf-container {
  flex: 1;
  overflow: auto;
  padding: 20px;
  background: #f5f5f5;
}

.pdf-canvas-wrapper {
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.pdf-canvas {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
  background: white;
}
</style>
