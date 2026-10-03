<script setup lang="ts">
/**
 * Excel 预览组件（已下线）
 * 20260629-陈伟华-LuckySheet 已停止维护，Excel 在线预览功能已移除。
 * 提示用户下载后使用本地 Excel 查看。
 */
import { NButton, NResult, NSpace } from 'naive-ui';

withDefaults(defineProps<Props>(), {
  src: '',
  fileId: '',
  fileName: 'Excel 表格',
  height: 400
});

defineOptions({ name: 'ExcelPreview' });

interface Props {
  src?: string;
  fileId?: string | number;
  fileName?: string;
  height?: string | number;
}

function handleDownload() {
  window.open(`/api${defineProps<Props>().src}`, '_blank');
}
</script>

<template>
  <div class="excel-preview-offline" :style="{ height: typeof height === 'number' ? height + 'px' : height }">
    <NResult
      status="info"
      title="Excel 预览已下线"
      description="LuckySheet 已停止维护，Excel 在线预览功能已移除。请下载后使用本地 Excel 或 WPS 查看。"
    >
      <template #footer>
        <NSpace justify="center">
          <NButton v-if="src" type="primary" @click="handleDownload">下载文件</NButton>
        </NSpace>
      </template>
    </NResult>
  </div>
</template>

<style scoped lang="scss">
.excel-preview-offline {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
