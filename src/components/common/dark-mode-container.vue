<script setup lang="ts">
defineOptions({ name: 'DarkModeContainer' });

interface Props {
  inverted?: boolean;
}

defineProps<Props>();
</script>

<template>
  <div class="bg-container text-base-text transition-300" :class="{ 'bg-inverted text-#1f1f1f': inverted }">
    <slot></slot>
  </div>
</template>

<style scoped>
/* A hardcoded white background lived here. Because scoped styles carry higher
   specificity than the UnoCSS `bg-container` class, it overrode the theme token
   (rgb(var(--container-bg-color))) and pinned header / sider / tab / footer to white —
   breaking dark mode and any vibrancy. Background is now left to the theme. */
.bg-container {
  /* macOS hairline: 0.5px neutral edge instead of the previous 1px light border */
  border: 0.5px solid rgba(128, 128, 128, 0.16);
  border-right-width: 0;
  border-bottom-width: 0;
  border-left-width: 0;
}
</style>
