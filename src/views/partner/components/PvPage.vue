<script setup lang="ts">
// 20261113-chenweihua：演示页统一页头（标题 + 描述 + 操作区）。
defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="pv-page">
    <header class="pv-head">
      <h1 class="pv-title">{{ title }}</h1>
      <p v-if="desc" class="pv-desc" :title="desc">{{ desc }}</p>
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
*/
.pv-head {
  display: flex;
  align-items: baseline;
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
.pv-desc {
  flex: 1 1 auto;
  margin: 0;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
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
}
</style>
