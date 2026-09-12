<script setup lang="ts">
/**
 * 兼容旧合同预览页：改为打开全站统一预览浮层
 */
import { onMounted, watch } from 'vue';
import { NButton, NEmpty, NSpace } from 'naive-ui';
import { openFilePreview } from '@/components/file-viewer';

const props = withDefaults(
  defineProps<{
    fileUrl?: string;
    fileName?: string;
    fileId?: string | number | null;
    title?: string;
  }>(),
  {
    fileUrl: '',
    fileName: '合同文件',
    fileId: null,
    title: '合同预览'
  }
);

defineOptions({ name: 'ContractFilePreview' });

function open() {
  if (!props.fileUrl && (props.fileId === null || props.fileId === undefined || props.fileId === '')) {
    return;
  }
  openFilePreview({
    fileHref: props.fileUrl,
    fileName: props.fileName,
    fileId: props.fileId,
    title: props.title
  });
}

onMounted(open);
watch(() => [props.fileUrl, props.fileId, props.fileName] as const, open);
</script>

<template>
  <div class="contract-file-preview-host">
    <NEmpty description="合同预览已在浮层打开">
      <template #extra>
        <NSpace>
          <NButton type="primary" @click="open">打开预览</NButton>
        </NSpace>
      </template>
    </NEmpty>
  </div>
</template>

<style scoped>
.contract-file-preview-host {
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
