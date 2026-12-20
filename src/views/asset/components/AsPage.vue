<script setup lang="ts">
// 20261219-chenweihua：资产模块统一页头（标题 + 口径说明问号 + 页签位 + 操作区）。
// 依赖：naive-ui NTooltip/NIcon、@vicons/ionicons5。被依赖：资产模块全部页面。
// 约束：页头压成一行，描述收进问号悬停（UI 规范 §2.2）；颜色字号间距全部走主题变量，不写硬编码。
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="as-page">
    <header class="as-head">
      <h1 class="as-title">{{ title }}</h1>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="as-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div class="as-nav"><slot name="nav" /></div>
      <div class="as-actions"><slot name="actions" /></div>
    </header>
    <div class="as-body"><slot /></div>
  </div>
</template>

<style scoped>
/*
  20261219-chenweihua：页面外边距改由 asset-shell.vue 的 .as-content 统一承担（16px 20px），
  页面自身不再带 padding，避免外壳与页面双重留白导致卡片右缘对不齐。
*/
.as-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.as-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}

.as-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

.as-help {
  flex: 0 0 auto;
  color: var(--text-3);
  cursor: help;
  transition: color 0.15s;
}

.as-help:hover {
  color: rgb(var(--primary-color));
}

.as-nav {
  flex: 1 1 auto;
  min-width: 0;
}

.as-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}

.as-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}
</style>
