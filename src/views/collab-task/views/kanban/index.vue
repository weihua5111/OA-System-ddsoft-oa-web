<script setup lang="ts">
/**
 * 看板视图（§6.3.4）
 * 按状态分列；卡片核心信息；拖拽变更状态；支持按优先级筛选
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NEmpty, NProgress, NSelect, NSpace, NTag, NText, useMessage } from 'naive-ui';
import draggable from 'vuedraggable';
import { fetchViewKanban, updateTaskStatus } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { Priority, Task, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';

defineOptions({ name: 'CollabTaskViewsKanban' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
/** 数据权限：看板任务按范围过滤 */
const { scopeTasks } = usePerms();
const groups = ref<Record<string, Task[]>>({});
const priorityFilter = ref<Priority | ''>('');

const COLUMNS: TaskStatus[] = ['TODO', 'DOING', 'SUBMITTED', 'AUDITING', 'DONE'];

async function load() {
  const raw = (await fetchViewKanban({})).data;
  groups.value = Object.fromEntries(Object.entries(raw).map(([k, list]) => [k, scopeTasks(list)]));
}
onMounted(load);
watch(() => store.version, load);

/** 当前列数据（应用优先级筛选） */
function columnTasks(status: TaskStatus): Task[] {
  const list = groups.value[status] || [];
  return priorityFilter.value ? list.filter(t => t.priority === priorityFilter.value) : list;
}

/** 拖拽结束：变更状态（并行提交，避免串行拖慢） */
async function onDrop(status: TaskStatus) {
  // vuedraggable 已移动数组；对比目标列与任务原状态，若不同则更新
  const target = groups.value[status] || [];
  const moved = target.filter(t => t.status !== status);
  await Promise.all(
    moved.map(async t => {
      await updateTaskStatus(t.id, status);
      t.status = status;
      message.success(`「${t.title}」已移至 ${TASK_STATUS_LABEL[status]}`);
    })
  );
  if (moved.length) store.bump();
}

function openDetail(t: Task) {
  store.visit(t);
  router.push({ name: 'collab-task_report_detail', params: { id: t.id } });
}

const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({
  label: l,
  value: Number(v) as Priority
}));
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>看板视图（拖拽卡片变更状态）</span>
        <NSelect
          v-model:value="priorityFilter"
          :options="priorityOptions"
          placeholder="按优先级筛选"
          clearable
          style="width: 130px"
        />
      </NSpace>
    </NCard>

    <div style="display: flex; gap: 12px; align-items: flex-start; overflow-x: auto">
      <div
        v-for="s in COLUMNS"
        :key="s"
        style="flex: 1; min-width: 210px; background: #f7f7f7; border-radius: 10px; padding: 8px"
      >
        <div style="font-weight: 600; font-size: 13px; padding: 4px 6px; display: flex; justify-content: space-between">
          <span>{{ TASK_STATUS_LABEL[s] }}</span>
          <NTag size="tiny" :bordered="false">{{ columnTasks(s).length }}</NTag>
        </div>
        <Draggable :list="columnTasks(s)" group="tasks" item-key="id" style="min-height: 60px" @end="onDrop(s)">
          <template #item="{ element }">
            <div
              class="kanban-card"
              role="button"
              tabindex="0"
              @click="openDetail(element)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div style="display: flex; justify-content: space-between; align-items: center">
                <NText depth="2" style="font-size: 13px; font-weight: 500">{{ element.title }}</NText>
                <TaskPriorityTag :priority="element.priority" />
              </div>
              <NProgress :percentage="element.progress" :height="8" :show-indicator="false" style="margin-top: 8px" />
              <div style="display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: #999">
                <span>{{ element.assigneeName || '未分配' }}</span>
                <span>{{ element.planEnd || '-' }}</span>
              </div>
              <NTag v-if="element.blockReason" size="tiny" type="error" :bordered="false" style="margin-top: 4px">
                阻塞
              </NTag>
            </div>
          </template>
        </Draggable>
        <NEmpty v-if="!columnTasks(s).length" description="空" size="small" style="padding: 12px 0" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.kanban-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid #ececec;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: box-shadow 0.2s;
}
.kanban-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
</style>
