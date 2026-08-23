/**
 * DocViewer 组件使用示例
 *
 * @description 展示如何在项目中使用文档预览组件
 */

<script setup lang="ts">
import { ref } from 'vue';
import { DocViewer, PdfViewer, WordViewer, ExcelViewer, TextViewer } from './index';

// 基础用法 - 自动检测文档类型
const basicUrl = ref('https://example.com/document.pdf');

// 指定文档类型
const specificTypeUrl = ref('https://example.com/document.docx');

// 直接使用子组件
const pdfUrl = ref('https://example.com/report.pdf');
const wordUrl = ref('https://example.com/contract.docx');
const excelUrl = ref('https://example.com/data.xlsx');
const textUrl = ref('https://example.com/readme.md');

// 事件处理
interface DocLoadInfo {
  type: string;
  name: string;
  size: number;
  pages?: number;
}

function handleLoad(info: DocLoadInfo) {
  console.log('文档加载成功:', info);
}

function handleError(error: Error) {
  console.error('文档加载失败:', error);
}

function handlePageChange(page: number) {
  console.log('当前页码:', page);
}

// 组件引用
const docViewerRef = ref<InstanceType<typeof DocViewer> | null>(null);

function loadDocument() {
  docViewerRef.value?.loadDocument();
}

function downloadDocument() {
  docViewerRef.value?.downloadDocument();
}
</script>

<template>
  <!-- 基础用法 - 自动检测类型 -->
  <div class="demo-container">
    <h3>基础用法</h3>
    <DocViewer
      url="https://example.com/document.pdf"
      file-name="示例文档.pdf"
      @load="handleLoad"
      @error="handleError"
    />
  </div>

  <!-- 指定文档类型 -->
  <div class="demo-container">
    <h3>指定文档类型</h3>
    <DocViewer
      url="https://example.com/document.docx"
      file-name="合同.docx"
      file-type="docx"
      :show-toolbar="true"
      :show-download="true"
      :show-fullscreen="true"
      :show-pagination="true"
      @load="handleLoad"
      @error="handleError"
    />
  </div>

  <!-- 使用 ref 控制 -->
  <div class="demo-container">
    <h3>使用 ref 控制</h3>
    <div class="control-buttons">
      <n-button @click="loadDocument">重新加载</n-button>
      <n-button @click="downloadDocument">下载</n-button>
    </div>
    <DocViewer
      ref="docViewerRef"
      url="https://example.com/document.pdf"
      file-name="示例文档.pdf"
    />
  </div>

  <!-- 直接使用子组件 - PDF -->
  <div class="demo-container">
    <h3>直接使用 PDF 组件</h3>
    <PdfViewer
      url="https://example.com/report.pdf"
      :initial-scale="1.0"
      :show-download="true"
      :show-pagination="true"
    />
  </div>

  <!-- 直接使用子组件 - Word -->
  <div class="demo-container">
    <h3>直接使用 Word 组件</h3>
    <WordViewer
      url="https://example.com/contract.docx"
      file-name="合同.docx"
    />
  </div>

  <!-- 直接使用子组件 - Excel -->
  <div class="demo-container">
    <h3>直接使用 Excel 组件</h3>
    <ExcelViewer
      url="https://example.com/data.xlsx"
      file-name="数据表.xlsx"
    />
  </div>

  <!-- 直接使用子组件 - 文本 -->
  <div class="demo-container">
    <h3>直接使用文本组件</h3>
    <TextViewer
      url="https://example.com/readme.md"
      file-name="说明文档.md"
      file-type="md"
    />
  </div>
</template>

<style scoped>
.demo-container {
  margin-bottom: 24px;
}

.demo-container h3 {
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 500;
}

.control-buttons {
  margin-bottom: 12px;
  display: flex;
  gap: 8px;
}
</style>
