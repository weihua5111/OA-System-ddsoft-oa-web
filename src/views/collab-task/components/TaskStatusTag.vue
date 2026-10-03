<script setup lang="ts">
/**
 * 任务状态标签（§6.3.7⑤ 状态着色：逾期红/预警黄/阻塞斜纹由调用方通过样式类控制）
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { TASK_STATUS_COLOR, TASK_STATUS_LABEL, type TaskStatus } from '@/types/api/collab-task';

const props = withDefaults(defineProps<{ status: TaskStatus; size?: 'small' | 'medium' | 'large' }>(), {
  size: 'small'
});

const label = computed(() => TASK_STATUS_LABEL[props.status] || props.status);
const color = computed(() => TASK_STATUS_COLOR[props.status] || '#909399');
</script>

<template>
  <NTag :size="size" :bordered="false" :color="{ color: `${color}1a`, textColor: color }">{{ label }}</NTag>
</template>
