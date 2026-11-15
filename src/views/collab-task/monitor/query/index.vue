<script setup lang="ts">
/**
 * 任务查询（§6.5.4）
 * 高级筛选 / 全文检索 / 保存筛选方案为视图 / 跨项目查询
 */

import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NInput, NModal, NSpace, NTag, useMessage } from 'naive-ui';
import { deleteSavedView, fetchSavedViews, fetchTaskPage, saveSavedView, searchTasks } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, TaskQuery } from '@/types/api/collab-task';
import TaskQueryBar from '@/views/collab-task/components/TaskQueryBar.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';

defineOptions({ name: 'CollabTaskMonitorQuery' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const total = ref(0);
const query = ref<TaskQuery>({ page: 1, pageSize: 20 });
const loading = ref(false);

/** 保存的筛选视图（P3-08：服务端持久化，跨设备可用） */
const savedViews = ref<{ id?: string; name: string; query: TaskQuery }[]>([]);
const showSave = ref(false);
const viewName = ref('');

async function loadViews() {
  const views = (await fetchSavedViews()).data;
  savedViews.value = views.map(v => {
    let q: TaskQuery = {};
    try {
      q = JSON.parse(v.query) as TaskQuery;
    } catch {
      q = {};
    }
    return { id: v.id, name: v.name, query: q };
  });
}

/** 全文检索模式（P2-13：标题/描述/编号/评论内容） */
const fullSearch = ref(false);

async function load() {
  loading.value = true;
  try {
    if (fullSearch.value && query.value.keyword?.trim()) {
      const list = (await searchTasks(query.value.keyword.trim(), 100)).data;
      tasks.value = list;
      total.value = list.length;
    } else {
      const res = await fetchTaskPage(query.value);
      tasks.value = res.data.list;
      total.value = res.data.total;
    }
  } catch (e) {
    message.error(e instanceof Error ? `查询失败：${e.message}` : '查询失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}
onMounted(() => {
  load();
  loadViews();
});
watch(() => store.version, load);

function onSearch(q: TaskQuery) {
  query.value = { ...query.value, ...q, page: 1 };
  load();
}

function applyView(v: { query: TaskQuery }) {
  query.value = { ...v.query, page: 1 };
  load();
}

async function saveView() {
  if (!viewName.value.trim()) return message.warning('请输入视图名称');
  await saveSavedView({ name: viewName.value.trim(), query: JSON.stringify(query.value) });
  viewName.value = '';
  showSave.value = false;
  message.success('筛选方案已保存到服务端');
  loadViews();
}

async function removeView(id?: string) {
  if (!id) return;
  await deleteSavedView(id);
  loadViews();
}

const columns = computed(() => [
  { title: '编号', key: 'code', width: 110 },
  {
    title: '标题',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (r: Task) =>
      h(
        'a',
        {
          style: 'cursor:pointer;color:#2080f0',
          onClick: () => router.push({ name: 'collab-task_report_detail', params: { id: r.id } })
        },
        r.title
      )
  },
  { title: '状态', key: 'status', width: 100, render: (r: Task) => h(TaskStatusTag, { status: r.status }) },
  { title: '优先级', key: 'priority', width: 90, render: (r: Task) => h(TaskPriorityTag, { priority: r.priority }) },
  { title: '负责人', key: 'assigneeName', width: 90 },
  { title: '项目', key: 'projectName', width: 120 },
  { title: '截止', key: 'planEnd', width: 110 }
]);
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace vertical :size="12">
        <TaskQueryBar @search="onSearch" />
        <NSpace align="center" wrap>
          <NButton size="small" secondary @click="showSave = true">保存为视图</NButton>
          <NButton
            size="small"
            :type="fullSearch ? 'primary' : 'default'"
            secondary
            @click="
              fullSearch = !fullSearch;
              load();
            "
          >
            全文检索（含评论）
          </NButton>
          <template v-for="v in savedViews" :key="v.id || v.name">
            <NTag
              size="small"
              :bordered="false"
              closable
              style="cursor: pointer"
              @close="removeView(v.id)"
              @click="applyView(v)"
            >
              {{ v.name }}
            </NTag>
          </template>
          <span style="font-size: 12px; color: var(--text-3, #999)">
            共 {{ total }} 条{{ fullSearch ? '（全文检索：标题/描述/编号/评论内容）' : '（跨项目查询）' }}
          </span>
        </NSpace>
      </NSpace>
    </NCard>

    <NCard size="small" :bordered="true">
      <NDataTable
        :columns="columns"
        :data="tasks"
        :loading="loading"
        :row-key="r => r.id"
        :pagination="{
          page: query.page,
          pageSize: query.pageSize,
          itemCount: total,
          onChange: p => {
            query.page = p;
            load();
          },
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
        size="small"
      />
    </NCard>

    <NModal v-model:show="showSave" preset="card" title="保存筛选方案" style="width: 400px">
      <NInput v-model:value="viewName" placeholder="视图名称，如：本周我的高风险任务" @keyup.enter="saveView" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSave = false">取消</NButton>
          <NButton type="primary" @click="saveView">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
