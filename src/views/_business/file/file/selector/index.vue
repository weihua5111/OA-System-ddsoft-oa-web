<script setup lang="tsx">
/**
 * 文件选择器入口
 * 提供文件选择功能供其他模块调用
 */
import { ref } from 'vue';
import type { FileItem } from '@/types/api/file';
import FileSelector from './FileSelector.vue';

defineOptions({
  name: 'FileSelectorIndex'
});

// 是否显示选择器
const visible = ref(false);

// 选择器配置
const config = ref({
  title: '选择文件',
  fileOnly: false,
  fileTypes: [] as string[],
  multiple: false,
  callback: null as ((files: FileItem | FileItem[]) => void) | null
});

// 显示选择器
function show(options?: {
  title?: string;
  fileOnly?: boolean;
  fileTypes?: string[];
  multiple?: boolean;
  callback?: (files: FileItem | FileItem[]) => void;
}) {
  config.value = {
    title: options?.title || '选择文件',
    fileOnly: options?.fileOnly || false,
    fileTypes: options?.fileTypes || [],
    multiple: options?.multiple || false,
    callback: options?.callback || null
  };
  visible.value = true;
}

// 隐藏选择器
function hide() {
  visible.value = false;
}

// 确认选择
function handleConfirm(files: FileItem | FileItem[]) {
  if (config.value.callback) {
    config.value.callback(files);
  }
}

// 取消选择
function handleCancel() {
  config.value.callback = null;
}

// 暴露方法给外部调用
defineExpose({
  show,
  hide
});
</script>

<template>
  <FileSelector
    :visible="visible"
    :title="config.title"
    :file-only="config.fileOnly"
    :file-types="config.fileTypes"
    :multiple="config.multiple"
    @update:visible="visible = $event"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  />
</template>
