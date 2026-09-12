<script setup lang="ts">
/** 兼容旧路径：转发到部门公共 KkFileViewPreview（深路径，避免 barrel 拉引擎） */
import KkFileViewPreview from '@/components/file-viewer/KkFileViewPreview.vue';
defineOptions({ name: 'LegacyKkFileViewPreviewAlias' });
</script>

<template>
  <KkFileViewPreview v-bind="$attrs" />
</template>
