<script setup lang="tsx">
/**
 * 文件预览入口
 * 根据文件类型自动选择预览组件
 */
import { ref, computed, onMounted, watch } from 'vue';
import {
  NLayout,
  NLayoutHeader,
  NLayoutContent,
  NButton,
  NIcon,
  NSpace,
  NText,
  NSpin,
  useMessage
} from 'naive-ui';
import {
  RefreshOutline,
  DownloadOutline,
  DocumentOutline,
  ArrowBackOutline,
  HeartOutline
} from '@vicons/ionicons5';;;
import { useRouter, useRoute } from 'vue-router';
import PdfPreview from './PdfPreview.vue';
import WordPreview from './WordPreview.vue';
import ExcelPreview from './ExcelPreview.vue';
import ImagePreview from './ImagePreview.vue';
import PptPreview from './PptPreview.vue';
import { fetchGetFileInfoToById } from '@/service/api/document-api';
import { 
  fetchAddFileInCollect,
  fetchShareToUser 
} from '@/service/api/file';

defineOptions({
  name: 'FilePreview'
});

const props = defineProps<{
  /** 文件ID */
  fileId?: string | number;
}>();

const router = useRouter();
const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(true);
const fileInfo = ref<any>(null);
const error = ref<string | null>(null);

// 获取文件ID
const currentFileId = computed(() => {
  return props.fileId || route.query.fileId;
});

// 获取文件扩展名
const fileExtension = computed(() => {
  if (!fileInfo.value?.fileShowName) return '';
  const name = fileInfo.value.fileShowName;
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop()?.toLowerCase() || '' : '';
});

// 文件类型
const fileType = computed(() => {
  const ext = fileExtension.value;
  
  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return 'image';
  }
  
  // PDF
  if (ext === 'pdf') {
    return 'pdf';
  }
  
  // Word
  if (['doc', 'docx'].includes(ext)) {
    return 'word';
  }
  
  // Excel
  if (['xls', 'xlsx', 'et'].includes(ext)) {
    return 'excel';
  }
  
  // PPT
  if (['ppt', 'pptx'].includes(ext)) {
    return 'ppt';
  }
  
  // 文本
  if (['txt', 'md', 'json', 'xml', 'html', 'css', 'js', 'ts'].includes(ext)) {
    return 'text';
  }
  
  // 视频
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) {
    return 'video';
  }
  
  // 音频
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) {
    return 'audio';
  }
  
  // 压缩包
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return 'archive';
  }
  
  return 'unknown';
});

// 是否收藏
const isCollected = computed(() => {
  return fileInfo.value?.collectType === 1;
});

