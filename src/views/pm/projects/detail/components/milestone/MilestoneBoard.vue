<script setup lang="ts">
// 20261210-chenweihua：里程碑看板只负责渲染与事件上抛；任务按 bizId 归列由父组件组装
import { h } from 'vue';
import type { DropdownOption } from 'naive-ui';
import {
  CalendarOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  EllipsisHorizontalOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import type { Task } from '@/types/api/collab-task';
import type { PmMilestone } from '@/types/api/pm';

const props = defineProps<{
  milestones: PmMilestone[];
  tasksByMilestone: Record<string, Task[]>;
}>();

const emit = defineEmits<{
  (e: 'create', milestone: PmMilestone): void;
  (e: 'edit', milestone: PmMilestone): void;
  (e: 'accept', milestone: PmMilestone): void;
  (e: 'remove', milestone: PmMilestone): void;
  (e: 'openTask', task: Task): void;
}>();

const ACCEPT_META: Record<string, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> = {
  pending: { label: '待验收', type: 'warning' },
  accepted: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
};

function acceptMeta(m: PmMilestone) {
  return ACCEPT_META[m.acceptanceStatus || 'pending'] || ACCEPT_META.pending;
}

function tasksOf(m: PmMilestone): Task[] {
  return props.tasksByMilestone[String(m.id)] || [];
}

/** 列进度取任务进度均值；没有关联任务时显示 0，不拿里程碑验收状态冒充进度 */
function percentOf(m: PmMilestone): number {
  const tasks = tasksOf(m);
  if (!tasks.length) return 0;
  return Math.round(tasks.reduce((sum, t) => sum + Number(t.progress || 0), 0) / tasks.length);
}

function menuOptions(m: PmMilestone): DropdownOption[] {
  const options: DropdownOption[] = [
    { label: '编辑里程碑', key: 'edit', icon: () => h(CreateOutline) },
    { label: '验收', key: 'accept', icon: () => h(CheckmarkCircleOutline) },
    { type: 'divider', key: 'divider' },
    { label: '删除', key: 'remove', icon: () => h(TrashOutline) }
  ];
  return m.acceptanceStatus === 'accepted' ? options.filter(o => o.key !== 'accept') : options;
}

function onMenuSelect(key: string, m: PmMilestone) {
  if (key === 'edit') emit('edit', m);
  else if (key === 'accept') emit('accept', m);
  else if (key === 'remove') emit('remove', m);
}

function statusType(status: string): string {
  if (status === 'DONE') return 'done';
  if (status === 'DOING' || status === 'SUBMITTED') return 'doing';
  if (status === 'AUDITING' || status === 'PAUSED') return 'pending';
  return 'idle';
}

function statusText(task: Task): string {
  return TASK_STATUS_LABEL[task.status] || task.status;
}

function priorityText(task: Task): string {
  return task.priority ? `P${task.priority}` : '—';
}

function priorityTitle(task: Task): string {
  return task.priority ? PRIORITY_LABEL[task.priority] || '' : '';
}
</script>

<template>
  <div class="ms-board-scroll">
    <div class="ms-board">
      <section v-for="m in milestones" :key="m.id" class="ms-column">
        <header class="ms-column-head">
          <NProgress type="circle" :percentage="percentOf(m)" :stroke-width="5" class="ms-ring" />
          <div class="ms-column-title">
            <strong>{{ m.name }}</strong>
            <span>{{ m.ownerName || '未指定负责人' }} · {{ m.plannedDate || '未排期' }}</span>
          </div>
          <NTag size="small" :type="acceptMeta(m).type" :bordered="false" class="ms-accept">
            {{ acceptMeta(m).label }}
          </NTag>
          <NDropdown trigger="click" :options="menuOptions(m)" @select="k => onMenuSelect(String(k), m)">
            <NButton size="tiny" quaternary title="里程碑操作">
              <template #icon>
                <NIcon><EllipsisHorizontalOutline /></NIcon>
              </template>
            </NButton>
          </NDropdown>
        </header>

        <NButton dashed block size="small" class="ms-create" @click="emit('create', m)">+ 创建任务</NButton>

        <div class="ms-task-list">
          <button
            v-for="task in tasksOf(m)"
            :key="task.id"
            type="button"
            class="ms-task-card"
            @click="emit('openTask', task)"
          >
            <span class="ms-task-top">
              <span class="ms-task-status" :class="`is-${statusType(task.status)}`">{{ statusText(task) }}</span>
              <span class="ms-task-priority" :title="priorityTitle(task)">{{ priorityText(task) }}</span>
            </span>
            <span class="ms-task-title">{{ task.title }}</span>
            <span class="ms-task-foot">
              <span class="ms-task-meta">
                <NIcon :size="13"><CalendarOutline /></NIcon>
                {{ task.planEnd || '未排期' }}
              </span>
              <span class="ms-task-meta">{{ Number(task.progress || 0) }}%</span>
            </span>
          </button>
          <NEmpty v-if="!tasksOf(m).length" description="暂无任务" size="small" class="ms-column-empty" />
        </div>
      </section>
    </div>
    <NEmpty v-if="!milestones.length" description="暂无里程碑，新建后可在此按列跟踪任务" class="ms-board-empty" />
  </div>
</template>

<style scoped>
.ms-board-scroll {
  overflow-x: auto;
  padding-bottom: 4px;
}
.ms-board {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 280px;
  gap: 12px;
  align-items: start;
}
.ms-column {
  padding: 10px;
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.ms-column-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ms-ring {
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  font-size: 11px;
}
.ms-column-title {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ms-column-title strong {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ms-column-title span {
  overflow: hidden;
  font-size: 12px;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ms-accept {
  flex: 0 0 auto;
}
.ms-create {
  margin: 10px 0 8px;
}
.ms-task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ms-task-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 10px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--surface-bg-color);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.ms-task-card:hover {
  border-color: rgb(var(--primary-color) / 0.4);
  background: var(--hover-bg-color);
}
.ms-task-top,
.ms-task-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ms-task-status {
  font-size: 12px;
  font-weight: 500;
}
.ms-task-status.is-done {
  color: rgb(var(--success-color));
}
.ms-task-status.is-doing {
  color: rgb(var(--primary-color));
}
.ms-task-status.is-pending {
  color: rgb(var(--warning-color));
}
.ms-task-status.is-idle {
  color: var(--text-3);
}
.ms-task-priority {
  font-size: 12px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.ms-task-title {
  display: -webkit-box;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-1);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.ms-task-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.ms-column-empty {
  padding: 16px 0;
}
.ms-board-empty {
  padding: 32px 0;
}
</style>
