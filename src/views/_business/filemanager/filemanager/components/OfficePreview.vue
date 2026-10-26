<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NEmpty, NSpin } from 'naive-ui';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { readExcelWorkbook, worksheetToRows } from '@/utils/excel';
import { $t } from '@/locales';

interface Props {
  fileUrl: string;
  fileType: 'docx' | 'xlsx' | 'pptx' | 'pdf';
}

const props = defineProps<Props>();

const loading = ref(true);
const error = ref(false);
const errorMessage = ref('');
const previewContent = ref('');

// 检查文件类型
const isDocx = computed(() => props.fileType === 'docx');
const isXlsx = computed(() => props.fileType === 'xlsx');
const isPptx = computed(() => props.fileType === 'pptx');
const isPdf = computed(() => props.fileType === 'pdf');

// 加载预览内容
const loadPreview = async () => {
  loading.value = true;
  error.value = false;

  try {
    if (isDocx.value) {
      await loadDocxPreview();
    } else if (isXlsx.value) {
      await loadXlsxPreview();
    } else if (isPptx.value) {
      await loadPptxPreview();
    } else if (isPdf.value) {
      await loadPdfPreview();
    }
  } catch (err: any) {
    error.value = true;
    errorMessage.value = err.message || $t('filemanager.preview.loadFailed');
    console.error('预览加载失败:', err);
  } finally {
    loading.value = false;
  }
};

// 加载Word预览
const loadDocxPreview = async () => {
  try {
    const mammoth = await import('mammoth');
    const response = await fetch(props.fileUrl);
    const arrayBuffer = await response.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    previewContent.value = result.value;
  } catch (err: any) {
    throw new Error($t('filemanager.preview.wordFailed', { reason: err.message }));
  }
};

// 加载Excel预览
const loadXlsxPreview = async () => {
  try {
    // 旧版 .xls（BIFF）exceljs 不支持：明确指引转换（URL 可能带 query，先剥掉再判扩展名）
    if (/\.xls$/i.test(props.fileUrl.split('?')[0])) {
      throw new Error($t('filemanager.preview.legacyXlsUnsupported'));
    }
    const response = await fetch(props.fileUrl);
    const arrayBuffer = await response.arrayBuffer();
    const workbook = await readExcelWorkbook(arrayBuffer);

    // 预览只看第一张表。替代旧 xlsx 的 sheet_to_html：手工拼表格并对
    // 单元格文本转义 —— 内容随后仍会过 sanitizeRichTextHtml，
    // 双保险防单元格里的 <script> 之类文本被当作 HTML 执行
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new Error($t('filemanager.preview.noWorksheet'));
    }
    const rows = worksheetToRows(worksheet);
    const body = rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
    previewContent.value = `<table><tbody>${body}</tbody></table>`;
  } catch (err: any) {
    throw new Error($t('filemanager.preview.excelFailed', { reason: err.message }));
  }
};

// 加载PowerPoint预览
const loadPptxPreview = async () => {
  try {
    // PPTX预览需要额外的库，暂时不支持
    throw new Error($t('filemanager.preview.pptxNotImplemented'));
  } catch (err: any) {
    throw new Error($t('filemanager.preview.pptxFailed', { reason: err.message }));
  }
};

// 加载PDF预览
const loadPdfPreview = async () => {
  try {
    const pdfjsLib = await import('pdfjs-dist');

    // 设置worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

    const response = await fetch(props.fileUrl);
    const arrayBuffer = await response.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    // 渲染第一页
    const page = await pdf.getPage(1);
    const scale = 1.5;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({
      canvasContext: context,
      viewport
    }).promise;

    previewContent.value = canvas.toDataURL();
  } catch (err: any) {
    throw new Error($t('filemanager.preview.pdfFailed', { reason: err.message }));
  }
};

onMounted(() => {
  loadPreview();
});
</script>

<template>
  <div class="office-preview">
    <div v-if="loading" class="preview-loading">
      <NSpin size="large" />
      <span>{{ $t('common.loading') }}...</span>
    </div>

    <div v-else-if="error" class="preview-error">
      <NEmpty :description="$t('filemanager.preview.loadFailed')">
        <template #extra>
          <p class="error-message">{{ errorMessage }}</p>
        </template>
      </NEmpty>
    </div>

    <div v-else class="preview-content">
      <!-- Word预览 -->
      <div v-if="isDocx" class="docx-preview" v-html="sanitizeRichTextHtml(previewContent)"></div>

      <!-- Excel预览 -->
      <div v-if="isXlsx" class="xlsx-preview" v-html="sanitizeRichTextHtml(previewContent)"></div>

      <!-- PowerPoint预览 -->
      <div v-if="isPptx" class="pptx-preview">
        <NEmpty :description="$t('filemanager.preview.pptxNotImplemented')" />
      </div>

      <!-- PDF预览 -->
      <div v-if="isPdf" class="pdf-preview">
        <img :src="previewContent" :alt="$t('filemanager.preview.pdfAlt')" style="max-width: 100%; height: auto" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.office-preview {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.preview-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 12px;
  color: var(--fm-text-inherit-muted);
}

.preview-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.error-message {
  color: var(--fm-error-inherit);
  margin-top: 8px;
}

.preview-content {
  flex: 1;
  overflow: auto;
  padding: 20px;
}

.docx-preview {
  width: 100%;
  height: 100%;
}

.docx-preview :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.docx-preview :deep(table td),
.docx-preview :deep(table th) {
  border: 1px solid var(--fm-line-doc);
  padding: 8px;
}

.xlsx-preview {
  width: 100%;
  height: 100%;
}

.xlsx-preview :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.xlsx-preview :deep(table td),
.xlsx-preview :deep(table th) {
  border: 1px solid var(--fm-line-doc);
  padding: 8px;
  text-align: left;
}

.xlsx-preview :deep(table th) {
  background-color: var(--fm-bg-soft);
  font-weight: bold;
}

.pptx-preview,
.pdf-preview {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
