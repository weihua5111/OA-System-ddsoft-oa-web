<script setup lang="ts">
/**
 * 指标在线动态监测 — 四级亮灯标记
 * 依赖：../constants
 * 被依赖：列表、详情、质量矩阵等所有需要灯色的位置
 */
import { computed } from 'vue';
import type { LampKey } from '@/types/api/indicator';
import { LAMP_META } from '../constants';

const props = withDefaults(defineProps<{ level: LampKey; showLabel?: boolean; size?: number }>(), {
  showLabel: true,
  size: 8
});

const meta = computed(() => LAMP_META[props.level]);
</script>

<template>
  <span class="im-lamp">
    <span class="im-lamp__dot" :style="{ background: meta.color, width: `${size}px`, height: `${size}px` }" />
    <span v-if="showLabel" class="im-lamp__text" :style="{ color: meta.color }">{{ meta.label }}</span>
  </span>
</template>

<style scoped>
.im-lamp {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.im-lamp__dot {
  flex: none;
  border-radius: 50%;
}

.im-lamp__text {
  font-size: 12px;
}
</style>
