/** * PdfViewer - PDF预览组件 */
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { NButton, NButtonGroup, NEmpty, NInput, NSelect, NSpin, NTooltip, useMessage } from 'naive-ui';
import * as pdfjsLib from 'pdfjs-dist';

const props = withDefaults(defineProps<Props>(), {
  url: '',
  initialScale: 1.0,
  showDownload: true,
  showPagination: true
});

const emit = defineEmits<{
  (e: 'load', pageCount: number): void;
  (e: 'error', error: Error): void;
  (e: 'pageChange', currentPage: number): void;
}>();

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

defineOptions({ name: 'PdfViewer' });

interface Props {
  url?: string;
  data?: ArrayBuffer;
  initialScale?: number;
  showDownload?: boolean;
  showPagination?: boolean;
}

const message = useMessage();

const loading = ref(false);
const pageCount = ref(0);
const currentPage = ref(1);
const scale = ref(props.initialScale);
const containerRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

const pdfDoc = shallowRef<pdfjsLib.PDFDocumentProxy | null>(null);

const minScale = 0.5;
const maxScale = 3.0;
const scaleStep = 0.1;

const scaleOptions = [
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1.0 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2.0 }
];

async function loadPdf() {
  if (!props.url && !props.data) return;

  loading.value = true;
  try {
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask;
    if (props.data) {
      loadingTask = pdfjsLib.getDocument({ data: props.data });
    } else {
      loadingTask = pdfjsLib.getDocument(props.url);
    }

    const doc = await loadingTask.promise;
    pdfDoc.value = doc;
    pageCount.value = doc.numPages;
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

async function renderPage(pageNum: number) {
  if (!pdfDoc.value || !canvasRef.value) return;

  try {
    const page = await pdfDoc.value.getPage(pageNum);
    const canvas = canvasRef.value;
    const context = canvas.getContext('2d');
    if (!context) return;

    const viewport = page.getViewport({ scale: scale.value });
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;
    emit('pageChange', pageNum);
  } catch (error) {
    console.error('页面渲染失败:', error);
  }
}

function prevPage() {
  if (currentPage.value > 1) {
    currentPage.value--;
    renderPage(currentPage.value);
  }
}

function nextPage() {
  if (currentPage.value < pageCount.value) {
    currentPage.value++;
    renderPage(currentPage.value);
  }
}

function goToPage(pageNum: number) {
  if (pageNum >= 1 && pageNum <= pageCount.value) {
    currentPage.value = pageNum;
    renderPage(currentPage.value);
  }
}

function zoomIn() {
  if (scale.value < maxScale) {
    scale.value = Math.min(scale.value + scaleStep, maxScale);
  }
}

function zoomOut() {
  if (scale.value > minScale) {
    scale.value = Math.max(scale.value - scaleStep, minScale);
  }
}

function resetZoom() {
  scale.value = 1.0;
}

function fitWidth() {
  if (!containerRef.value || !pdfDoc.value) return;
  nextTick(async () => {
    const containerWidth = containerRef.value?.clientWidth || 800;
    const page = await pdfDoc.value!.getPage(currentPage.value);
    const viewport = page.getViewport({ scale: 1.0 });
    scale.value = (containerWidth - 40) / viewport.width;
  });
}

function downloadPdf() {
  if (!props.url) return;
  const link = document.createElement('a');
  link.href = props.url;
  link.download = 'document.pdf';
  link.click();
}

defineExpose({ goToPage, zoomIn, zoomOut, resetZoom, fitWidth, downloadPdf });

watch(scale, () => {
  if (pdfDoc.value) renderPage(currentPage.value);
});

watch(() => props.url, loadPdf);
watch(() => props.data, loadPdf);

onMounted(() => {
  if (props.url || props.data) loadPdf();
});

onBeforeUnmount(() => {
  if (pdfDoc.value) {
    pdfDoc.value.destroy();
    pdfDoc.value = null;
  }
});
</script>

<template>
  <div class="pdf-viewer">
    <div class="viewer-toolbar">
      <div class="toolbar-left">
        <NButtonGroup size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :disabled="currentPage <= 1"
                quaternary
                :aria-label="$t('common.ariaLabel.back')"
                @click="prevPage"
              >
                <template #icon>
                  <Icon icon="material-symbols:chevron-left" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            上一页
          </NTooltip>

          <div v-if="showPagination" class="page-info">
            <NInput
              v-model:value="currentPage"
              size="small"
              :min="1"
              :max="pageCount"
              type="number"
              :show-button="false"
              style="width: 50px; text-align: center"
              @blur="goToPage(currentPage)"
              @keyup.enter="goToPage(currentPage)"
            />
            <span class="separator">/</span>
            <span>{{ pageCount }}</span>
          </div>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton :disabled="currentPage >= pageCount" quaternary @click="nextPage">
                <template #icon>
                  <Icon icon="material-symbols:chevron-right" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            下一页
          </NTooltip>
        </NButtonGroup>

        <NButtonGroup size="small" style="margin-left: 12px">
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

          <NSelect v-model:value="scale" :options="scaleOptions" size="small" style="width: 90px" />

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
        </NButtonGroup>
      </div>

      <div class="toolbar-right">
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadPdf">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载 PDF
        </NTooltip>
      </div>
    </div>

    <div ref="containerRef" class="viewer-container">
      <NSpin :show="loading" description="正在加载 PDF...">
        <div class="canvas-wrapper">
          <canvas v-show="!loading && pageCount > 0" ref="canvasRef" class="pdf-canvas" />
          <NEmpty
            v-if="!loading && !url && !data && pageCount === 0"
            description="暂无 PDF 文件"
            style="margin-top: 100px"
          />
          <NEmpty
            v-if="!loading && pageCount === 0 && (url || data)"
            description="PDF 文件加载失败"
            style="margin-top: 100px"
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
.pdf-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow: hidden;
}

.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.page-info {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  font-size: 13px;
  color: var(--n-text-color-2);
}

.separator {
  color: var(--n-text-color-3);
  margin: 0 2px;
}

.viewer-container {
  flex: 1;
  overflow: auto;
  padding: 20px;
  background: #525659;
}

.canvas-wrapper {
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.pdf-canvas {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
  background: white;
}
</style>
