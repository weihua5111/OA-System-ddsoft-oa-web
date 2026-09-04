<script setup lang="ts">
/**
 * 分享链接组件
 * 显示分享链接并支持复制
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import { NInput, NButton, NIcon, useMessage } from 'naive-ui';


defineOptions({ name: 'ShareLink' });

interface Props {
  link: string;
}

const props = defineProps<Props>();
const message = useMessage();
const localLink = ref(props.link);

/** 复制链接 */
async function copyLink() {
  try {
    await navigator.clipboard.writeText(localLink.value);
    message.success('链接已复制到剪贴板');
  } catch {
    const input = document.createElement('input');
    input.value = localLink.value;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    message.success('链接已复制到剪贴板');
  }
}
</script>

<template>
  <div class="share-link-box">
    <NInput
      v-model:value="localLink"
      readonly
      placeholder="分享链接"
    >
      <template #prefix>
        <NIcon aria-hidden="true">
          <i class="i-ant-design-link-outlined" />
        </NIcon>
      </template>
    </NInput>
    <NButton type="primary" @click="copyLink">复制链接</NButton>
  </div>
</template>

<style scoped>
.share-link-box {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.share-link-box :deep(.n-input) {
  flex: 1;
}
</style>
