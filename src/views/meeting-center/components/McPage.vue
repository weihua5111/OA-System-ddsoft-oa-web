<script setup lang="ts">
// 20261218-chenweihua：会议中心演示页统一页头（标题 + 疑问号说明 + 导航插槽 + 操作区）。
// 依赖：无。被依赖：各演示页。
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="mc-page">
    <header class="mc-head">
      <h1 class="mc-title">{{ title }}</h1>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="mc-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div class="mc-nav"><slot name="nav" /></div>
      <div class="mc-actions"><slot name="actions" /></div>
    </header>
    <div class="mc-body"><slot /></div>
  </div>
</template>

<style scoped>
.mc-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.mc-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.mc-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--mc-text);
}
.mc-help {
  flex: 0 0 auto;
  color: var(--mc-faint);
  cursor: help;
}
.mc-nav {
  flex: 1 1 auto;
  min-width: 0;
}
.mc-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.mc-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}
</style>
