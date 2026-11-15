<script setup lang="ts">
// 20261115-chenweihua：答题卡（题号网格：已答/未答/标记三态 + 当前题高亮）。
// 依赖：types/api/exam。被依赖：答题页。
import type { SessionQuestion } from '@/types/api/exam';

defineProps<{
  questions: SessionQuestion[];
  answers: Record<string, string[]>;
  marked: string[];
  current: number;
}>();
defineEmits<{ jump: [index: number] }>();

function answered(q: SessionQuestion, answers: Record<string, string[]>): boolean {
  if (q.type === 'material') return q.children.some(c => (answers[c.id] ?? []).some(a => a && a.trim()));
  return (answers[q.id] ?? []).some(a => a && a.trim());
}
</script>

<template>
  <div class="ex-card">
    <div class="card-head">
      <span>答题卡</span>
      <span class="card-count">{{ Object.keys(answers).length }}/{{ questions.length }}</span>
    </div>
    <div class="card-legend">
      <span>
        <i class="lg done" />
        已答
      </span>
      <span>
        <i class="lg todo" />
        未答
      </span>
      <span>
        <i class="lg mark" />
        标记
      </span>
    </div>
    <div class="card-grid">
      <button
        v-for="(q, i) in questions"
        :key="q.id"
        class="card-no"
        :class="{ done: answered(q, answers), mark: marked.includes(q.id), current: i === current }"
        @click="$emit('jump', i)"
      >
        {{ i + 1 }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.ex-card {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 12px;
}
.card-head {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--ex-text);
  margin-bottom: 8px;
}
.card-count {
  color: var(--ex-primary);
  font-variant-numeric: tabular-nums;
}
.card-legend {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: var(--ex-muted);
  margin-bottom: 10px;
}
.card-legend span {
  display: flex;
  align-items: center;
  gap: 4px;
}
.lg {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}
.lg.done {
  background: var(--ex-primary);
}
.lg.todo {
  border: 1px solid var(--ex-border);
}
.lg.mark {
  background: var(--ex-warning);
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}
.card-no {
  height: 30px;
  border: 1px solid var(--ex-border);
  border-radius: 4px;
  background: transparent;
  color: var(--ex-text-2);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.card-no.done {
  background: var(--ex-primary-soft);
  border-color: var(--ex-primary);
  color: var(--ex-primary);
}
.card-no.mark {
  border-color: var(--ex-warning);
  box-shadow: inset 0 0 0 1px var(--ex-warning);
}
.card-no.current {
  background: var(--ex-primary);
  border-color: var(--ex-primary);
  color: #fff;
  font-weight: 600;
}
</style>
