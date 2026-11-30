<script setup lang="ts">
/**
 * 任务看板：按状态列展示，拖拽只发出“想移到哪一列”的意图，
 * 合法性与接口调用由页面统一处理（服务端状态机才是唯一裁决）。
 */
import { computed, ref } from 'vue';
import { NButton, NProgress, NSpin } from 'naive-ui';
import type { CtTask } from '@/types/api/ct';
import { userNameOf } from '../../composables/useUserDirectory';
import { BOARD_COLUMNS, dueMeta, isOverdue, priorityMeta, progressColor } from '../constants';
import type { BoardColumn } from '../constants';

const props = defineProps<{
  rows: CtTask[];
  loading: boolean;
  total: number;
}>();

const emit = defineEmits<{
  (e: 'open', task: CtTask): void;
  (e: 'move', task: CtTask, column: BoardColumn): void;
}>();

const dragging = ref<CtTask | null>(null);
const dragOver = ref('');

const columns = computed(() =>
  BOARD_COLUMNS.map(column => ({
    ...column,
    tasks: props.rows.filter(task => column.codes.includes(task.statusCode))
  }))
);

const hiddenCount = computed(() => Math.max(0, props.total - props.rows.length));

function onDragStart(event: DragEvent, task: CtTask) {
  dragging.value = task;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', task.id);
  }
}

function onDrop(event: DragEvent, column: BoardColumn) {
  event.preventDefault();
  const task = dragging.value;
  dragging.value = null;
  dragOver.value = '';
  if (task) emit('move', task, column);
}
</script>

<template>
  <NSpin :show="props.loading" class="board-wrap">
    <div class="board" role="list" aria-label="任务看板">
      <section
        v-for="column in columns"
        :key="column.key"
        class="column"
        :class="{ 'column--over': dragOver === column.key }"
        role="listitem"
        @dragover.prevent="dragOver = column.key"
        @dragleave="dragOver = dragOver === column.key ? '' : dragOver"
        @drop="onDrop($event, column)"
      >
        <header class="column__header">
          <span class="column__dot" :style="{ background: column.color }" />
          <span class="column__title">{{ column.label }}</span>
          <span class="column__count">{{ column.tasks.length }}</span>
        </header>

        <div class="column__body">
          <article
            v-for="task in column.tasks"
            :key="task.id"
            class="card"
            :class="{ 'card--blocked': Boolean(task.blockReason), 'card--done': task.statusCode === 'DONE' }"
            draggable="true"
            @dragstart="onDragStart($event, task)"
            @dragend="dragging = null"
          >
            <div class="card__top">
              <span class="card__no">{{ task.taskNo }}</span>
              <span
                class="card__priority"
                :style="{
                  color: priorityMeta(task.priority).color,
                  background: `${priorityMeta(task.priority).color}14`
                }"
              >
                {{ priorityMeta(task.priority).text }}
              </span>
            </div>

            <NButton text class="card__title" @click="emit('open', task)">{{ task.title }}</NButton>

            <div class="card__meta">
              <span
                class="card__due"
                :class="{ 'card__due--overdue': isOverdue(task), 'card__due--today': dueMeta(task).today }"
              >
                {{ dueMeta(task).text }}
              </span>
              <span class="card__owner">{{ userNameOf(task.ownerId) }}</span>
            </div>

            <div class="card__progress">
              <NProgress
                type="line"
                :percentage="task.progress"
                :height="3"
                :show-indicator="false"
                :color="progressColor(task)"
              />
              <span>{{ task.progress }}%</span>
            </div>

            <span v-if="task.blockReason" class="card__blocked" :title="task.blockReason">
              阻塞 · {{ task.blockReason }}
            </span>
          </article>

          <div v-if="!column.tasks.length" class="column__empty">暂无{{ column.label }}</div>
        </div>
      </section>
    </div>

    <p v-if="hiddenCount > 0" class="board__hint">
      看板仅展示前 {{ props.rows.length }} 条，另有 {{ hiddenCount }} 条未展示；请用筛选缩小范围。
    </p>
  </NSpin>
</template>

<style scoped>
.board-wrap {
  flex: 1 1 auto;
  min-height: 320px;
  display: flex;
  flex-direction: column;
}

.board {
  display: flex;
  gap: 12px;
  align-items: stretch;
  overflow-x: auto;
  padding-bottom: 8px;
  flex: 1 1 auto;
  min-height: 0;
}

.column {
  width: 288px;
  flex: 0 0 288px;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  background: var(--fill-2);
  min-height: 0;
  transition: border-color 120ms ease-out;
}

.column--over {
  border-color: rgb(var(--primary-color, 22 93 255));
}

.column__header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-color);
  flex: 0 0 auto;
}

.column__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.column__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.column__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.column__body {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  min-height: 0;
}

.card {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--mix-base);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: grab;
}

.card:active {
  cursor: grabbing;
}

.card--blocked {
  border-left: 3px solid #f53f3f;
}

.card--done {
  opacity: 0.72;
}

.card__top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card__no {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.card__priority {
  margin-left: auto;
  font-size: 11px;
  line-height: 18px;
  padding: 0 5px;
  border-radius: 3px;
  font-weight: 600;
}

.card__title {
  justify-content: flex-start;
  text-align: left;
  white-space: normal;
  line-height: 1.45;
  font-size: 13px;
  font-weight: 500;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-3);
}

.card__due--overdue {
  color: #f53f3f;
  font-weight: 600;
}

.card__due--today {
  color: #ff7d00;
  font-weight: 600;
}

.card__owner {
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 120px;
}

.card__progress {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.card__progress :deep(.n-progress) {
  flex: 1 1 auto;
  margin: 0;
}

.card__blocked {
  font-size: 11px;
  color: #f53f3f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column__empty {
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  padding: 18px 8px;
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
}

.board__hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
</style>
