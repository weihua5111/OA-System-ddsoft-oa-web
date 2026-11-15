<script setup lang="ts">
// 20261115-chenweihua：档案时间线（倒序由调用方保证）。
defineProps<{ items: { time: string; title: string; detail?: string }[] }>();
</script>

<template>
  <NTimeline v-if="items.length">
    <NTimelineItem v-for="(it, i) in items" :key="i" :time="it.time" :title="it.title" :content="it.detail" />
  </NTimeline>
  <div v-else class="hr-timeline__empty">暂无记录</div>
</template>

<style scoped>
.hr-timeline__empty {
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.6;
}
</style>
