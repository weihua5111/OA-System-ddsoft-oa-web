<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NSpin } from 'naive-ui';
import { getSessionToken } from '@/utils/auth/tokenStore';

interface Props {
  formId: string;
  readonly?: boolean;
  height?: string;
  workflowContext?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  readonly: false,
  height: '600px'
});

const emit = defineEmits<{
  (e: 'loaded'): void;
  (e: 'form-submit', data: any): void;
  (e: 'form-change', data: any): void;
  (e: 'error', error: Error): void;
}>();

const iframeRef = ref<HTMLIFrameElement | null>(null);
const loading = ref(true);

const teableBaseUrl = import.meta.env.VITE_TEABLE_URL || '';
const token = getSessionToken();

/**
 * 20261019-修复：Teable 的 origin（只含 scheme://host:port）。
 * 理由同 index.vue：event.origin 与「人写的 base URL」语义不同，
 * 尾斜杠或子路径会导致比较永远失败、回传消息被静默丢弃。取不到时为空串（fail-closed）。
 */
const teableOrigin = computed(() => {
  if (!teableBaseUrl) return '';
  try {
    return new URL(teableBaseUrl).origin;
  } catch {
    return '';
  }
});

const embedUrl = computed(() => {
  if (!teableBaseUrl) return '';

  const params = new URLSearchParams({
    token,
    lang: 'zh-CN',
    mode: props.readonly ? 'readonly' : 'edit',
    formId: props.formId
  });

  if (props.workflowContext) {
    params.set('workflowContext', JSON.stringify(props.workflowContext));
  }

  return `${teableBaseUrl}/form?${params.toString()}`;
});

const embedHeight = computed(() => props.height);

const handleLoad = () => {
  loading.value = false;
  emit('loaded');
};

const handlePostMessage = (event: MessageEvent) => {
  // 20261019：改用规范化 origin（见 teableOrigin 处注释）
  if (!teableOrigin.value || event.origin !== teableOrigin.value) return;

  const { type, payload } = event.data;
  switch (type) {
    case 'FORM_SUBMIT':
      emit('form-submit', payload);
      break;
    case 'FORM_CHANGE':
      emit('form-change', payload);
      break;
    case 'ERROR':
      emit('error', new Error(payload.message));
      break;
  }
};

// 向Teable发送消息
const sendMessage = (type: string, payload: any) => {
  if (iframeRef.value?.contentWindow) {
    iframeRef.value.contentWindow.postMessage({ type, payload }, teableBaseUrl);
  }
};

// 暴露方法给父组件
defineExpose({
  sendMessage,
  getIframe: () => iframeRef.value
});

onMounted(() => {
  window.addEventListener('message', handlePostMessage);
});

onUnmounted(() => {
  window.removeEventListener('message', handlePostMessage);
});
</script>

<template>
  <div class="teable-form" :style="{ height: embedHeight }">
    <iframe
      ref="iframeRef"
      :src="embedUrl"
      class="teable-iframe"
      :style="{ height: embedHeight }"
      frameborder="0"
      @load="handleLoad"
    />
    <div v-if="loading" class="loading-overlay">
      <NSpin size="large" />
    </div>
  </div>
</template>

<style scoped>
.teable-form {
  position: relative;
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
}

.teable-iframe {
  width: 100%;
  border: none;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
}
</style>
