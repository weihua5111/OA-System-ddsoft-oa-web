<script setup lang="ts">
// 20261218-chenweihua：会议任务（跨会议任务台账 + 状态流转 + 逾期高亮 + 催办）。
// 依赖：demo/store、demo/theme、McPage。被依赖：路由 meeting-center_task。
// 约束：状态变更只调 store.changeTaskStatus；催办为演示提示，正式版走通知端口。
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDropdown, NInput, NSelect, NTag } from 'naive-ui';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import type { Task } from '@/types/api/collab-task';
import McPage from './components/McPage.vue';
import McStatCard from './components/McStatCard.vue';
import McUserPicker from './components/McUserPicker.vue';
import { TODAY } from './demo/data';
import { changeTaskStatus, db, pushToast, urgeTask } from './demo/source';
import { type TagType, priorityLabel, taskStatusColor, taskStatusLabel } from './demo/theme';
import { mirrorTaskToMeeting } from './demo/taskBridge';
import type { MeetingStatus, MeetingTask } from './demo/types';

defineOptions({ name: 'MeetingCenterTask' });

const router = useRouter();
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const assigneeFilter = ref<string | null>(null);
// 首屏只挂载前 30 条，真实数据上千条时避免一次渲染整表；筛选条件变化回到起点。
const visibleCount = ref(30);

