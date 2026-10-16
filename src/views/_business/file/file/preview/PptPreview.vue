<script setup lang="tsx">
/**
 * PPT预览组件
 * 使用 iframe 方式加载 PPTist 进行预览
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NIcon, NSpace, NSpin, NText, useMessage } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: any): void;
}>();

defineOptions({
  name: 'PptPreview'
});

interface Props {
  /** 文件ID */
  fileId: string | number;
  /** 文件路径 */
  fileUrl?: string;
  /** 文件名 */
  fileName?: string;
}

const message = useMessage();

// 状态
const loading = ref(true);
const error = ref<string | null>(null);
const iframeRef = ref<HTMLIFrameElement | null>(null);

// PPTist 服务地址（可从配置获取）
const PPTIST_URL = ref('');

// 加载完成
function handleLoad() {
  loading.value = false;
  emit('load');
}

// 加载错误
function handleError() {
  loading.value = false;
  error.value = 'PPT 加载失败，请检查 PPTist 服务是否正常运行';
  emit('error', error.value);
}

// 发送消息给 iframe
function sendMessage(message: any) {
  // 20261016 安全修复：PPTist 是独立服务，固定 targetOrigin 为该服务源，
  // 不再用 '*' 广播；URL 未配置或非法时直接跳过（此时 iframe 无有效内容窗口）。
  const origin = pptistOrigin();
  if (!origin) return;
  iframeRef.value?.contentWindow?.postMessage(message, origin);
}

/** PPTist iframe 的期望源；URL 为空或非法时返回空串（收发消息均跳过） */
function pptistOrigin(): string {
  try {
    return PPTIST_URL.value ? new URL(PPTIST_URL.value).origin : '';
  } catch {
    return '';
  }
}

// 下载
function handleDownload() {
  const url = `/api/fe/file_manager/download?fileId=${props.fileId}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = props.fileName || 'document.pptx';
  link.click();
}

// 生命周期
onMounted(() => {
  // 监听来自 iframe 的消息
  window.addEventListener('message', handleMessage);
});

onBeforeUnmount(() => {
  window.removeEventListener('message', handleMessage);
});

// 处理 iframe 发来的消息
function handleMessage(event: MessageEvent) {
  // 20261016 安全修复：此前完全不校验来源，任意页面（或被嵌套的第三方帧）
  // 均可伪造 READY 指令诱导向攻击者控制的帧下发文件内容。
  // 现在双重校验：消息必须来自当前 PPTist iframe 的内容窗口，且源一致。
  const win = iframeRef.value?.contentWindow;
  if (!win || event.source !== win) return;
  if (event.origin !== pptistOrigin()) return;

  const { type, data } = event.data || {};

  switch (type) {
    case 'READY':
      // PPTist 准备就绪，发送文件
      sendMessage({
        type: 'LOAD_FILE',
        data: {
          url: `/api${props.fileUrl}`,
          fileName: props.fileName
        }
      });
      break;

    case 'LOADED':
      message.success('PPT 加载成功');
      break;

    case 'LOAD_ERROR':
      message.error(`PPT 加载失败: ${data?.error || '未知错误'}`);
      break;

    case 'SLIDE_CHANGED':
      // 幻灯片切换
      break;
  }
}
</script>

<template>
  <div class="ppt-preview">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace align="center">
        <NText depth="3">{{ fileName || 'PPT 演示文稿' }}</NText>

        <div style="flex: 1" />

        <NButton size="small" @click="handleDownload">
          <template #icon>
            <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
          </template>
          下载
        </NButton>
      </NSpace>
    </div>

    <!-- 预览容器 -->
    <div class="preview-container">
      <NSpin v-if="loading" />

      <NText v-else-if="error" type="error" class="error-message">
        {{ error }}
      </NText>

      <iframe
        v-show="!loading && !error"
        ref="iframeRef"
        :src="PPTIST_URL"
        class="ppt-iframe"
        frameborder="0"
        @load="handleLoad"
        @error="handleError"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.ppt-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #1e1e1e;

  .toolbar {
    flex-shrink: 0;
    padding: 12px 16px;
    background: #252526;
    display: flex;
    align-items: center;

    :deep(.n-text) {
      color: #fff;
    }
  }

  .preview-container {
    flex: 1;
    position: relative;
    overflow: hidden;

    .ppt-iframe {
      width: 100%;
      height: 100%;
    }

    .error-message {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: #fff;
    }
  }
}
</style>
