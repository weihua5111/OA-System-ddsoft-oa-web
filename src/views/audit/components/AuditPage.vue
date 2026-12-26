<script setup lang="ts">
// 20261225-chenweihua：内控审计各页统一页头，对齐 partner/PvPage（规范 §2.2）。
// 标题 h1 20px/600；描述收成疑问号（悬停看原文）；操作区紧随标题之后且固定不收缩。
import { NIcon, NTooltip } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="ap">
    <header class="ap-head">
      <h1 class="ap-title">{{ title }}</h1>
      <!-- 20261226-chenweihua：操作区紧随标题之后，不再推到右侧 -->
      <div v-if="$slots.actions" class="ap-actions"><slot name="actions" /></div>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '440px' }">
        <template #trigger>
          <NIcon class="ap-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div v-if="$slots.nav" class="ap-nav"><slot name="nav" /></div>
    </header>
    <div class="ap-body"><slot /></div>
  </div>
</template>

<style scoped>
.ap {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 100%;
}
.ap-head {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.ap-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.4;
  color: var(--pv-text);
  white-space: nowrap;
}
.ap-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s ease;
}
.ap-help:hover {
  color: var(--pv-primary);
}
.ap-nav {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.ap-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
/* 20261226-chenweihua：筛选区放进页头后强制单行，并清除原主体布局残留的外边距，保证控件在页头内上下居中 */
.ap-actions :deep(.filters) {
  flex-wrap: nowrap;
  margin: 0;
  align-items: center;
}
.ap-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/*
  20261225-chenweihua：根治「卡片上下贴在一起」。
  页面普遍把全部内容放进 <AuditPage> 默认插槽里的单个 <NSpin>，Naive 渲染的 .n-spin-content 是
  display:block、gap:normal，会把 .ap-body 的 16px 间距切断，插槽内连续面板之间变成 0px。
  这里只对 .ap-body 的「直接子级」NSpin 内容容器补纵向弹性间距，不误伤 PanelCard / 表格内部的 loading。
*/
.ap-body > :deep(.n-spin-container > .n-spin-content) {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
</style>