const statusOptions = [
  { label: '待办', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
  { label: '受阻', value: 'blocked' }
];

const allTasks = computed(() =>
  db.meetings.flatMap(m => m.tasks.map(t => ({ ...t, meetingTitle: m.title, meetingStatus: m.status })))
);

type TaskRow = MeetingTask & { meetingTitle: string; meetingStatus: MeetingStatus };

/** 已归档/已取消会议下的任务只读：不允许开始、完成、催办 */
function isLocked(t: TaskRow): boolean {
  return t.meetingStatus === 'archived' || t.meetingStatus === 'cancelled';
}

const filtered = computed(() =>
  allTasks.value
    .filter(t => {
      if (keyword.value && !`${t.title}${t.assignee}`.includes(keyword.value)) return false;
      if (statusFilter.value && t.status !== statusFilter.value) return false;
      if (assigneeFilter.value && t.assignee !== assigneeFilter.value) return false;
      return true;
    })
    .sort((a, b) => a.due.localeCompare(b.due))
);

// 筛选关键字、状态或负责人变化后重置可见条数，避免新结果承接旧的加载位置。
watch([keyword, statusFilter, assigneeFilter], () => {
  visibleCount.value = 30;
});

const stats = computed(() => ({
  total: allTasks.value.length,
  done: allTasks.value.filter(t => t.status === 'done').length,
  overdue: allTasks.value.filter(t => t.status !== 'done' && t.status !== 'cancelled' && t.due < TODAY).length,
  doing: allTasks.value.filter(t => t.status === 'doing').length
}));

async function setStatus(t: TaskRow, status: MeetingTask['status']): Promise<void> {
  await changeTaskStatus(t.meetingId, t.id, status);
}
async function urge(t: TaskRow): Promise<void> {
  if (isLocked(t)) {
    pushToast('warning', '所属会议已归档，不能再催办任务');
    return;
  }
  await urgeTask(t.id);
  pushToast('info', `已向 ${t.assignee || '负责人'} 发送任务催办：${t.title}`);
}
function goDetail(meetingId: string): void {
  router.push(`/meeting-center/detail/${meetingId}`);
}
/**
 * 新建会议任务：复用「任务管理」的任务表单（collab-task/TaskFormDrawer）。
 * 会议任务页是跨会议台账，新建前先选一个会议作为关联业务（bizType=meeting），
 * 表单保存后任务进入任务中心，同时镜像一条到会议任务台账。
 */
const showTaskForm = ref(false);
const taskMeetingId = ref('');
const selectableMeetings = computed(() => db.meetings.filter(m => m.status !== 'cancelled' && m.status !== 'archived'));
const meetingPickOptions = computed(() =>
  selectableMeetings.value.map(m => ({ key: m.id, label: `${m.title} · ${m.date} ${m.start}` }))
);
const taskMeeting = computed(() => db.meetings.find(m => m.id === taskMeetingId.value));
const taskBiz = computed(() =>
  taskMeeting.value ? { type: 'meeting', id: taskMeeting.value.id, name: taskMeeting.value.title } : null
);
const taskPresetTitle = computed(() => (taskMeeting.value ? `【${taskMeeting.value.title}】会议任务` : ''));

function openTaskForm(id: string): void {
  taskMeetingId.value = id;
  showTaskForm.value = true;
}

/** 表单保存成功：镜像一条到会议任务台账（负责人姓名缺失由桥接层回查补全） */
function onTaskSaved(task: Task): void {
  mirrorTaskToMeeting(taskMeetingId.value, task, TODAY).catch(() => undefined);
}

function tagType(map: Record<string, TagType>, key: string): TagType {
  return map[key] || 'default';
}

/** 负责人 / 部门展示：任一为空都不留孤零零的分隔点 */
function personText(name?: string, dept?: string): string {
  return [name, dept].filter(Boolean).join(' · ') || '—';
}
</script>

<template>
  <McPage title="会议任务" desc="纪要交办事项形成任务闭环：待办 → 进行中 → 完成；逾期按截止日高亮">
    <template #actions>
      <span class="mc-faint summary">共 {{ stats.total }} 项 · 已完成 {{ stats.done }} · 逾期 {{ stats.overdue }}</span>
      <NDropdown
        trigger="click"
        :options="meetingPickOptions"
        :disabled="!meetingPickOptions.length"
        @select="openTaskForm"
      >
        <NButton size="small" type="primary" :disabled="!meetingPickOptions.length">新建会议任务</NButton>
      </NDropdown>
    </template>

    <div class="kpi-grid">
      <McStatCard icon="check" tone="primary" label="任务总数" :value="stats.total" sub="全部会议交办" />
      <McStatCard icon="play" tone="info" label="进行中" :value="stats.doing" sub="正在推进的任务" />
      <McStatCard
        icon="check"
        tone="success"
        label="已完成"
        :value="stats.done"
        :sub="`闭环率 ${stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%`"
      />
      <McStatCard icon="alert" tone="error" label="逾期" :value="stats.overdue" sub="超过截止日未完成" />
    </div>

    <section class="mc-panel">
      <div class="filter-bar">
        <NInput v-model:value="keyword" size="small" placeholder="搜索任务 / 负责人" clearable style="width: 220px" />
        <NSelect
          v-model:value="statusFilter"
          size="small"
          placeholder="全部状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
        />
        <div class="assignee-filter">
          <McUserPicker
            :model-value="assigneeFilter || ''"
            placeholder="全部负责人"
            @update:model-value="v => (assigneeFilter = (v as string) || null)"
          />
        </div>
      </div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>任务</th>
            <th>来源会议</th>
            <th>负责人</th>
            <th>截止</th>
            <th>优先级</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in filtered.slice(0, visibleCount)" :key="t.id">
            <td>
              <div class="task-title">{{ t.title }}</div>
              <div class="mc-faint task-source">{{ t.source }}</div>
            </td>
            <td>
              <span class="mc-link" @click="goDetail(t.meetingId)">{{ t.meetingTitle }}</span>
            </td>
            <td>{{ personText(t.assignee, t.dept) }}</td>
            <td :class="{ overdue: t.status !== 'done' && t.due < TODAY }">{{ t.due }}</td>
            <td>{{ priorityLabel[t.priority] }}</td>
            <td>
              <NTag size="small" :type="tagType(taskStatusColor, t.status)" :bordered="false">
                {{ taskStatusLabel[t.status] }}
              </NTag>
            </td>
            <td class="actions">
              <template v-if="!isLocked(t)">
                <NButton v-if="t.status === 'todo'" size="tiny" quaternary @click="setStatus(t, 'doing')">开始</NButton>
                <NButton
                  v-if="t.status === 'doing' || t.status === 'blocked'"
                  size="tiny"
                  quaternary
                  type="success"
                  @click="setStatus(t, 'done')"
                >
                  完成
                </NButton>
                <NButton
                  v-if="t.status !== 'done' && t.status !== 'cancelled'"
                  size="tiny"
                  quaternary
                  type="warning"
                  @click="urge(t)"
                >
                  催办
                </NButton>
              </template>
              <span v-else class="mc-faint locked-hint">
                {{ t.meetingStatus === 'archived' ? '会议已归档' : '会议已取消' }} · 只读
              </span>
            </td>
          </tr>
          <tr v-if="!filtered.length"><td colspan="7" class="empty">无匹配任务</td></tr>
        </tbody>
      </table>

      <button v-if="visibleCount < filtered.length" class="mc-load-more" @click="visibleCount += 30">
        加载更多（还有 {{ filtered.length - visibleCount }} 条）
      </button>
    </section>

    <TaskFormDrawer
      v-model:show="showTaskForm"
      :preset-biz="taskBiz"
      :preset-title="taskPresetTitle"
      @saved="onTaskSaved"
    />
  </McPage>
</template>

<style scoped>
.assignee-filter {
  width: 160px;
}
.summary {
  font-size: 12px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
}
.task-title {
  font-size: 13px;
}
.task-source {
  font-size: 11px;
  margin-top: 2px;
}
.overdue {
  color: var(--mc-error);
  font-weight: 600;
}
.overdue-value {
  color: var(--mc-error);
}
.actions {
  white-space: nowrap;
}
.actions :deep(.n-button) {
  margin-right: 4px;
}
.locked-hint {
  font-size: 12px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
.mc-load-more {
  display: block;
  margin: 0 auto 16px;
  padding: 6px 14px;
  border: 1px solid var(--mc-border);
  border-radius: 6px;
  background: var(--mc-surface);
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.mc-load-more:hover {
  border-color: var(--mc-primary);
  color: var(--mc-primary);
}
@media (max-width: 1000px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
