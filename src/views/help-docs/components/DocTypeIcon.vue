<script setup lang="ts">
import type { DocType } from '../mock/docs';

defineProps<{ type: DocType; size?: number }>();

const colorMap: Record<DocType, string> = {
  word: '#2b579a',
  excel: '#217346',
  ppt: '#d24726',
  pdf: '#d93025'
};
const labelMap: Record<DocType, string> = {
  word: 'W',
  excel: 'X',
  ppt: 'P',
  pdf: 'PDF'
};
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center rounded-[4px] text-white font-bold leading-none"
    :style="{
      backgroundColor: colorMap[type],
      width: `${size ?? 18}px`,
      height: `${size ?? 18}px`,
      fontSize: labelMap[type] === 'PDF' ? `${(size ?? 18) / 3.6}px` : `${(size ?? 18) / 1.9}px`
    }"
  >
    {{ labelMap[type] }}
  </span>
</template>
