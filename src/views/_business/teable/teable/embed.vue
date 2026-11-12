<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NSpin } from 'naive-ui';

interface Props {
  tableId?: string;
  formId?: string;
  viewMode?: 'grid' | 'kanban' | 'calendar' | 'gallery';
  filters?: Record<string, any>;
  readonly?: boolean;
  height?: string;
}

const props = withDefaults(defineProps<Props>(), {
  viewMode: 'grid',
  readonly: false,
  height: '600px'
});

const emit = defineEmits<{
  (e: 'loaded'): void;
  (e: 'row-click', row: any): void;
  (e: 'data-change', data: any): void;
  (e: 'error', error: Error): void;
}>();

const iframeRef = ref<HTMLIFrameElement | null>(null);
const loading = ref(true);

const teableBaseUrl = import.meta.env.VITE_TEABLE_URL || '';

/**
 * 20261019-修复：Teable 的 origin（只含 scheme://host:port）。
 * 理由同 index.vue / form.vue：event.origin 与「人写的 base URL」语义不同，
 * 尾斜杠或子路径会让比较永远失败。取不到时为空串（fail-closed）。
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

  // 20261113-chenweihua：OA 会话 token 绝不拼进第三方源 URL（审计 M5 残留收口）——
  // 会进 Teable 访问日志/历史/Referer。嵌入鉴权待后端签发 Teable share 链接
  const params = new URLSearchParams({
    lang: 'zh-CN',
    mode: props.readonly ? 'readonly' : 'edit',
    view: props.viewMode
  });

  if (props.tableId) params.set('tableId', props.tableId);
  if (props.formId) params.set('formId', props.formId);
  if (props.filters) params.set('filters', JSON.stringify(props.filters));

  return `${teableBaseUrl}/embed?${params.toString()}`;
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
    case 'ROW_CLICK':
      emit('row-click', payload);
      break;
    case 'DATA_CHANGE':
      emit('data-change', payload);
      break;
    case 'ERROR':
      emit('error', new Error(payload.message));
      break;
  }
};

// 向Teable发送消息
const sendMessage = (type: string, payload: any) => {
  // 20261019：targetOrigin 传规范化 origin；为空时不发（传 '' 会抛异常）
  if (iframeRef.value?.contentWindow && teableOrigin.value) {
    iframeRef.value.contentWindow.postMessage({ type, payload }, teableOrigin.value);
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
  <div class="teable-embed" :style="{ height: embedHeight }">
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
.teable-embed {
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
