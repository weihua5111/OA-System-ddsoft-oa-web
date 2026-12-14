<script setup lang="ts">
import { NCard, NEmpty } from 'naive-ui';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <NCard :bordered="false" class="!shadow-sm">
    <template #header>
      <span class="text-15px font-semibold">{{ title }}</span>
    </template>
    <NEmpty :description="desc ?? '页面建设中…'" />
  </NCard>
</template>
