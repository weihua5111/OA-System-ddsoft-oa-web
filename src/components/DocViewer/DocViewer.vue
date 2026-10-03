/** * DocViewer - 文档预览组件 * * 支持的文档格式： * - PDF: pdf * - Word: doc, docx * - Excel: xls, xlsx * - PPT: ppt,
pptx * - 文本: txt * - Markdown: md, markdown */
<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { NButton, NCard, NEmpty, NModal, NSpin, NTooltip, useMessage } from 'naive-ui';
import type { DocInfo, DocType, DocViewerProps } from './types';
import { SUPPORTED_TYPES, detectDocType, formatFileSize } from './types';
import PdfViewer from './PdfViewer.vue';
import WordViewer from './WordViewer.vue';
import ExcelViewer from './ExcelViewer.vue';
import PptViewer from './PptViewer.vue';
import TextViewer from './TextViewer.vue';

const props = withDefaults(defineProps<DocViewerProps>(), {
  url: '',
  fileName: '',
  fileType: undefined,
  showToolbar: true,
  showDownload: true,
  showFullscreen: true,
  showPagination: true,
  initialScale: 1.0
});

const emit = defineEmits<{
  (e: 'load', info: DocInfo): void;
  (e: 'error', error: Error): void;
  (e: 'pageChange', currentPage: number): void;
  (e: 'typeDetected', type: DocType): void;
}>();

defineOptions({ name: 'DocViewer' });

const message = useMessage();

// 状态
const loading = ref(false);
const docType = ref<DocType | null>(null);
const docInfo = ref<DocInfo | null>(null);
const errorMessage = ref('');
const isFullscreen = ref(false);
const showModal = ref(false);

// 组件引用
const pdfViewerRef = ref<InstanceType<typeof PdfViewer> | null>(null);
const wordViewerRef = ref<InstanceType<typeof WordViewer> | null>(null);
const excelViewerRef = ref<InstanceType<typeof ExcelViewer> | null>(null);
const pptViewerRef = ref<InstanceType<typeof PptViewer> | null>(null);
const textViewerRef = ref<InstanceType<typeof TextViewer> | null>(null);

// 计算属性
const detectedType = computed(() => {
  if (props.fileType) {
    return props.fileType;
  }
  if (props.fileName) {
    return detectDocType(props.fileName);
  }
  return null;
});

const isSupported = computed(() => {
  return detectedType.value !== null && SUPPORTED_TYPES.includes(detectedType.value);
});

const displayType = computed(() => {
  const typeMap: Record<DocType, string> = {
    pdf: 'PDF 文档',
    doc: 'Word 文档',
    docx: 'Word 文档',
    xls: 'Excel 表格',
    xlsx: 'Excel 表格',
    ppt: 'PowerPoint 演示文档',
    pptx: 'PowerPoint 演示文档',
    txt: '文本文件',
    md: 'Markdown 文档'
  };
  return detectedType.value ? typeMap[detectedType.value] : '未知格式';
});

const fileSizeDisplay = computed(() => {
  return docInfo.value ? formatFileSize(docInfo.value.size) : '';
});

// 检测文档类型
function detectType(): DocType | null {
  if (props.fileType) {
    return props.fileType;
  }
  if (props.fileName) {
    const type = detectDocType(props.fileName);
    if (type) {
      docType.value = type;
      emit('typeDetected', type);
    }
    return type;
  }
  return null;
}

