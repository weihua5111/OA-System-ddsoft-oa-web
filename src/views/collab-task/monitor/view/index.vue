<script setup lang="ts">
/**
 * 上级查看（§6.5.1）
 * 全局透视（管辖范围内全部任务）/ 下钻（项目→列表→详情）/ 成员视角切换 / 只读不干预
 */

import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import { fetchTaskPage, fetchUsers } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, UserInfo } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';

defineOptions({ name: 'CollabTaskMonitorView' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const users = ref<UserInfo[]>([]);
const memberId = ref('');
const projectId = ref('');
const detailId = ref('');
const showDetail = ref(false);

async function load() {
  tasks.value = (await fetchTaskPage({ assigneeId: memberId.value || undefined, pageSize: 200 })).data.list;
  users.value = (await fetchUsers()).data;
}
onMounted(load);
watch(() => store.version, load);

/** 项目下拉（从数据推导） */
const projectOptions = computed(() => {
  const map = new Map<string, string>();
  tasks.value.forEach(t => t.projectId && map.set(t.projectId, t.projectName || t.projectId));
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

const filtered = computed(() =>
  projectId.value ? tasks.value.filter(t => t.projectId === projectId.value) : tasks.value
);

const columns = computed(() => [
  { title: '编号', key: 'code', width: 100 },
  {
    title: '任务',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) =>
      h(
        'a',
        {
          style: 'cursor:pointer;color:#2080f0',
          onClick: () => {
            store.visit(r);
            router.push({ name: 'collab-task_report_detail', params: { id: r.id } });
          }
        },
        r.title
      )
  },
  { title: '状态', key: 'status', width: 100, render: (r: Task) => h(TaskStatusTag, { status: r.status }) },
  { title: '优先级', key: 'priority', width: 90, render: (r: Task) => h(TaskPriorityTag, { priority: r.priority }) },
  { title: '负责人', key: 'assigneeName', width: 90 },
  { title: '进度', key: 'progress', width: 90, render: (r: Task) => `${r.progress}%` },
  { title: '截止', key: 'planEnd', width: 110 },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right',
    render: (r: Task) =>
      h(
        NButton,
        {
          size: 'tiny',
          text: true,
          type: 'info',
          onClick: () => {
            detailId.value = r.id;
            showDetail.value = true;
          }
        },
        { default: () => '查看' }
      )
  }
]);

function onMemberChange() {
  projectId.value = '';
  load();
}
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" wrap>
        <span>上级查看（全局透视 / 下钻 / 成员视角，只读不干预）</span>
        <NSelect
          v-model:value="memberId"
          :options="users.map(u => ({ label: u.name, value: u.id }))"
          placeholder="按成员查看（空=全部）"
          clearable
          style="width: 180px"
          @update:value="onMemberChange"
        />
        <NSelect
          v-model:value="projectId"
          :options="projectOptions"
          placeholder="按项目筛选"
          clearable
          style="width: 180px"
        />
        <NTag size="small" :bordered="false" :color="{ color: '#2080f01a', textColor: '#2080f0' }">
          共 {{ filtered.length }} 个任务
        </NTag>
      </NSpace>
    </template>
    <NDataTable :columns="columns" :data="filtered" :row-key="r => r.id" :pagination="{ pageSize: 15 }" size="small" />
  </NCard>
  <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
</template>
