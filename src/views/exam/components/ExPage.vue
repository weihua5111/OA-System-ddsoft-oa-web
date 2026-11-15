<script setup lang="ts">
// 20261115-chenweihua：考试页统一页头（标题 + 描述 + 操作区），与伙伴模块 PvPage 同构。
defineProps<{ title: string; desc?: string }>();
</script>

<template>
  <div class="ex-page">
    <header class="ex-head">
      <h1 class="ex-title">{{ title }}</h1>
      <p v-if="desc" class="ex-desc" :title="desc">{{ desc }}</p>
      <div class="ex-actions"><slot name="actions" /></div>
    </header>
    <div class="ex-body"><slot /></div>
  </div>
</template>

<style scoped>
.ex-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ex-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.ex-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--ex-text);
}
.ex-desc {
  flex: 1 1 auto;
  margin: 0;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ex-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ex-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.ex-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
