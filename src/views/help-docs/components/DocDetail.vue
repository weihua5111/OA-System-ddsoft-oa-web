<script setup lang="ts">
/**
 * 20261112-chenweihua：帮文库「文件详情」内容区。
 *
 * <p>来源从 mock 文档改成文件管理器的真实文件：按 fileId 拉详情，图片/PDF 直接内嵌预览，
 * 其它类型交给全站统一预览（openFilePreview），不再伪造一份文档正文。</p>
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NSpin } from 'naive-ui';
import { fileContentBlob } from '@/service/api/filemanager';
import { formatSize } from '@/utils/format-size';
import { openFilePreview } from '@/components/file-viewer';
import type { FileListItem } from '@/types/api/filemanager';
import { getFileDetail, toDocType } from '../doc-mapper';
import DocTypeIcon from './DocTypeIcon.vue';

const props = defineProps<{
  /** 文件管理器文件 ID */
  fileId: string;
}>();

const loading = ref(false);
const file = ref<FileListItem | null>(null);
/** 内嵌预览用的 blob: 地址（图片/PDF） */
const objectUrl = ref('');

const fileType = computed(() => String(file.value?.fileType ?? ''));
const isImage = computed(() => fileType.value === 'image');
const isPdf = computed(() => fileType.value === 'pdf');
const iconType = computed(() => toDocType(fileType.value));

/** 释放上一个 blob 地址，避免反复切换文件时内存泄漏 */
function releaseObjectUrl() {
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value);
  objectUrl.value = '';
}

/** 拉取字节并转 blob 地址（只有图片/PDF 需要内嵌，其余不白拉整份文件） */
async function loadInlinePreview(id: string) {
  if (!isImage.value && !isPdf.value) return;
  try {
    const res: any = await fileContentBlob(id);
    const blob = res instanceof Blob ? res : res?.data;
    if (blob instanceof Blob && blob.size > 0) objectUrl.value = URL.createObjectURL(blob);
  } catch {
    // 无下载权限、物理文件丢失等：保持信息态，用户仍可点「在线预览」走统一兜底
  }
}

async function load(id: string) {
  releaseObjectUrl();
  file.value = null;
  if (!id) return;
  loading.value = true;
  try {
    const detail = await getFileDetail(id);
    file.value = (detail ?? null) as FileListItem | null;
    await loadInlinePreview(id);
  } catch {
    file.value = null;
  } finally {
    loading.value = false;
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
onBeforeUnmount(releaseObjectUrl);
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
          <img v-if="objectUrl && isImage" :src="objectUrl" :alt="file.fileName" class="max-w-full rounded" />
          <iframe v-else-if="objectUrl && isPdf" :src="objectUrl" class="h-[70vh] w-full border-0 rounded" />
          <div v-else class="max-w-[520px] w-full rounded-lg bg-[#f7f8fa] px-6 py-10 text-center">
            <DocTypeIcon :type="iconType" :size="40" class="mx-auto" />
            <div class="mt-3 text-[14px] text-[#1f2329]">{{ file.fileName }}</div>
            <div class="mt-1 text-[12px] text-[#8a8f99]">该文件类型不支持内嵌预览，请点击右上角「在线预览」查看</div>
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
