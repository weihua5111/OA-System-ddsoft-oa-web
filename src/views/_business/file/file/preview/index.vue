<script setup lang="ts">
/**
 * /file/file/preview 路由页：拉文件元信息后走全站统一预览浮层
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NEmpty,
  NIcon,
  NLayout,
  NLayoutContent,
  NLayoutHeader,
  NSpace,
  NSpin,
  NText,
  useMessage
} from 'naive-ui';
import { ArrowBackOutline, DownloadOutline, HeartOutline, RefreshOutline } from '@vicons/ionicons5';
import { fetchGetFileInfoToById } from '@/service/api/document-api';
import { fetchAddFileInCollect } from '@/service/api/file';
import { openFilePreview, resolvePreviewFileUrl } from '@/components/file-viewer';

const props = defineProps<{
  fileId?: string | number;
}>();

defineOptions({ name: 'FilePreview' });

const router = useRouter();
const route = useRoute();
const message = useMessage();

const loading = ref(false);
const fileInfo = ref<any>(null);
const error = ref<string | null>(null);

// route.query.fileId 可能是 string | string[] | null，统一收敛成 string
const currentFileId = computed(() => String(props.fileId || route.query.fileId || ''));

const isCollected = computed(() => fileInfo.value?.collectType === 1);

function openUnifiedPreview(file: any) {
  if (!file) return;
  openFilePreview({
    fileId: file.id ?? currentFileId.value,
    fileName: file.fileShowName || file.fileName || '文件',
    fileHref: file.fileHref || '',
    fileSize: file.fileSize ?? file.size ?? null
  });
}

async function loadFileInfo() {
  if (!currentFileId.value) {
    error.value = '文件ID无效';
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = null;

  try {
    const res: any = await fetchGetFileInfoToById({ fileId: currentFileId.value });
    const ok = res?.code === 0 || res?.code === '0' || res?.id;
    const data = res?.data || res;
    if (ok && data) {
      fileInfo.value = data;
      openUnifiedPreview(data);
    } else {
      error.value = res?.message || res?.msg || '获取文件信息失败';
    }
  } catch (err: any) {
    console.error('获取文件信息失败:', err);
    error.value = err?.message || '获取文件信息失败';
  } finally {
    loading.value = false;
  }
}

function handleBack() {
  router.back();
}

async function handleFavorite() {
  if (!fileInfo.value || !currentFileId.value) return;
  try {
    const res: any = await fetchAddFileInCollect({
      fileId: currentFileId.value,
      type: isCollected.value ? 2 : 1
    });
    if (res?.code === 0 || res?.code === '0') {
      message.success(isCollected.value ? '已取消收藏' : '已添加收藏');
      fileInfo.value.collectType = isCollected.value ? 0 : 1;
    }
  } catch {
    message.error('操作失败');
  }
}

function handleDownload() {
  if (!fileInfo.value?.fileHref) {
    message.warning('文件地址不存在');
    return;
  }
  const url = resolvePreviewFileUrl(fileInfo.value.fileHref);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileInfo.value.fileShowName || 'file';
  link.target = '_blank';
  link.rel = 'noopener';
  link.setAttribute('data-no-file-preview', '');
  link.click();
}

function handleRefresh() {
  loadFileInfo();
}

watch(
  () => currentFileId.value,
  id => {
    if (id) loadFileInfo();
  },
  { immediate: true }
);
</script>

<template>
  <NLayout class="file-preview-page">
    <NLayoutHeader class="preview-header" bordered>
      <div class="header-content">
        <NSpace align="center">
          <NButton quaternary @click="handleBack">
            <template #icon>
              <NIcon><ArrowBackOutline /></NIcon>
            </template>
          </NButton>
          <NText class="file-title" :title="fileInfo?.fileShowName">
            {{ fileInfo?.fileShowName || '加载中...' }}
          </NText>
        </NSpace>

        <NSpace align="center">
          <NButton quaternary :disabled="!fileInfo" @click="handleFavorite">
            <template #icon>
              <NIcon><HeartOutline /></NIcon>
            </template>
          </NButton>
          <NButton quaternary :disabled="!fileInfo" @click="handleDownload">
            <template #icon>
              <NIcon><DownloadOutline /></NIcon>
            </template>
          </NButton>
          <NButton quaternary @click="handleRefresh">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
          </NButton>
        </NSpace>
      </div>
    </NLayoutHeader>

    <NLayoutContent class="preview-content">
      <NSpin v-if="loading" size="large" />
      <NText v-else-if="error" type="error" class="error-message">{{ error }}</NText>
      <NEmpty v-else-if="fileInfo" description="文件预览已在浮层打开">
        <template #extra>
          <NSpace>
            <NButton type="primary" @click="openUnifiedPreview(fileInfo)">打开预览</NButton>
            <NButton @click="handleDownload">下载</NButton>
          </NSpace>
        </template>
      </NEmpty>
      <NEmpty v-else description="暂无可预览文件" />
    </NLayoutContent>
  </NLayout>
</template>

<style scoped lang="scss">
.file-preview-page {
  height: 100vh;
  display: flex;
  flex-direction: column;

  .preview-header {
    flex-shrink: 0;
    background: rgb(var(--container-bg-color));

    .header-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;

      .file-title {
        font-size: 16px;
        font-weight: 500;
        max-width: 400px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  .preview-content {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;

    .error-message {
      padding: 40px;
      text-align: center;
    }
  }
}
</style>
