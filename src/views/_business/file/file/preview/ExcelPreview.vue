<script setup lang="ts">
/**
 * Excel 预览组件（已下线）
 * 20260629-陈伟华-LuckySheet 已停止维护，Excel 在线预览功能已移除。
 */
import { NButton, NResult, NSpace } from 'naive-ui';

withDefaults(defineProps<Props>(), {
  fileId: '',
  fileUrl: '',
  fileName: 'Excel 表格'
});

defineOptions({ name: 'ExcelPreview' });

interface Props {
  fileId?: string | number;
  fileUrl?: string;
  fileName?: string;
}

function handleDownload() {
  const fileId = defineProps<Props>().fileId;
  const fileUrl = defineProps<Props>().fileUrl;
  if (fileUrl) {
    window.open(`/api${fileUrl}`, '_blank');
  } else if (fileId) {
    window.open(`/api/fe/file_manager/download?fileId=${fileId}`, '_blank');
  }
}
</script>

<template>
  <div class="excel-preview-offline">
    <NResult
      status="info"
      title="Excel 预览已下线"
      description="LuckySheet 已停止维护，Excel 在线预览功能已移除。请下载后使用本地 Excel 或 WPS 查看。"
    >
      <template #footer>
        <NSpace justify="center">
          <NButton type="primary" @click="handleDownload">下载文件</NButton>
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
  height: 100%;
  background: var(--hover-bg-color);
}
</style>
