<script setup lang="ts">
// 20261229-chenweihua：费控页面统一页头（标题 + 描述提示 + 页级筛选条 + 操作区）。
import { NIcon, NTooltip } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="ec-page">
    <header class="ec-head">
      <slot name="title">
        <h1 class="ec-title">{{ title }}</h1>
      </slot>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '460px' }">
        <template #trigger>
          <NIcon class="ec-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div class="ec-nav"><slot name="nav" /></div>
      <div class="ec-actions"><slot name="actions" /></div>
    </header>
    <div class="ec-body"><slot /></div>
  </div>
</template>

<style scoped>
.ec-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 100%;
}
.ec-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.ec-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--ec-text);
}
.ec-help {
  flex: 0 0 auto;
  color: var(--ec-faint);
  cursor: help;
  transition: color 0.15s;
}
.ec-help:hover {
  color: var(--ec-primary);
}
.ec-nav {
  flex: 1 1 auto;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 3px 0;
  margin: -3px 0;
  scrollbar-width: none;
}
.ec-nav::-webkit-scrollbar {
  display: none;
}
.ec-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.ec-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1 1 auto;
  min-height: 0;
}
</style>
