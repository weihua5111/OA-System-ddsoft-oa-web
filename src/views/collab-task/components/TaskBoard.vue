<script setup lang="ts">
/**
 * 共享任务看板（M4：views/kanban 与 workbench 看板统一复用）。
 * - pointer 事件拖拽（鼠标/触屏通用，替代 HTML5 DnD 与 vuedraggable 两套实现）；
 * - 泳道维度：无 / 任务集 / 负责人 / 优先级；
 * - 拖拽落库由父组件负责（失败回滚 = 父组件 reload），本组件只做乐观移动与事件。
 */
import { computed, ref } from 'vue';
import { NEmpty, NTag, NText } from 'naive-ui';
import type { BoardColumn, Task, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL } from '@/types/api/collab-task';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';

const props = withDefaults(
  defineProps<{
    tasks: Task[];
    columns: BoardColumn[];
    laneBy?: 'none' | 'set' | 'assignee' | 'priority';
    laneLabels?: Record<string, string>;
    canEdit?: boolean;
  }>(),
  { laneBy: 'none', laneLabels: () => ({}), canEdit: false }
);

const emit = defineEmits<{
  (e: 'move', taskId: string, targetStatus: TaskStatus): void;
  (e: 'open', task: Task): void;
}>();

/* ===== 泳道分组 ===== */
interface Lane {
  key: string;
  label: string;
  tasks: Task[];
}

const lanes = computed<Lane[]>(() => {
  if (props.laneBy === 'none') {
    return [{ key: '__all', label: '', tasks: props.tasks }];
  }
  const map = new Map<string, Lane>();
  props.tasks.forEach(t => {
    let key = '';
    let label = '';
    if (props.laneBy === 'set') {
      key = t.setId || '__none';
      label = t.setId ? props.laneLabels[t.setId] || `任务集 ${t.setId}` : '未分组';
    } else if (props.laneBy === 'assignee') {
      key = t.assigneeId || '__none';
      label = t.assigneeName || '未分配';
    } else {
      key = String(t.priority || 2);
      label = PRIORITY_LABEL[(t.priority || 2) as keyof typeof PRIORITY_LABEL] || '中';
    }
    if (!map.has(key)) map.set(key, { key, label, tasks: [] });
    map.get(key)!.tasks.push(t);
  });
  return [...map.values()];
});

function columnTasks(lane: Lane, col: BoardColumn): Task[] {
  return lane.tasks.filter(t => col.statuses.includes(t.status));
}

/* ===== pointer 拖拽（鼠标/触屏通用） ===== */
const drag = ref<{ task: Task; x: number; y: number; active: boolean } | null>(null);
let startX = 0;
let startY = 0;
/** 拖拽结束时间戳：pointerup 后浏览器仍会派发 click，300ms 内忽略以免误触详情（审计 B1） */
let lastDragEnd = 0;

function onCardPointerDown(e: PointerEvent, task: Task) {
  if (!props.canEdit || e.button !== 0) return;
  startX = e.clientX;
  startY = e.clientY;
  drag.value = { task, x: e.clientX, y: e.clientY, active: false };
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}

function onCardPointerMove(e: PointerEvent) {
  if (!drag.value) return;
  if (!drag.value.active && Math.hypot(e.clientX - startX, e.clientY - startY) > 8) {
    drag.value.active = true;
  }
  if (drag.value.active) {
    drag.value.x = e.clientX;
    drag.value.y = e.clientY;
  }
}

function onCardPointerUp(e: PointerEvent) {
  const d = drag.value;
  drag.value = null;
  if (!d || !d.active) return;
  lastDragEnd = Date.now();
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-col-key]');
  const colKey = el?.getAttribute('data-col-key');
  const col = props.columns.find(c => c.key === colKey);
  if (col && !col.statuses.includes(d.task.status)) {
    emit('move', d.task.id, col.statuses[0]);
  }
}

function onCardClick(task: Task) {
  if (drag.value?.active || Date.now() - lastDragEnd < 300) return;
  emit('open', task);
}
</script>

<template>
  <div class="task-board">
    <div v-for="lane in lanes" :key="lane.key" class="task-board__lane">
      <div v-if="laneBy !== 'none'" class="task-board__lane-head">
        <NText strong style="font-size: 13px">{{ lane.label }}</NText>
        <NTag size="tiny" :bordered="false">{{ lane.tasks.length }}</NTag>
      </div>
      <div class="task-board__cols">
        <div v-for="col in columns" :key="col.key" :data-col-key="col.key" class="task-board__col">
          <div class="task-board__col-head">
            <span class="task-board__dot" :style="{ background: col.color || '#2080f0' }" />
            <span>{{ col.title }}</span>
            <NTag size="tiny" :bordered="false">{{ columnTasks(lane, col).length }}</NTag>
          </div>
          <div class="task-board__col-body">
            <div
              v-for="t in columnTasks(lane, col)"
              :key="t.id"
              class="task-board__card"
              :class="{ 'is-dragging': drag?.task.id === t.id && drag?.active }"
              :style="{ touchAction: canEdit ? 'none' : 'auto' }"
              @pointerdown="onCardPointerDown($event, t)"
              @pointermove="onCardPointerMove"
              @pointerup="onCardPointerUp"
              @click="onCardClick(t)"
            >
              <div class="task-board__card-head">
                <NText depth="2" style="font-size: 13px; font-weight: 500">{{ t.title }}</NText>
                <TaskPriorityTag :priority="t.priority" />
              </div>
              <div class="task-board__card-foot">
                <span>{{ t.assigneeName || '未分配' }}</span>
                <span>{{ t.planEnd || '-' }}</span>
              </div>
              <NTag v-if="t.status === 'PAUSED'" size="tiny" :bordered="false" style="margin-top: 4px">已暂停</NTag>
            </div>
            <NEmpty v-if="!columnTasks(lane, col).length" description="空" size="small" style="padding: 12px 0" />
          </div>
        </div>
      </div>
    </div>

    <!-- 拖拽幽灵 -->
    <div
      v-if="drag?.active"
      class="task-board__ghost"
      :style="{ left: drag.x + 12 + 'px', top: drag.y + 12 + 'px' }"
    >
      {{ drag.task.title }}
    </div>
  </div>
</template>

<style scoped>
.task-board {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.task-board__lane-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 2px;
}
.task-board__cols {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  overflow-x: auto;
}
.task-board__col {
  flex: 1;
  min-width: 210px;
  background: rgb(var(--container-bg-color, 255 255 255) / 0.6);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 10px;
  padding: 8px;
}
.task-board__col-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 13px;
  padding: 4px 6px;
}
.task-board__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.task-board__col-body {
  min-height: 60px;
}
.task-board__card {
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 8px;
  cursor: pointer;
  user-select: none;
}
.task-board__card.is-dragging {
  opacity: 0.4;
}
.task-board__card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.task-board__card-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3, #999);
}
.task-board__ghost {
  position: fixed;
  z-index: 9999;
  pointer-events: none;
  background: rgb(var(--primary-color, 32 128 240));
  color: #fff;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}
</style>