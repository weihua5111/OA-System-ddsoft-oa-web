<script setup lang="ts">
// 20261113-chenweihua：演示页统一页头（标题 + 描述 + 操作区）。
// 20261127-chenweihua：描述不再平铺一行文字——标题后收成疑问号，悬停才出原文；
// 省下的横向空间留给 #nav 插槽（页签/检索条），让二级导航与标题同排。
// 20261226-chenweihua：页级检索条统一走 #nav 插槽，与标题同排，省掉检索条独占的那一行。
import { provide, ref } from 'vue';
import { HelpCircleOutline } from '@vicons/ionicons5';

defineProps<{ title: string; desc?: string }>();

/*
  20261226-chenweihua：把页头 .pv-nav 的 DOM 引用 provide 给后代，
  供 PvCrud / PvReviewPanel 等用 Teleport 把页级检索/筛选条挂进页头行（与标题同排）。
  用 ref 传元素而不是让后代写 CSS 选择器：同页嵌套多个 PvPage 时也不会挂错位置。
*/
const navEl = ref<HTMLElement | null>(null);
provide('pvNavEl', navEl);
</script>

<template>
  <div class="pv-page">
    <header class="pv-head">
      <!-- 20261226-chenweihua：#title 插槽用于替换标题位（如采购总览/驾驶舱合并页的分段器），缺省仍渲染 h1 标题 -->
      <slot name="title">
        <h1 class="pv-title">{{ title }}</h1>
      </slot>
      <NTooltip v-if="desc" trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="pv-help" :size="15" :component="HelpCircleOutline" />
        </template>
        {{ desc }}
      </NTooltip>
      <div ref="navEl" class="pv-nav"><slot name="nav" /></div>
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
  /* 20261226-chenweihua：页面根至少撑满 main 内容区高度，页内主表格才能吃满剩余空间、卡片底边贴 main 底部；
     内容超过一屏时按自然高度撑开，由 main 滚动，不压缩内容 */
  min-height: 100%;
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
/*
  20261226-chenweihua：#nav 现在承载页级检索条（关键词 + 筛选 + 行尾操作整条）。
  标题与检索条挤在同一行，窄屏放不下时让检索条自己横向滚动，不能把页头撑成两行、
  也不能把行尾主按钮顶出屏幕；滚动条隐藏，免得 9px 横条把 30px 输入框压扁。
  上下 padding/margin 各让 3px：给聚焦描边留出不被 overflow 裁掉的空间，且不改变行高。
*/
.pv-nav {
  flex: 1 1 auto;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 3px 0;
  margin: -3px 0;
  scrollbar-width: none;
}
.pv-nav::-webkit-scrollbar {
  display: none;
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
  /* 20261226-chenweihua：吃掉页头之外的剩余高度，供主表格 flex-grow 使用 */
  flex: 1 1 auto;
  min-height: 0;
}
</style>
