<script setup lang="tsx">
/**
 * 文件预览主入口组件
 *
 * 支持的预览类型：
 * - PDF 文档 (使用 PDF.js)
 * - Word 文档 (使用 vue-office-docx)
 * - Excel 表格 (使用 Luckysheet)
 * - PPT 演示文稿 (使用 PDF.js 预览转换后的 PDF)
 * - 图片文件 (直接显示)
 * - OpenOffice 在线编辑
 */
import { computed, onMounted, onUnmounted, shallowRef, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NSpin,
  NDrawer,
  NDrawerContent,
  NSpace,
  NIcon,
  NEmpty,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  fetchGetFileInfoToById,
  fetchAddFileInCollect,
  fetchFindLog,
  fetchShareToUser,
  fetchAddLogByFileId,
  downloadFile
} from './file-preview-api';
import type { FileInfo, FileAuth, PreviewType } from './file-preview-types';
import { getPreviewType } from './file-preview-types';
import PdfPreview from './PdfPreview.vue';
import OfficePreview from './OfficePreview.vue';
import ExcelPreview from './ExcelPreview.vue';
import OpenOfficeEdit from './OpenOfficeEdit.vue';
import FileLogDrawer from './FileLogDrawer.vue';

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

const props = withDefaults(defineProps<Props>(), {
  fileId: undefined,
  fullscreen: false
});

// Emits
const emit = defineEmits<{
  (e: 'close'): void;
}>();

// 状态
const loading = ref(false);
const fileData = shallowRef<FileInfo | null>(null);
const authRel = ref<FileAuth>({});
const logShowFlag = ref(false);
const logFiles = ref<any[]>([]);

// 预览类型状态
const previewType = ref<PreviewType>('iframe');
const contentHeight = ref(600);

// 计算属性
const effectiveFileId = computed(() => {
  return props.fileId || (route.query.fileId as string);
});

const fileIdForPreview = computed(() => {
  return effectiveFileId.value;
});

// 图片格式列表
const imgExts = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];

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
  console.log('文件预览类型:', preview, '文件名:', file.fileShowName);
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
  (newVal) => {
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
          <img
            v-if="fileData?.thumbnailPath"
            class="file-icon"
            :src="fileData.thumbnailPath"
            alt=""
          />
          <span class="file-name">{{ fileData?.fileShowName || '加载中...' }}</span>
          <div class="file-meta">
            <span v-if="fileData?.createByName">
              上传用户：<span class="meta-value">{{ fileData.createByName }}</span>
            </span>
            <span v-if="fileData?.createDate" class="ml-15">
              上传时间：<span class="meta-value">{{ fileData.createDate }}</span>
            </span>
            <span v-if="fileData?.origUrl" class="ml-15">
              位置：<span class="meta-value">{{ fileData.origUrl }}</span>
            </span>
          </div>
        </div>

        <div class="header-right">
          <div class="action-btn" @click="handleToggleCollect" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="20" aria-hidden="true">
              <i class="i-material-symbols:favorite" />
            </n-icon>
            <span>{{ fileData?.collectType === 1 ? '取消收藏' : '收藏' }}</span>
          </div>

          <div class="action-btn" @click="handleShowLog" v-if="authRel.createAuth == 1 || authRel.ownerAuth == 1" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="20" aria-hidden="true">
              <i class="i-material-symbols:history" />
            </n-icon>
            <span>日志</span>
          </div>

          <div class="action-btn" @click="handleDownload" v-if="authRel.downAuth == 1 || authRel.ownerAuth == 1" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="20" aria-hidden="true">
              <i class="i-material-symbols:download" />
            </n-icon>
            <span>下载</span>
          </div>

          <NButton @click="handleGoBack">返回</NButton>
        </div>
      </div>

      <!-- 预览内容区 -->
      <div class="preview-content">
        <!-- PDF 预览 -->
        <PdfPreview
          v-if="previewType === 'pdf' && fileData"
          :file-id="fileData.id"
          :file-info="fileData"
          :height="contentHeight"
          @fallback="previewType = 'iframe'"
        />

        <!-- Word 预览 -->
        <OfficePreview
          v-else-if="previewType === 'docx' && fileData"
          :src="fileData.fileHref"
          :file-name="fileData.fileShowName"
          type="docx"
          :height="contentHeight"
        />

        <!-- Excel 预览 -->
        <ExcelPreview
          v-else-if="previewType === 'xlsx' && fileData"
          :src="fileData.fileHref"
          :file-name="fileData.fileShowName"
          :height="contentHeight"
        />

        <!-- 图片预览 -->
        <div
          v-else-if="previewType === 'image' && fileData"
          class="image-preview"
          :style="{ height: contentHeight + 'px' }"
        >
          <img :src="fileData.fileHref" :alt="fileData.fileShowName" />
        </div>

        <!-- iframe 通用预览 -->
        <iframe
          v-else-if="previewType === 'iframe' && fileData"
          :src="`/onlineFilePreview/onlinePreview?url=${encodeURIComponent(btoa(fileData.fileHref))}`"
          class="iframe-preview"
          :style="{ height: contentHeight + 'px' }"
          frameborder="0"
        ></iframe>

        <!-- 不支持的格式 -->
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
