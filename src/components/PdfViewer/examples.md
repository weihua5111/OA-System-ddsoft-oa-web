<template>
 *   <PdfViewer
 *     :url="pdfUrl"
 *     title="示例文档.pdf"
 *   />
 * </template>
 *
 * <script setup>
 * import { PdfViewer } from '@/components/PdfViewer';
 *
 * const pdfUrl = '/api/file/example.pdf';
 * </script>
 * ```
 *
 * 2. Blob 数据加载
 * ```vue
 * <template>
 *   <PdfViewer
 *     :blob="pdfBlob"
 *     title="文档.pdf"
 *   />
 * </template>
 *
 * <script setup>
 * import { PdfViewer } from '@/components/PdfViewer';
 *
 * const pdfBlob = ref<Blob | null>(null);
 *
 * // 获取 PDF Blob
 * async function fetchPdf() {
 *   const response = await fetch('/api/file/example.pdf');
 *   pdfBlob.value = await response.blob();
 * }
 * </script>
 * ```
 *
 * 3. ArrayBuffer 加载
 * ```vue
 * <template>
 *   <PdfViewer
 *     :data="pdfData"
 *     title="文档.pdf"
 *     :show-download="true"
 *     :show-print="true"
 *   />
 * </template>
 *
 * <script setup>
 * import { PdfViewer } from '@/components/PdfViewer';
 *
 * const pdfData = ref<ArrayBuffer | null>(null);
 *
 * async function fetchPdf() {
 *   const response = await fetch('/api/file/example.pdf');
 *   pdfData.value = await response.arrayBuffer();
 * }
 * </script>
 * ```
 *
 * 4. 封面和加载状态
 * ```vue
 * <template>
 *   <PdfViewer
 *     :url="pdfUrl"
 *     title="文档.pdf"
 *     :show-cover="true"
 *     :cover-url="coverUrl"
 *     :initial-scale="1.5"
 *   />
 * </template>
 * ```
 *
 * 5. 单页模式 + 事件处理
 * ```vue
 * <template>
 *   <PdfViewer
 *     ref="pdfRef"
 *     :url="pdfUrl"
 *     display-mode="single"
 *     @load="onLoad"
 *     @error="onError"
 *     @page-change="onPageChange"
 *     @scale-change="onScaleChange"
 *     @download="onDownload"
 *     @print="onPrint"
 *   />
 * </template>
 *
 * <script setup>
 * import { PdfViewer } from '@/components/PdfViewer';
 *
 * const pdfRef = ref();
 *
 * function onLoad(pageCount) {
 *   console.log(`PDF 加载完成，共 ${pageCount} 页`);
 * }
 *
 * function onError(error) {
 *   console.error('PDF 加载失败:', error);
 * }
 *
 * function onPageChange(pageNum) {
 *   console.log(`当前页: ${pageNum}`);
 * }
 *
 * // 调用组件方法
 * function goToPage5() {
 *   pdfRef.value?.goToPage(5);
 * }
 *
 * function zoomIn() {
 *   pdfRef.value?.zoomIn();
 * }
 *
 * function fitWidth() {
 *   pdfRef.value?.fitWidth();
 * }
 * </script>
 * ```
 *
 * 6. 全屏预览模式
 * ```vue
 * <template>
 *   <NButton @click="previewPdf">预览 PDF</NButton>
 *
 *   <NModal
 *     v-model:show="showPreview"
 *     preset="card"
 *     title="PDF 预览"
 *     style="width: 90%; max-width: 1200px"
 *     :bordered="false"
 *   >
 *     <div style="height: 80vh">
 *       <PdfViewer
 *         :url="pdfUrl"
 *         title="文档.pdf"
 *       />
 *     </div>
 *   </NModal>
 * </template>
 *
 * <script setup>
 * import { PdfViewer } from '@/components/PdfViewer';
 *
 * const showPreview = ref(false);
 * const pdfUrl = ref('');
 *
 * function previewPdf() {
 *   pdfUrl.value = '/api/file/example.pdf';
 *   showPreview.value = true;
 * }
 * </script>
 * ```
 *
 * 7. 懒加载优化(适用于大文档)
 * ```vue
 * <template>
 *   <PdfViewer
 *     :url="pdfUrl"
 *     title="大文档.pdf"
 *     :disable-lazy-load="false"
 *     :lazy-load-batch-size="3"
 *   />
 * </template>
 * ```
 *
 * 8. 自定义配置
 * ```vue
 * <template>
 *   <PdfViewer
 *     :url="pdfUrl"
 *     title="文档.pdf"
 *     :show-download="true"
 *     :show-print="true"
 *     :show-fullscreen="true"
 *     :show-page-input="true"
 *     :initial-scale="1.0"
 *     display-mode="continuous"
 *   />
 * </template>
 * ```
 *
 * 9. 禁用部分功能
 * ```vue
 * <template>
 *   <!-- 只读模式，不要用下载和打印 -->
 *   <PdfViewer
 *     :url="pdfUrl"
 *     :show-download="false"
 *     :show-print="false"
 *     :show-fullscreen="false"
 *   />
 * </template>
 * ```
 *
 * 10. 完整示例 - 文件预览窗口
 * ```vue
 * <template>
 *   <div>
 *     <NButton @click="openPreview">预览文件</NButton>
 *
 *     <NModal
 *       v-model:show="visible"
 *       preset="card"
 *       :title="fileName"
 *       style="width: 90%; max-width: 1200px"
 *     >
 *       <div style="height: 80vh">
 *         <PdfViewer
 *           v-if="isPdf"
 *           :url="fileUrl"
 *           :title="fileName"
 *           @load="handleLoad"
 *           @error="handleError"
 *         />
 *         <NImage
 *           v-else-if="isImage"
 *           :src="fileUrl"
 *           preview
 *         />
 *         <NEmpty v-else description="不支持预览此文件格式" />
 *       </div>
 *     </NModal>
 *   </div>
 * </template>
 *
 * <script setup lang="ts">
 * import { PdfViewer } from '@/components/PdfViewer';
 *
 * const visible = ref(false);
 * const fileUrl = ref('');
 * const fileName = ref('');
 *
 * function openPreview(row: any) {
 *   fileUrl.value = row.url;
 *   fileName.value = row.name;
 *   visible.value = true;
 * }
 *
 * function isPdf() {
 *   return /\.pdf$/i.test(fileName.value);
 * }
 *
 * function isImage() {
 *   return /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName.value);
 * }
 *
 * function handleLoad(pageCount: number) {
 *   console.log(`PDF 加载完成: ${pageCount} 页`);
 * }
 *
 * function handleError(error: Error) {
 *   console.error('加载失败:', error);
 * }
 * </script>
 * ```
 */

/**
 * PdfViewer 使用示例
 *
 * @example
 *
 * 1. 基础用法 - URL 加载
 * ```vue
 *
