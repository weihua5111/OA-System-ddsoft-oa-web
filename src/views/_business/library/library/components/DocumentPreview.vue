<script setup lang="ts">
/**
 * DocumentPreview - 兼容旧组件：转发到全站统一预览
 */
import { onMounted, watch } from 'vue';
import { NButton, NEmpty, NSpace } from 'naive-ui';
import { openFilePreview } from '@/components/file-viewer';

const props = withDefaults(
  defineProps<{
    src: string;
    fileType?: string;
    fileName?: string;
    height?: string | number;
    fullscreen?: boolean;
    previewBaseUrl?: string;
  }>(),
  {
    fileType: 'pdf',
    fileName: 'document',
    height: '100%',
    fullscreen: false,
    previewBaseUrl: ''
  }
);

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
  (e: 'download'): void;
  (e: 'fullscreen', isFullscreen: boolean): void;
  (e: 'update:fullscreen', isFullscreen: boolean): void;
}>();

defineOptions({ name: 'DocumentPreview' });

function open() {
  if (!props.src) {
    emit('error', new Error('文档地址为空'));
    return;
  }
  openFilePreview({
    fileHref: props.src,
    fileName: props.fileName || 'document'
  });
  emit('load');
}

onMounted(open);
watch(() => [props.src, props.fileName] as const, open);
</script>

<template>
  <div class="document-preview-host">
    <NEmpty description="文档预览已在浮层打开">
      <template #extra>
        <NSpace>
          <NButton type="primary" @click="open">打开预览</NButton>
          <NButton @click="emit('download')">下载</NButton>
        </NSpace>
      </template>
    </NEmpty>
  </div>
</template>

<style scoped>
.document-preview-host {
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