// 加载文档
async function loadDocument() {
  const type = detectType();
  if (!type) {
    errorMessage.value = '无法识别文档类型，请指定 fileType 或使用受支持的文件名';
    emit('error', new Error(errorMessage.value));
    return;
  }

  loading.value = true;
  errorMessage.value = '';

  try {
    // 根据类型设置文档信息
    docInfo.value = {
      name: props.fileName || '未命名文档',
      size: 0, // 如果没有 URL，可以尝试获取文件大小
      pageCount: 0,
      type
    };

    emit('load', docInfo.value);
  } catch (error) {
    console.error('文档加载失败:', error);
    errorMessage.value = error instanceof Error ? error.message : '文档加载失败';
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

// 全屏切换
function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  if (isFullscreen.value) {
    showModal.value = true;
  }
}

function closeFullscreen() {
  isFullscreen.value = false;
  showModal.value = false;
}

// 下载文档
function downloadDocument() {
  if (!props.url) {
    message.warning('无下载链接');
    return;
  }

  const link = document.createElement('a');
  link.href = props.url;
  link.download = props.fileName || 'document';
  link.click();
}

// 打印文档
function printDocument() {
  switch (docType.value) {
    case 'pdf':
      pdfViewerRef.value?.downloadPdf();
      break;
    case 'doc':
    case 'docx':
      wordViewerRef.value?.downloadWord();
      break;
    case 'xls':
    case 'xlsx':
      excelViewerRef.value?.downloadExcel();
      break;
    case 'ppt':
    case 'pptx':
      pptViewerRef.value?.printDocument();
      break;
    case 'txt':
    case 'md':
      textViewerRef.value?.printDocument();
      break;
  }
}

// 获取文件大小
async function fetchFileSize(): Promise<number> {
  if (!props.url) return 0;
  try {
    const response = await fetch(props.url, { method: 'HEAD' });
    const contentLength = response.headers.get('content-length');
    return contentLength ? Number.parseInt(contentLength, 10) : 0;
  } catch {
    return 0;
  }
}

// 事件处理
function handleLoad(info: DocInfo) {
  docInfo.value = info;
  emit('load', info);
}

function handleError(error: Error) {
  errorMessage.value = error.message;
  emit('error', error);
}

function handlePageChange(page: number) {
  emit('pageChange', page);
}

// 暴露方法
defineExpose({
  loadDocument,
  toggleFullscreen,
  closeFullscreen,
  downloadDocument,
  printDocument,
  pdfViewerRef,
  wordViewerRef,
  excelViewerRef,
  pptViewerRef,
  textViewerRef
});

// 监听属性变化
watch(
  () => props.url,
  () => {
    if (props.url) loadDocument();
  }
);

watch(
  () => props.data,
  () => {
    if (props.data) loadDocument();
  }
);

// 组件挂载
onMounted(() => {
  if (props.url || props.data) {
    loadDocument();
  }
});
</script>

<template>
  <div class="doc-viewer" :class="[{ fullscreen: isFullscreen }]">
    <!-- 工具栏 -->
    <div v-if="showToolbar" class="viewer-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">{{ displayType }}</span>
        <span v-if="fileName" class="file-name" :title="fileName">{{ fileName }}</span>
        <span v-if="fileSizeDisplay" class="file-size">{{ fileSizeDisplay }}</span>
      </div>
      <div class="toolbar-right">
        <NTooltip :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.print')" @click="printDocument">
              <template #icon>
                <Icon icon="material-symbols:print" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          打印
        </NTooltip>

        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadDocument">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载
        </NTooltip>

        <NTooltip v-if="showFullscreen" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.fullscreen')" @click="toggleFullscreen">
              <template #icon>
                <Icon
                  :icon="isFullscreen ? 'material-symbols:fullscreen-exit' : 'material-symbols:fullscreen'"
                  aria-hidden="true"
                />
              </template>
            </NButton>
          </template>
          {{ isFullscreen ? '退出全屏' : '全屏' }}
        </NTooltip>
      </div>
    </div>

    <!-- 预览内容 -->
    <div class="viewer-content">
      <NSpin :show="loading" :description="`正在加载 ${displayType}...`">
        <!-- PDF 预览 -->
        <PdfViewer
          v-if="detectedType === 'pdf'"
          ref="pdfViewerRef"
          :url="url"
          :data="data"
          :initial-scale="initialScale"
          :show-download="showDownload"
          :show-pagination="showPagination"
          @load="handleLoad"
          @error="handleError"
          @page-change="handlePageChange"
        />

        <!-- Word 预览 -->
        <WordViewer
          v-else-if="detectedType === 'doc' || detectedType === 'docx'"
          ref="wordViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />

        <!-- Excel 预览 -->
        <ExcelViewer
          v-else-if="detectedType === 'xls' || detectedType === 'xlsx'"
          ref="excelViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />

        <!-- PPT 预览 -->
        <PptViewer
          v-else-if="detectedType === 'ppt' || detectedType === 'pptx'"
          ref="pptViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />

        <!-- 文本/Markdown 预览 -->
        <TextViewer
          v-else-if="detectedType === 'txt' || detectedType === 'md'"
          ref="textViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :file-type="detectedType === 'md' ? 'md' : 'txt'"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />

        <!-- 不支持的格式 -->
        <NEmpty
          v-else-if="!loading"
          :description="isSupported ? '加载中...' : '不支持的文件格式'"
          style="margin-top: 100px"
        >
          <template #extra>
            <div v-if="!isSupported">
              <p style="color: #999; font-size: 12px; margin-bottom: 16px">
                支持的格式：PDF, Word(doc/docx), Excel(xls/xlsx), PPT(ppt/pptx), TXT, Markdown(md)
              </p>
              <NButton v-if="url" size="small" @click="downloadDocument">下载文件</NButton>
            </div>
          </template>
        </NEmpty>

        <!-- 错误提示 -->
        <NEmpty v-if="errorMessage" description="加载失败" style="margin-top: 100px">
          <template #extra>
            <p style="color: #999; font-size: 12px; margin-bottom: 8px">{{ errorMessage }}</p>
            <NButton size="small" @click="loadDocument">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>

    <!-- 全屏模式对话框 -->
    <NModal
      v-model:show="showModal"
      preset="card"
      :title="fileName || displayType"
      :style="{ width: '95vw', height: '90vh' }"
      :mask-closable="true"
      @after-leave="closeFullscreen"
    >
      <template #header-extra>
        <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.close')" @click="closeFullscreen">
          <template #icon>
            <Icon icon="material-symbols:close" aria-hidden="true" />
          </template>
        </NButton>
      </template>
      <div style="height: calc(100% - 60px)">
        <PdfViewer
          v-if="detectedType === 'pdf'"
          ref="pdfViewerRef"
          :url="url"
          :data="data"
          :initial-scale="initialScale"
          :show-download="showDownload"
          :show-pagination="showPagination"
          @load="handleLoad"
          @error="handleError"
          @page-change="handlePageChange"
        />
        <WordViewer
          v-else-if="detectedType === 'doc' || detectedType === 'docx'"
          ref="wordViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />
        <ExcelViewer
          v-else-if="detectedType === 'xls' || detectedType === 'xlsx'"
          ref="excelViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />
        <PptViewer
          v-else-if="detectedType === 'ppt' || detectedType === 'pptx'"
          ref="pptViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />
        <TextViewer
          v-else-if="detectedType === 'txt' || detectedType === 'md'"
          ref="textViewerRef"
          :url="url"
          :data="data"
          :file-name="fileName"
          :file-type="detectedType === 'md' ? 'md' : 'txt'"
          :show-download="showDownload"
          @load="handleLoad"
          @error="handleError"
        />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.doc-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 400px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.doc-viewer.fullscreen {
  border: none;
  border-radius: 0;
}

.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.toolbar-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--n-text-color-1);
  white-space: nowrap;
}

.file-name {
  font-size: 13px;
  color: var(--n-text-color-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200px;
}

.file-size {
  font-size: 12px;
  color: var(--n-text-color-3);
  white-space: nowrap;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.viewer-content {
  flex: 1;
  overflow: hidden;
  position: relative;
}
</style>
