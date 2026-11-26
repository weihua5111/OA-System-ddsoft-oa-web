<script setup lang="ts">
// 20261127-chenweihua：看板卡片——编号/标题/负责人/优先级/到期，逾期标红
import { computed } from 'vue';
import dayjs from 'dayjs';
import PmPriorityTag from '@/views/pm/components/PmPriorityTag.vue';
import type { PmTask } from '@/types/api/pm';

const props = defineProps<{ card: PmTask }>();
const emit = defineEmits<{ open: [id: string] }>();

const code = computed(
  () =>
    props.card.taskCode ||
    (props.card.taskNo !== null && props.card.taskNo !== undefined ? `#${props.card.taskNo}` : '')
);

const overdue = computed(() => {
  const c = props.card;
  if (!c.plannedEnd || c.statusCategory === 'done' || c.statusCategory === 'closed') return false;
  return dayjs(c.plannedEnd).isBefore(dayjs(), 'day');
});

const dueText = computed(() => (props.card.plannedEnd ? dayjs(props.card.plannedEnd).format('MM-DD') : ''));
</script>

<template>
  <div
    class="kanban-card"
    role="button"
    tabindex="0"
    @click="emit('open', String(card.id))"
    @keydown.enter="emit('open', String(card.id))"
  >
    <div class="card-top">
      <span class="card-code">{{ code }}</span>
      <PmPriorityTag :priority="card.priority" />
    </div>
    <div class="card-title">{{ card.title }}</div>
    <div class="card-foot">
      <span class="card-assignee">{{ card.assigneeName || '未指派' }}</span>
      <span v-if="dueText" class="card-due" :class="{ 'is-overdue': overdue }">{{ dueText }}</span>
    </div>
  </div>
</template>

<style scoped>
.kanban-card {
  padding: 10px 12px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: var(--app-radius);
  cursor: grab;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.kanban-card:hover {
  border-color: rgb(var(--primary-color) / 0.45);
}
.kanban-card:active {
  cursor: grabbing;
}
.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.card-code {
  font-size: 12px;
  color: var(--text-3);
}
.card-title {
  margin: 6px 0 8px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.card-assignee {
  font-size: 12px;
  color: var(--text-2);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-due {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-3);
}
.card-due.is-overdue {
  color: rgb(var(--error-color));
  font-weight: 600;
}
</style>
