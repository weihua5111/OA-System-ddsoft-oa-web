<script setup lang="ts">
// 20261226-chenweihua：口径说明疑问号（与 PvPage 页头 desc 同款），悬浮才出原文，不再用整块 NAlert 占版面。
// 用法：<PvHelpTip>说明文字</PvHelpTip>，放在标题后即可。
import { HelpCircleOutline } from '@vicons/ionicons5';
</script>

<template>
  <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
    <template #trigger>
      <NIcon class="pv-help" :size="15" :component="HelpCircleOutline" />
    </template>
    <slot />
  </NTooltip>
</template>

<style scoped>
.pv-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.pv-help:hover {
  color: var(--pv-primary);
}
</style>
