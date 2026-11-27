<script setup lang="ts">
// 20261113-chenweihua：演示页统一页头（标题 + 描述 + 操作区）。
// 20261127-chenweihua：描述不再平铺一行文字——标题后收成疑问号，悬停才出原文；
// 省下的横向空间留给 #nav 插槽（页签/检索条），让二级导航与标题同排。
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="pv-page">
    <header class="pv-head">
      <h1 class="pv-title">{{ title }}</h1>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="pv-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div class="pv-nav"><slot name="nav" /></div>
      <div class="pv-actions"><slot name="actions" /></div>
    </header>
    <div class="pv-body"><slot /></div>
  </div>
</template>

<style scoped>
.pv-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/*
20261113-chenweihua：页头压成一行。原来标题与描述各占一行，加上操作区换行能吃掉三行高度，
列表页首屏就只剩半屏表格。描述是辅助信息，让它跟着标题走并单行省略，超长靠 title 属性看全文；
操作区 flex:0 0 auto 钉在行尾，中间留白交给 .pv-desc 的 flex:1 消化，窄屏下先压描述不压按钮。
20261127-chenweihua：描述换成疑问号后不再需要横向让位，中间留白改由 .pv-nav 承担（空则不占位），
对齐方式由 baseline 改 center——图标与按钮按中线跟标题对齐才不会歪。
*/
.pv-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.pv-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--pv-text);
}
.pv-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.pv-help:hover {
  color: var(--pv-primary);
}
.pv-nav {
  flex: 1 1 auto;
  min-width: 0;
}
.pv-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.pv-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}
</style>
