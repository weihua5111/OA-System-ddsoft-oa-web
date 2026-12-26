<script setup lang="ts">
/**
 * 合同中心统一页头
 *
 * 依赖：@vicons/ionicons5
 * 被依赖：合同中心全部子页
 * 约束：描述收进问号，把横向空间留给筛选条与操作区；不复制伙伴域组件，避免跨模块耦合。
 */
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="ch-page">
    <header class="ch-head">
      <h1 class="ch-title">{{ title }}</h1>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="ch-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div class="ch-nav"><slot name="nav" /></div>
      <div class="ch-actions"><slot name="actions" /></div>
    </header>
    <div class="ch-body"><slot /></div>
  </div>
</template>

<style scoped>
.ch-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ch-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.ch-title {
  flex: 0 0 auto;
  margin: 0;
  color: var(--ch-text);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
}
.ch-help {
  flex: 0 0 auto;
  color: var(--ch-faint);
  cursor: help;
}
.ch-nav {
  flex: 1 1 auto;
  min-width: 0;
}
.ch-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.ch-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}
</style>
