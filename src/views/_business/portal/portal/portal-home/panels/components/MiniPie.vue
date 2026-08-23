<script setup lang="ts">
/**
 * 小型饼图组件
 * 用于流程面板中的小型统计展示
 */
import { computed } from 'vue';

interface Props {
  value?: number;
  color?: string;
  size?: number;
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  color: '#18a058',
  size: 50
});

const circumference = computed(() => 2 * Math.PI * 20); // radius = 20
const strokeDasharray = computed(() => {
  const progress = Math.min(props.value, 100);
  return `${(progress / 100) * circumference.value} ${circumference.value}`;
});
</script>

<template>
  <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="mini-pie">
    <!-- 背景圆环 -->
    <circle
      :cx="size / 2"
      :cy="size / 2"
      :r="size / 2 - 5"
      fill="none"
      stroke="#f0f0f0"
      :stroke-width="size / 5"
    />
    <!-- 进度圆环 -->
    <circle
      :cx="size / 2"
      :cy="size / 2"
      :r="size / 2 - 5"
      fill="none"
      :stroke="color"
      :stroke-width="size / 5"
      :stroke-dasharray="strokeDasharray"
      stroke-linecap="round"
      class="pie-progress"
    />
  </svg>
</template>

<style scoped>
.mini-pie {
  transform: rotate(-90deg);
}

.pie-progress {
  transition: stroke-dasharray 0.5s ease;
}
</style>
