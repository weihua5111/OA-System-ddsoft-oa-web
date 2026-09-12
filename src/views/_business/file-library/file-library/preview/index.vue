<script setup lang="tsx">
/**
 * 文件预览主入口组件
 *
 * 降级链路（容错，非互斥开关）：
 * 1. 图片 → 原生展示
 * 2. 其它格式 → kkFileView 优先
 * 3. kk 不通 → Flyfish file-viewer（Office/PDF 等）
 * 4. 再失败 → 本页旧客户端预览（pdfjs / vue-office / Excel）或下载
 */
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NEmpty, NIcon, NSpace, NSpin, useDialog, useMessage } from 'naive-ui';
import {
  DeptFileViewer,
  KkFileViewPreview,
  isFileViewerEnabled,
  isFlyfishOfficePreviewable,
  resolvePreviewFileUrl
} from '@/components/file-viewer';
import {
  downloadFile,
  fetchAddFileInCollect,
  fetchAddLogByFileId,
  fetchFindLog,
  fetchGetFileInfoToById,
  fetchShareToUser
} from './file-preview-api';
import type { FileAuth, FileInfo, PreviewType } from './file-preview-types';
import { getPreviewType } from './file-preview-types';
import PdfPreview from './PdfPreview.vue';
import OfficePreview from './OfficePreview.vue';
import ExcelPreview from './ExcelPreview.vue';
import OpenOfficeEdit from './OpenOfficeEdit.vue';
import FileLogDrawer from './FileLogDrawer.vue';

const props = withDefaults(defineProps<Props>(), {
  fileId: undefined,
  fullscreen: false
});

// Emits
const emit = defineEmits<{
  (e: 'close'): void;
}>();

