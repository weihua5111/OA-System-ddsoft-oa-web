<script setup lang="ts">
/**
 * 合同文件预览组件
 * FlowEngine 人事管理模块
 * 功能：支持 Word、Excel、PDF、图片等文件预览
 */
import { defineOptions } from 'vue';
import { ref, computed, watch, onMounted } from 'vue';
import {
  NModal,
  NCard,
  NIcon,
  NSpin,
  NButton,
  NSpace,
  NAlert,
  useMessage
} from 'naive-ui';
import DocViewer from '@/components/DocViewer/DocViewer.vue';
import PdfViewer from '@/components/PdfViewer/PdfViewer.vue';

defineOptions({ name: 'ContractFilePreview' });

interface Props {
  visible: boolean;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  fileUrl: '',
  fileName: '',
  fileType: ''
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);

// 文件类型检测
const fileType = computed(() => {
  if (props.fileType) return props.fileType;
  const ext = props.fileName?.split('.').pop()?.toLowerCase() || '';
  return ext;
});

// 判断是否为图片
const isImage = computed(() => {
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];
  return imageExts.includes(fileType.value);
});

// 判断是否为 PDF
const isPdf = computed(() => {
  return fileType.value === 'pdf';
});

// 判断是否为 Word
const isWord = computed(() => {
  const wordExts = ['doc', 'docx'];
  return wordExts.includes(fileType.value);
});

// 判断是否为 Excel
const isExcel = computed(() => {
  const excelExts = ['xls', 'xlsx'];
  return excelExts.includes(fileType.value);
});

// 判断是否为在线预览文件
const isOnlinePreview = computed(() => {
  return !isImage.value && !isPdf.value && !isWord.value && !isExcel.value;
});

// 完整文件 URL
const fullFileUrl = computed(() => {
  if (props.fileUrl.startsWith('/')) {
    return `/api${props.fileUrl}`;
  }
  return props.fileUrl;
});

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  emit('close');
}

// 下载文件
function handleDownload() {
  if (!props.fileUrl) return;
  const link = document.createElement('a');
  link.href = fullFileUrl.value;
  link.download = props.fileName;
  link.target = '_blank';
  link.click();
  message.success('开始下载');
}

// 预览图片
const imagePreviewUrl = computed(() => fullFileUrl.value);

// 在线预览 URL
const onlinePreviewUrl = computed(() => {
  if (!props.fileUrl) return '';
  const encoded = btoa(props.fileUrl);
  return `/onlineFilePreview/onlinePreview?url=${encodeURIComponent(encoded)}`;
});

// 监听文件变化
watch(() => props.visible, (val) => {
  if (val && !props.fileUrl) {
    message.warning('文件地址为空');
  }
});
</script>

<template>
  <n-modal
    :show="visible"
    :mask-closable="true"
    preset="card"
    :title="`预览 - ${fileName}`"
    style="width: 90vw; max-width: 1200px; height: 90vh"
    :bordered="false"
    @update:show="handleClose"
  >
    <template #header-extra>
      <n-space>
        <n-button size="small" @click="handleDownload">
          <template #icon>
            <n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon>
          </template>
          下载
        </n-button>
      </n-space>
    </template>

    <div class="preview-container">
      <!-- 图片预览 -->
      <template v-if="isImage">
        <div class="image-preview">
          <img :src="imagePreviewUrl" :alt="fileName" />
        </div>
      </template>

      <!-- PDF预览 -->
      <template v-else-if="isPdf">
        <pdf-viewer :url="fullFileUrl" />
      </template>

      <!-- Word预览 -->
      <template v-else-if="isWord">
        <doc-viewer :url="fullFileUrl" :file-name="fileName" file-type="word" />
      </template>

      <!-- Excel预览 -->
      <template v-else-if="isExcel">
        <doc-viewer :url="fullFileUrl" :file-name="fileName" file-type="excel" />
      </template>

      <!-- 在线预览 -->
      <template v-else>
        <div class="online-preview">
          <n-alert type="info" title="在线预览">
            正在打开在线预览，请稍候...
          </n-alert>
          <iframe
            :src="onlinePreviewUrl"
            class="preview-iframe"
            frameborder="0"
          />
        </div>
      </template>
    </div>
  </n-modal>
</template>

<style scoped>
.preview-container {
  height: calc(90vh - 120px);
  overflow: hidden;
}

.image-preview {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
  overflow: auto;
}

.image-preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.online-preview {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.preview-iframe {
  flex: 1;
  width: 100%;
  border-radius: 8px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e8e8e8;
}
</style>
