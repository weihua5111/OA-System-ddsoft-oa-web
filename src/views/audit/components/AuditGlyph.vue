<script setup lang="ts">
// 统一线性描边 SVG 图标：替代散落在表格、徽章与状态文案中的排版符号，保证 P0-1 图标口径唯一且可矢量缩放。
withDefaults(
  defineProps<{
    name: 'check' | 'cross' | 'star' | 'warn' | 'spark';
    size?: number;
  }>(),
  { size: 16 }
);
</script>

<template>
  <svg
    class="audit-glyph"
    :width="size"
    :height="size"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-if="name === 'check'" d="M3 8.5l3.2 3.2L13 4.8" />
    <path v-else-if="name === 'cross'" d="M4 4l8 8M12 4l-8 8" />
    <path
      v-else-if="name === 'star'"
      d="M8 2.2l1.75 3.55 3.92.57-2.84 2.77.67 3.9L8 11.07l-3.5 1.92.67-3.9L2.33 6.32l3.92-.57L8 2.2z"
    />
    <template v-else-if="name === 'warn'">
      <path d="M8 2.4L14.2 13H1.8L8 2.4z" />
      <path d="M8 6.4v3.1" />
      <path d="M8 11.3h.01" />
    </template>
    <path
      v-else
      d="M8 2.2c.4 3.1 2.7 5.4 5.8 5.8-3.1.4-5.4 2.7-5.8 5.8-.4-3.1-2.7-5.4-5.8-5.8 3.1-.4 5.4-2.7 5.8-5.8z"
    />
  </svg>
</template>

<style scoped>
.audit-glyph {
  display: inline-block;
  flex: none;
  vertical-align: -2px;
}
</style>