defineOptions({
  name: 'FilePreview'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// Props
interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 是否全屏模式 */
  fullscreen?: boolean;
}

// 状态
const loading = ref(false);
const fileData = shallowRef<FileInfo | null>(null);
const authRel = ref<FileAuth>({});
const logShowFlag = ref(false);
const logFiles = ref<any[]>([]);

// 预览类型状态
const previewType = ref<PreviewType>('iframe');
const contentHeight = ref(600);
/** kkFileView 失败后进入下一档 */
const kkFailed = ref(false);
/** file-viewer 也失败后进入旧客户端预览 / 下载 */
const flyfishFailed = ref(false);

const canUseFlyfish = computed(() => {
  if (!isFileViewerEnabled() || !fileData.value) return false;
  return isFlyfishOfficePreviewable(fileData.value.fileShowName);
});

/** 优先 kk（图片除外） */
const showKkPreview = computed(() => {
  return Boolean(fileData.value) && previewType.value !== 'image' && !kkFailed.value;
});

/** kk 不通后降级 file-viewer */
const showFlyfishPreview = computed(() => {
  return Boolean(fileData.value) && kkFailed.value && !flyfishFailed.value && canUseFlyfish.value;
});

/** 两档都不可用时走旧链路 */
const showLegacyPreview = computed(() => {
  if (!fileData.value || previewType.value === 'image') return false;
  if (!kkFailed.value) return false;
  if (canUseFlyfish.value && !flyfishFailed.value) return false;
  return true;
});

// 计算属性
const effectiveFileId = computed(() => {
  return props.fileId || (route.query.fileId as string);
});

// 方法
async function loadFileDetail() {
  if (!effectiveFileId.value) {
    message.error('文件ID不存在');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchGetFileInfoToById({ fileId: effectiveFileId.value });
    if (res.code == 0 || res.code === 0) {
      fileData.value = res as unknown as FileInfo;
      // 合并 authRel
      if ((res as any).authRel) {
        authRel.value = (res as any).authRel;
      }
      handleFilePreview(res);
    } else {
      message.error((res as any).message || '加载文件详情失败');
    }
  } catch (error) {
    console.error('加载文件详情失败:', error);
    message.error('加载文件详情失败');
  } finally {
    loading.value = false;
  }
}

function handleFilePreview(file: any) {
  const preview = getPreviewType(file.fileShowName);
  previewType.value = preview;
  kkFailed.value = false;
  flyfishFailed.value = false;
}

/** kkFileView 不通 → 降级 file-viewer / 旧链路 */
function handleKkFallback() {
  kkFailed.value = true;
}

/** file-viewer 不通 → 再降级旧链路或下载 */
function handleFlyfishFallback() {
  flyfishFailed.value = true;
}

// 收藏/取消收藏
async function handleToggleCollect() {
  if (!fileData.value) return;

  const currentType = fileData.value.collectType === 1 ? 2 : 1;
  try {
    const res = await fetchAddFileInCollect({
      fileId: fileData.value.id,
      type: currentType
    });
    if (res.code == 0 || res.code === '0') {
      message.success('操作成功');
      if (fileData.value) {
        fileData.value.collectType = currentType;
      }
    } else {
      message.error(res.message || '操作失败');
    }
  } catch (error) {
    console.error('收藏操作失败:', error);
    message.error('操作失败');
  }
}

// 下载
function handleDownload() {
  if (!fileData.value) return;

  const url = `/api${fileData.value.fileHref}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = fileData.value.fileShowName;
  link.click();

  // 添加下载日志
  fetchAddLogByFileId({ fileId: fileData.value.id });
}

// 显示日志
async function handleShowLog() {
  if (!effectiveFileId.value) return;

  logShowFlag.value = true;
  try {
    const res = await fetchFindLog({
      fileId: effectiveFileId.value,
      pageSize: 100,
      pageNo: 1,
      type: 1
    });
    if (res.code === '0') {
      logFiles.value = res.data || [];
    } else {
      message.error(res.message || '加载日志失败');
    }
  } catch (error) {
    console.error('加载日志失败:', error);
    message.error('加载日志失败');
  }
}

// 隐藏日志
function handleHideLog() {
  logShowFlag.value = false;
}

// 返回
function handleGoBack() {
  router.go(-1);
}

// 初始化
onMounted(() => {
  // 计算内容高度
  contentHeight.value = window.innerHeight - 148;

  // 加载文件详情
  if (effectiveFileId.value) {
    loadFileDetail();
  }

  // ESC 关闭预览
  const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      emit('close');
    }
  };
  document.addEventListener('keydown', handleKeydown);

  // 清理
  onUnmounted(() => {
    document.removeEventListener('keydown', handleKeydown);
  });
});

// 监听 fileId 变化
watch(
  () => effectiveFileId.value,
  newVal => {
    if (newVal) {
      loadFileDetail();
    }
  }
);
</script>

<template>
  <div class="file-preview-container">
    <NSpin :show="loading">
      <!-- 头部 -->
      <div class="preview-header">
        <div class="header-left">
          <img v-if="fileData?.thumbnailPath" class="file-icon" :src="fileData.thumbnailPath" alt="" />
          <span class="file-name">{{ fileData?.fileShowName || '加载中...' }}</span>
          <div class="file-meta">
            <span v-if="fileData?.createByName">
              上传用户：
              <span class="meta-value">{{ fileData.createByName }}</span>
            </span>
            <span v-if="fileData?.createDate" class="ml-15">
              上传时间：
              <span class="meta-value">{{ fileData.createDate }}</span>
            </span>
            <span v-if="fileData?.origUrl" class="ml-15">
              位置：
              <span class="meta-value">{{ fileData.origUrl }}</span>
            </span>
          </div>
        </div>

        <div class="header-right">
          <div
            class="action-btn"
            role="button"
            tabindex="0"
            @click="handleToggleCollect"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NIcon size="20" aria-hidden="true">
              <i class="i-material-symbols:favorite" />
            </NIcon>
            <span>{{ fileData?.collectType === 1 ? '取消收藏' : '收藏' }}</span>
          </div>

          <div
            v-if="authRel.createAuth == 1 || authRel.ownerAuth == 1"
            class="action-btn"
            role="button"
            tabindex="0"
            @click="handleShowLog"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NIcon size="20" aria-hidden="true">
              <i class="i-material-symbols:history" />
            </NIcon>
            <span>日志</span>
          </div>

          <div
            v-if="authRel.downAuth == 1 || authRel.ownerAuth == 1"
            class="action-btn"
            role="button"
            tabindex="0"
            @click="handleDownload"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NIcon size="20" aria-hidden="true">
              <i class="i-material-symbols:download" />
            </NIcon>
            <span>下载</span>
          </div>

          <NButton @click="handleGoBack">返回</NButton>
        </div>
      </div>

      <!-- 预览内容区：kk → file-viewer → 旧客户端，逐级降级 -->
      <div class="preview-content">
        <!-- 图片：原生展示 -->
        <div v-if="previewType === 'image' && fileData" class="image-preview" :style="{ height: contentHeight + 'px' }">
          <img :src="resolvePreviewFileUrl(fileData.fileHref) || fileData.fileHref" :alt="fileData.fileShowName" />
        </div>

        <!-- 1) 优先 kkFileView -->
        <KkFileViewPreview
          v-else-if="showKkPreview && fileData"
          :file-id="fileData.id"
          :file-info="fileData"
          :height="contentHeight"
          @fallback="handleKkFallback"
        />

        <!-- 2) kk 不通 → Flyfish file-viewer -->
        <DeptFileViewer
          v-else-if="showFlyfishPreview && fileData"
          :url="fileData.fileHref"
          :file-name="fileData.fileShowName"
          :height="contentHeight"
          @error="handleFlyfishFallback"
          @unsupported="handleFlyfishFallback"
        />

        <!-- 3) 再降级：旧 PDF.js -->
        <PdfPreview
          v-else-if="showLegacyPreview && previewType === 'pdf' && fileData"
          :file-id="fileData.id"
          :file-info="fileData"
          :height="contentHeight"
          @fallback="handleDownload"
        />

        <!-- 3) 再降级：旧 Word -->
        <OfficePreview
          v-else-if="showLegacyPreview && previewType === 'docx' && fileData"
          :src="fileData.fileHref"
          :file-name="fileData.fileShowName"
          type="docx"
          :height="contentHeight"
        />

        <!-- 3) 再降级：旧 Excel -->
        <ExcelPreview
          v-else-if="showLegacyPreview && previewType === 'xlsx' && fileData"
          :src="fileData.fileHref"
          :file-name="fileData.fileShowName"
          :height="contentHeight"
        />

        <!-- 最终兜底 -->
        <NEmpty v-else-if="fileData" description="当前无法在线预览该文件">
          <template #extra>
            <NButton type="primary" @click="handleDownload">下载查看</NButton>
          </template>
        </NEmpty>

        <NEmpty v-else description="暂不支持预览该格式">
          <template #extra>
            <NButton type="primary" @click="handleDownload">下载查看</NButton>
          </template>
        </NEmpty>
      </div>
    </NSpin>

    <!-- 日志抽屉 -->
    <NDrawer v-model:show="logShowFlag" :width="839" placement="right">
      <NDrawerContent title="操作日志" :native-scrollbar="false">
        <FileLogDrawer :files="logFiles" @close="handleHideLog" />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped lang="scss">
.file-preview-container {
  height: 100%;
}

.preview-header {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .header-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;

    .file-icon {
      position: relative;
      top: -2px;
      max-height: 23px;
      max-width: 32px;
      padding: 0 3px;
      margin-right: 4px;
    }

    .file-name {
      font-size: 18px;
      font-weight: 700;
      color: #101010;
    }

    .file-meta {
      width: 100%;
      margin-top: 8px;
      font-size: 14px;
      color: #666;

      .ml-15 {
        margin-left: 15px;
      }

      .meta-value {
        color: #18a058;
      }
    }
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 16px;

    .action-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
      font-size: 14px;
      color: #333;
      transition: color 0.2s;

      &:hover {
        color: #18a058;
      }

      span {
        margin-top: 4px;
      }
    }
  }
}

.preview-content {
  margin-top: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  min-height: 400px;

  .iframe-preview {
    width: 100%;
    border: none;
    border-radius: 12px;
  }

  .image-preview {
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 20px;
    overflow: auto;

    img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      border-radius: 8px;
    }
  }
}
</style>