// 加载文件信息
async function loadFileInfo() {
  if (!currentFileId.value) {
    error.value = '文件ID无效';
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = null;

  try {
    const res = await fetchGetFileInfoToById({ fileId: currentFileId.value });
    if (res.code === 0 || res.code === '0') {
      fileInfo.value = res.data;
    } else {
      error.value = res.message || res.msg || '获取文件信息失败';
    }
  } catch (err: any) {
    console.error('获取文件信息失败:', err);
    error.value = err.message || '获取文件信息失败';
  } finally {
    loading.value = false;
  }
}

// 返回
function handleBack() {
  router.back();
}

// 收藏/取消收藏
async function handleFavorite() {
  try {
    const res = await fetchAddFileInCollect({
      fileId: currentFileId.value,
      type: isCollected.value ? 2 : 1
    });
    if (res.code === 0 || res.code === '0') {
      message.success(isCollected.value ? '已取消收藏' : '已添加收藏');
      fileInfo.value.collectType = isCollected.value ? 0 : 1;
    }
  } catch (err) {
    message.error('操作失败');
  }
}

// 分享
function handleShare() {
  // TODO: 打开分享弹窗
  message.info('分享功能开发中');
}

// 下载
function handleDownload() {
  const url = `/api${fileInfo.value.fileHref}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = fileInfo.value.fileShowName;
  link.click();
}

// 刷新
function handleRefresh() {
  loadFileInfo();
}

// 预览加载完成
function handlePreviewLoad() {
  console.log('预览加载完成');
}

// 预览加载错误
function handlePreviewError(err: any) {
  console.error('预览加载失败:', err);
}

// 监听文件ID变化
watch(() => currentFileId.value, () => {
  if (currentFileId.value) {
    loadFileInfo();
  }
}, { immediate: true });

// 生命周期
onMounted(() => {
  if (currentFileId.value) {
    loadFileInfo();
  }
});
</script>

<template>
  <NLayout class="file-preview-page">
    <!-- 顶部工具栏 -->
    <NLayoutHeader class="preview-header" bordered>
      <div class="header-content">
        <NSpace align="center">
          <NButton quaternary @click="handleBack" :aria-label="$t('common.ariaLabel.share')">
            <template #icon>
              <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
            </template>
          </NButton>
          
          <NText class="file-title" :title="fileInfo?.fileShowName">
            {{ fileInfo?.fileShowName || '加载中...' }}
          </NText>
        </NSpace>
        
        <NSpace align="center">
          <NButton quaternary @click="handleFavorite" :aria-label="$t('common.ariaLabel.share')">
            <template #icon>
              <NIcon aria-hidden="true"><HeartOutline /></NIcon>
            </template>
          </NButton>
          
          <NButton quaternary @click="handleShare" :aria-label="$t('common.ariaLabel.share')">
            <template #icon>
              <Icon icon="ion:-share-outline" aria-hidden="true" />
            </template>
          </NButton>
          
          <NButton quaternary @click="handleDownload">
            <template #icon>
              <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
            </template>
          </NButton>
          
          <NButton quaternary @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
          </NButton>
        </NSpace>
      </div>
    </NLayoutHeader>

    <!-- 预览内容 -->
    <NLayoutContent class="preview-content">
      <NSpin v-if="loading" />
      
      <NText v-else-if="error" type="error" class="error-message">
        {{ error }}
      </NText>
      
      <template v-else-if="fileInfo">
        <!-- 图片预览 -->
        <ImagePreview
          v-if="fileType === 'image'"
          :fileId="currentFileId"
          :imageUrl="fileInfo.fileHref"
          :fileName="fileInfo.fileShowName"
          @load="handlePreviewLoad"
          @error="handlePreviewError"
        />
        
        <!-- PDF预览 -->
        <PdfPreview
          v-else-if="fileType === 'pdf'"
          :fileId="currentFileId"
          :fileName="fileInfo.fileShowName"
          @load="handlePreviewLoad"
          @error="handlePreviewError"
        />
        
        <!-- Word预览 -->
        <WordPreview
          v-else-if="fileType === 'word'"
          :fileId="currentFileId"
          :fileUrl="fileInfo.fileHref"
          :fileName="fileInfo.fileShowName"
          @load="handlePreviewLoad"
          @error="handlePreviewError"
        />
        
        <!-- Excel预览 -->
        <ExcelPreview
          v-else-if="fileType === 'excel'"
          :fileId="currentFileId"
          :fileUrl="fileInfo.fileHref"
          :fileName="fileInfo.fileShowName"
          @load="handlePreviewLoad"
          @error="handlePreviewError"
        />
        
        <!-- PPT预览 -->
        <PptPreview
          v-else-if="fileType === 'ppt'"
          :fileId="currentFileId"
          :fileUrl="fileInfo.fileHref"
          :fileName="fileInfo.fileShowName"
          @load="handlePreviewLoad"
          @error="handlePreviewError"
        />
        
        <!-- 文本预览 -->
        <div v-else-if="fileType === 'text'" class="text-preview">
          <pre>{{ fileInfo.fileHref }}</pre>
        </div>
        
        <!-- 不支持的类型 -->
        <div v-else class="unsupported-preview">
          <NIcon aria-hidden="true"><DocumentOutline /></NIcon>
          <NText depth="3">暂不支持预览此文件类型: {{ fileExtension }}</NText>
          <NButton type="primary" @click="handleDownload">
            <template #icon>
              <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
            </template>
            下载文件
          </NButton>
        </div>
      </template>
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
    
    .text-preview {
      width: 100%;
      height: 100%;
      padding: 20px;
      background: rgb(var(--container-bg-color));
      overflow: auto;
      
      pre {
        margin: 0;
        white-space: pre-wrap;
        word-wrap: break-word;
      }
    }
    
    .unsupported-preview {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      padding: 40px;
    }
  }
}
</style>
