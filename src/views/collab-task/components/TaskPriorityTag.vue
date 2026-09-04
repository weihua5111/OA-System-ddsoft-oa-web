<script setup lang="ts">
/**
 * 任务优先级标签（§6.2.1 优先级 紧急/高/中/低 四色）
 */
import { NTag } from 'naive-ui';

import { computed } from 'vue';
import { PRIORITY_LABEL, PRIORITY_COLOR, type Priority } from '@/types/api/collab-task';

const props = defineProps<{ priority: Priority }>();

const label = computed(() => PRIORITY_LABEL[props.priority] || '中');
const color = computed(() => PRIORITY_COLOR[props.priority] || '#909399');
</script>

<template>
  <NTag :size="'small'" :bordered="false" :color="{ color: `${color}1a`, textColor: color }">{{ label }}</NTag>
</template>
