<script setup lang="ts">
// 20261219-chenweihua：资产事件时间线（Append-only 流水的展示形态）。
// 依赖：无。被依赖：ledger 详情、bill 详情、inventory 差异追溯。
// 约束：小圆点 6px 无发光；每条必须能落到对应单据（UI 规范 §9.2）；可点击才给手型。
import type { AssetEvent } from '../demo/types';

defineProps<{ items: AssetEvent[] }>();
const emit = defineEmits<{ (e: 'open', item: AssetEvent): void }>();
</script>

<template>
  <div class="as-timeline">
    <button v-for="it in items" :key="it.id" type="button" class="tl-row" @click="emit('open', it)">
      <span class="tl-dot" />
      <span class="tl-main">
        <span class="tl-head">
          <strong>{{ it.type }}</strong>
          <span class="tl-meta">{{ it.time }} · {{ it.operator }} · {{ it.source }}</span>
        </span>
        <span v-if="it.before || it.after" class="tl-change">
          <span v-if="it.before" class="tl-before">{{ it.before }}</span>
          <span v-if="it.before && it.after" class="tl-arrow">→</span>
          <span v-if="it.after" class="tl-after">{{ it.after }}</span>
        </span>
        <span v-if="it.note" class="tl-note">{{ it.note }}</span>
      </span>
      <span v-if="it.billNo" class="tl-bill">{{ it.billNo }}</span>
    </button>
    <NEmpty v-if="!items.length" description="暂无事件记录" size="small" />
  </div>
</template>

<style scoped>
.as-timeline {
  display: flex;
  flex-direction: column;
}

.tl-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  width: 100%;
  padding: 10px 6px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line-color);
  transition: background 0.15s;
}

.tl-row:last-of-type {
  border-bottom: 0;
}

.tl-row:hover {
  background: var(--hover-bg-color);
}

.tl-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}

.tl-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tl-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
}

.tl-head strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.tl-meta {
  font-size: 12px;
  color: var(--text-3);
}

.tl-change {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}

.tl-before {
  color: var(--text-3);
}

.tl-arrow {
  color: var(--text-4);
}

.tl-after {
  color: var(--text-2);
}

.tl-note {
  font-size: 12px;
  color: var(--text-2);
}

.tl-bill {
  flex: 0 0 auto;
  font-size: 12px;
  color: rgb(var(--primary-color));
}
</style>
