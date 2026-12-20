<script setup lang="ts">
/**
 * 看板视图（§6.3.4 → M4 统一 TaskBoard）
 * 状态分列 + pointer 拖拽（鼠标/触屏通用）+ 泳道（任务集/负责人/优先级）；
 * 拖拽落库失败回滚（reload），权限门控。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NSelect, NSpace, NSpin, useMessage } from 'naive-ui';
import { fetchTaskSets, fetchViewKanban, updateTaskStatus } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { BoardColumn, Priority, Task, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL, TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import TaskBoard from '@/views/collab-task/components/TaskBoard.vue';

defineOptions({ name: 'CollabTaskViewsKanban' });

const store = useCollabTaskStore();
const message = useMessage();
const { scopeTasks, can } = usePerms();
const tasks = ref<Task[]>([]);
const priorityFilter = ref<Priority | ''>('');
const laneBy = ref<'none' | 'set' | 'assignee' | 'priority'>('none');
const laneLabels = ref<Record<string, string>>({});
const loading = ref(false);

const COLUMNS: BoardColumn[] = (['TODO', 'DOING', 'SUBMITTED', 'AUDITING', 'DONE'] as TaskStatus[]).map(s => ({
  key: s,
  title: TASK_STATUS_LABEL[s],
  statuses: [s]
}));

const LANE_OPTIONS = [
  { label: '无泳道', value: 'none' },
  { label: '按任务集', value: 'set' },
  { label: '按负责人', value: 'assignee' },
  { label: '按优先级', value: 'priority' }
];

async function load() {
  loading.value = true;
  try {
    const raw = (await fetchViewKanban({})).data;
    const all: Task[] = [];
    Object.values(raw).forEach(list => all.push(...(list || [])));
    tasks.value = scopeTasks(all);
    if (laneBy.value === 'set') {
      const sets = (await fetchTaskSets()).data;
      const map: Record<string, string> = {};
      sets.forEach(s => {
        if (s.id) map[s.id] = s.name;
      });
      laneLabels.value = map;
    }
  } catch (e) {
    message.error(e instanceof Error ? `看板加载失败：${e.message}` : '看板加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(() => store.version, load);
watch(laneBy, load);

const filtered = computed(() =>
  priorityFilter.value ? tasks.value.filter(t => t.priority === priorityFilter.value) : tasks.value
);

const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: Number(v) as Priority
}));

/** 拖拽改状态：乐观更新由 TaskBoard 呈现，落库失败 reload 回滚 */
async function onMove(taskId: string, target: TaskStatus) {
  if (!can('task:update')) {
    message.warning('无任务编辑权限，无法拖拽改状态');
    return;
  }
  const task = tasks.value.find(t => t.id === taskId);
  if (!task) return;
  const prev = task.status;
  if (target === prev) return;
  // 与后端状态机对齐：非法流转在前端拦下并提示，不让后端「非法状态流转」报错弹给用户
  if (!TASK_STATUS_NEXT[prev].includes(target)) {
    message.warning(
      `「${task.title}」当前为「${TASK_STATUS_LABEL[prev]}」，不能直接移至「${TASK_STATUS_LABEL[target]}」`
    );
    return;
  }
  task.status = target;
  try {
    await updateTaskStatus(taskId, target);
    message.success(`「${task.title}」已移至 ${TASK_STATUS_LABEL[target]}`);
    store.bump();
  } catch (e) {
    task.status = prev;
    message.error(e instanceof Error ? e.message : '状态更新失败，已回滚');
    load();
  }
}

function onOpen(t: Task) {
  store.visit(t);
  window.open(`${window.location.origin}/collab-task/report/detail/${t.id}`, '_blank');
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>看板视图（拖拽卡片变更状态，支持触屏）</span>
        <NSpace align="center">
          <NSelect
            :value="laneBy"
            :options="LANE_OPTIONS"
            size="small"
            style="width: 130px"
            @update:value="(v: 'none' | 'set' | 'assignee' | 'priority') => (laneBy = v)"
          />
          <NSelect
            :value="priorityFilter || null"
            :options="priorityOptions"
            placeholder="按优先级筛选"
            clearable
            size="small"
            style="width: 130px"
            @update:value="(v: Priority | null) => (priorityFilter = v ?? '')"
          />
        </NSpace>
      </NSpace>
    </NCard>

    <NSpin :show="loading">
      <TaskBoard
        :tasks="filtered"
        :columns="COLUMNS"
        :lane-by="laneBy"
        :lane-labels="laneLabels"
        :can-edit="can('task:update')"
        @move="onMove"
        @open="onOpen"
      />
    </NSpin>
  </div>
</template>
