<script setup lang="ts">
/**
 * 指标在线动态监测 — 卡片标题旁的口径提示图标
 * 依赖：@vicons/ionicons5
 * 被依赖：detail 下各卡片的标题行
 * 约束：说明文字只在悬浮时以 Tooltip 展示，避免长文案挤占标题行。
 */
import { AlertCircleOutline } from '@vicons/ionicons5';

defineProps<{ text: string }>();
</script>

<template>
  <NTooltip trigger="hover">
    <template #trigger>
      <NIcon class="im-note-tip" :component="AlertCircleOutline" :size="14" />
    </template>
    <span class="im-note-tip__text">{{ text }}</span>
  </NTooltip>
</template>

<style scoped>
.im-note-tip {
  flex: none;
  color: rgb(var(--base-text-color) / 0.4);
  cursor: help;
  vertical-align: middle;
}

/* 提示文案较长时在 Tooltip 内换行，避免单行铺满屏幕 */
.im-note-tip__text {
  display: inline-block;
  max-width: 260px;
  white-space: normal;
  line-height: 1.6;
}
</style>
