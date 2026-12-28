<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统统一线性图标：按名称从 shell/nav 的 RSV_ICONS 取 path，避免各页面重复内联 SVG。
 */
import { computed } from 'vue';
import { RSV_ICONS } from '../shell/nav';

const props = withDefaults(
  defineProps<{
    name?: string;
    size?: number;
    strokeWidth?: number;
  }>(),
  { name: 'grid', size: 18, strokeWidth: 1.8 }
);

const path = computed(() => RSV_ICONS[props.name] ?? RSV_ICONS.grid);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>
