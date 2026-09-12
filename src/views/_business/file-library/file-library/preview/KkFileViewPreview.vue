<script setup lang="ts">
/** 兼容旧路径：转发到部门公共 KkFileViewPreview */
import { KkFileViewPreview } from '@/components/file-viewer';
</script>

<template>
  <KkFileViewPreview v-bind="$attrs" />
</template>
