<script setup lang="ts">
// 任务概览与「我的任务」共用一份任务视图数据：六项统计是全量口径，列表是本人口径。
import { computed, ref } from 'vue';
import type { Task } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';

const props = defineProps<{ tasks: Task[]; loading: boolean }>();
const emit = defineEmits<{
  (e: 'open', task: Task): void;
  (e: 'all'): void;
  (e: 'create'): void;
}>();

defineOptions({ name: 'WorkbenchTaskOverview' });

function dayText(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const TODAY = dayText(new Date());
const WEEK_AGO = dayText(new Date(Date.now() - 7 * 86400000));

function datePart(value?: string): string {
  return value ? value.slice(0, 10) : '';
}

function isOpen(task: Task): boolean {
  return task.status !== 'DONE' && task.status !== 'CANCELLED' && task.status !== 'VOID';
}

function isOverdue(task: Task): boolean {
  const due = datePart(task.planEnd);
  return isOpen(task) && Boolean(due) && due < TODAY;
}

function isLateDone(task: Task): boolean {
  const due = datePart(task.planEnd);
  const actual = datePart(task.actualEnd);
  return task.status === 'DONE' && Boolean(due) && Boolean(actual) && actual > due;
}

const stats = computed(() => {
  const rows = props.tasks;
  return {
    recent: rows.filter(task => datePart(task.createTime) >= WEEK_AGO).length,
    pending: rows.filter(task => task.status === 'TODO').length,
    done: rows.filter(task => task.status === 'DONE').length,
    unaccepted: rows.filter(task => task.status === 'SUBMITTED' || task.status === 'AUDITING').length,
    overdue: rows.filter(isOverdue).length,
    lateDone: rows.filter(isLateDone).length
  };
});

const myTasks = computed(() => {
  const id = getCurrentUserId();
  return id ? props.tasks.filter(task => task.assigneeId === id) : [];
});

const TABS = [
  { key: 'open', label: '未完成', match: (task: Task) => isOpen(task) },
  {
    key: 'unaccepted',
    label: '未接受',
    match: (task: Task) => task.status === 'SUBMITTED' || task.status === 'AUDITING'
  },
  { key: 'overdue', label: '已逾期', match: isOverdue },
  { key: 'done', label: '已完成', match: (task: Task) => task.status === 'DONE' }
] as const;

const activeTab = ref<(typeof TABS)[number]['key']>('open');
const currentTab = computed(() => TABS.find(tab => tab.key === activeTab.value) ?? TABS[0]);
const rows = computed(() => myTasks.value.filter(currentTab.value.match).slice(0, 6));

function statusLabel(task: Task): string {
  return TASK_STATUS_LABEL[task.status] || task.status;
}
</script>

<template>
  <section class="iw-panel">
    <div class="iw-panel-head">
      <h3 class="iw-panel-title">任务概览</h3>
      <button type="button" class="iw-link" @click="emit('all')">任务工作台 →</button>
    </div>

    <NSpin :show="loading" size="small">
      <div class="iw-stat-grid">
        <div class="iw-stat">
          <span class="iw-stat-label">近 7 天新建</span>
          <strong class="iw-stat-value">{{ stats.recent }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">未处理</span>
          <strong class="iw-stat-value">{{ stats.pending }}</strong>
        </div>
        <div class="iw-stat is-good">
          <span class="iw-stat-label">已完成</span>
          <strong class="iw-stat-value">{{ stats.done }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">未接受</span>
          <strong class="iw-stat-value">{{ stats.unaccepted }}</strong>
        </div>
        <div class="iw-stat is-alert">
          <span class="iw-stat-label">已逾期</span>
          <strong class="iw-stat-value">{{ stats.overdue }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">超时完成</span>
          <strong class="iw-stat-value">{{ stats.lateDone }}</strong>
        </div>
      </div>

      <div class="iw-panel-subhead">
        <span>我的任务</span>
        <button type="button" class="iw-link" @click="emit('create')">新建任务</button>
      </div>

      <div class="iw-tabs">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          type="button"
          class="iw-tab"
          :class="{ 'is-active': activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <p v-if="!rows.length" class="iw-empty">
        {{ myTasks.length ? '当前分组暂无任务' : '暂无分配给我的任务' }}
      </p>
      <button v-for="task in rows" :key="task.id" type="button" class="iw-row" @click="emit('open', task)">
        <span class="iw-row-main">
          <strong>{{ task.title }}</strong>
          <span>{{ task.code }} · {{ statusLabel(task) }} · {{ task.assigneeName || '未分配' }}</span>
        </span>
        <span class="iw-row-side">{{ datePart(task.planEnd) || '未排期' }}</span>
      </button>
    </NSpin>
  </section>
</template>

<style scoped>
.iw-panel-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 14px 0 8px;
  font-size: 13px;
  font-weight: 600;
}
</style>
