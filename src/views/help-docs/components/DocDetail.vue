<script setup lang="ts">
/**
 * 20261112-chenweihua：帮文库「文件详情」内容区。
 *
 * <p>来源从 mock 文档改成文件管理器的真实文件：按 fileId 拉详情，图片直接内嵌，
 * 其余类型（含 PDF/Office）交给全站统一预览 openFilePreview。
 * 不在这里用 iframe 渲染 PDF：项目内已确认 Chromium 系 webview 缺少 PDF 插件时
 * iframe 吃 blob 地址会「不报错、不下载、一片空白」，统一预览里有 pdf.js 兜底。</p>
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NSpin } from 'naive-ui';
import { fileContentBlob } from '@/service/api/filemanager';
import { formatSize } from '@/utils/format-size';
import type { FileListItem } from '@/types/api/filemanager';
import { openFilePreview } from '@/components/file-viewer';
import { getFileDetail, toDocType } from '../doc-mapper';
import DocTypeIcon from './DocTypeIcon.vue';

const props = defineProps<{
  /** 文件管理器文件 ID */
  fileId: string;
}>();

const loading = ref(false);
const file = ref<FileListItem | null>(null);
/** 图片内嵌预览用的 blob: 地址 */
const objectUrl = ref('');
/**
 * 请求序号：文件夹详情里快速点不同文件时，旧请求可能后返回。
 * 用它丢弃过期响应，避免「旧文件内容覆盖新文件」以及旧 blob 地址泄漏。
 */
let requestSeq = 0;

const fileType = computed(() => String(file.value?.fileType ?? ''));
const isImage = computed(() => fileType.value === 'image');
const iconType = computed(() => toDocType(fileType.value));

/** 释放 blob 地址，避免反复切换文件时内存泄漏 */
function releaseObjectUrl() {
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value);
  objectUrl.value = '';
}

async function load(id: string) {
  // 先递增再取值：本次请求的序号即当前最新序号，任何后续请求都会把它顶掉
  requestSeq += 1;
  const seq = requestSeq;
  releaseObjectUrl();
  file.value = null;
  if (!id) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const detail = await getFileDetail(id);
    if (seq !== requestSeq) return;
    file.value = (detail ?? null) as FileListItem | null;
    // 只有图片值得内嵌：其它类型渲染不了，别白拉整份文件（统一预览会自己取字节）
    if (!file.value || !isImage.value) return;
    const res: any = await fileContentBlob(id);
    if (seq !== requestSeq) return;
    const blob = res instanceof Blob ? res : res?.data;
    if (blob instanceof Blob && blob.size > 0) objectUrl.value = URL.createObjectURL(blob);
  } catch {
    if (seq === requestSeq) file.value = null;
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

/** 全站统一预览（引擎级联 + 下载兜底都在里面） */
function handlePreview() {
  if (!file.value) return;
  openFilePreview({
    fileId: file.value.id,
    fileName: file.value.fileName,
    fileHref: file.value.fileHref,
    fileSize: file.value.fileSize
  });
}

watch(() => props.fileId, load, { immediate: true });

onBeforeUnmount(() => {
  // 递增序号让在途请求作废，防止组件卸载后还去 createObjectURL
  requestSeq += 1;
  releaseObjectUrl();
});
</script>

<template>
  <div class="h-full min-h-0 flex flex-col">
    <div class="mb-3 flex shrink-0 items-center gap-3 rounded-lg bg-white px-5 py-3">
      <DocTypeIcon :type="iconType" :size="22" />
      <h1 class="truncate text-[16px] text-[#1f2329] font-bold">{{ file?.fileName || '文件详情' }}</h1>
      <div class="flex-1"></div>
      <NButton v-if="file" size="small" type="primary" ghost @click="handlePreview">在线预览</NButton>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto rounded-lg bg-white px-6 py-6">
      <NSpin :show="loading">
        <div v-if="file" class="flex flex-col items-center gap-4">
          <img v-if="objectUrl" :src="objectUrl" :alt="file.fileName" class="max-w-full rounded" />
          <div v-else class="max-w-[520px] w-full rounded-lg bg-[#f7f8fa] px-6 py-10 text-center">
            <DocTypeIcon :type="iconType" :size="40" class="mx-auto" />
            <div class="mt-3 text-[14px] text-[#1f2329]">{{ file.fileName }}</div>
            <div class="mt-1 text-[12px] text-[#8a8f99]">
              {{ isImage ? '图片预览加载失败' : '点击右上角「在线预览」查看文件内容' }}
            </div>
          </div>

          <div class="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[12px] text-[#8a8f99]">
            <span>大小：{{ formatSize(file.fileSize) }}</span>
            <span>修改时间：{{ file.updateTime || file.createTime || '-' }}</span>
          </div>
        </div>
        <div v-else-if="!loading" class="py-16 text-center text-[13px] text-[#8a8f99]">未找到该文件</div>
      </NSpin>
    </div>
  </div>
</template>
