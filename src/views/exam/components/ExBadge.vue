<script setup lang="ts">
// 20261115-chenweihua：考试通用语义徽章（无圆点、4px 圆角、500 字重、底色 12%，UI 规范 §9.4）。
import { computed } from 'vue';

const props = defineProps<{
  /** [中文标签, 分类色] 二元组，来自 demo/theme 的各映射表 */
  conf?: [string, string];
  text?: string;
  color?: string;
}>();

const label = computed(() => props.conf?.[0] ?? props.text ?? '');
const color = computed(() => props.conf?.[1] ?? props.color ?? '#6B7A78');
</script>

<template>
  <span class="ex-badge" :style="{ color, background: `${color}12`, borderColor: `${color}2E` }">
    {{ label }}
  </span>
</template>

<style scoped>
.ex-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.7;
  border: 1px solid;
  white-space: nowrap;
}
</style>
