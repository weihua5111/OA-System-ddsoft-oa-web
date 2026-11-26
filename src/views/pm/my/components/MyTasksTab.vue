<script setup lang="ts">
// 20261127-chenweihua：我的任务表 —— pmMyApi.tasks 服务端分页；status 参数兼容四类别（后端口径）。
// 共享 TaskDrawer 组件尚不存在（缺口已报告），行点击跳项目详情 tasks tab。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { pmMyApi, pmProjectApi } from '@/service/api/pm';
import type { PmTask } from '@/types/api/pm';
import PmStatusTag from '@/views/pm/components/PmStatusTag.vue';
import PmPriorityTag from '@/views/pm/components/PmPriorityTag.vue';
import { TASK_CATEGORY_LABEL, todayStr } from '@/views/pm/index/components/pmData';

defineOptions({ name: 'PmMyTasksTab' });

const router = useRouter();
const today = todayStr();

const loading = ref(false);
const failed = ref(false);
const rows = ref<PmTask[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const statusFilter = ref<string | null>(null);
const projectNames = ref<Record<string, string>>({});

const statusOptions = [
  { label: '待处理', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
  { label: '已关闭', value: 'closed' }
];

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await pmMyApi.tasks({
      status: statusFilter.value || undefined,
      pageNum: page.value,
      pageSize
    });
    if (!data) {
      failed.value = true;
      return;
    }
    rows.value = data.rows || [];
    total.value = Number(data.total ?? 0);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadProjectNames() {
  try {
    const data = await pmProjectApi.my();
    if (data) {
      const map: Record<string, string> = {};
      data.forEach(p => {
        map[String(p.id)] = p.name;
      });
      projectNames.value = map;
    }
  } catch {
    // 项目名仅展示用途，失败时列显示占位符
  }
}

function onFilterChange() {
  page.value = 1;
  load();
}

function openTask(row: PmTask) {
  router.push(`/pm/projects/detail/${row.projectId}?tab=tasks`);
}

const columns = computed<DataTableColumns<PmTask>>(() => [
  {
    title: '任务',
    key: 'title',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', { class: 'cell-main' }, [
        h('strong', null, row.title),
        h('span', null, row.taskCode || `#${row.taskNo ?? row.id}`)
      ])
  },
  {
    title: '所属项目',
    key: 'projectId',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: row => projectNames.value[String(row.projectId)] || '—'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(PmStatusTag, {
        category: row.statusCategory,
        name: TASK_CATEGORY_LABEL[row.statusCategory || ''] || row.status
      })
  },
  {
    title: '优先级',
    key: 'priority',
    width: 84,
    render: row => h(PmPriorityTag, { priority: row.priority })
  },
  {
    title: '截止日期',
    key: 'plannedEnd',
    width: 120,
    render: row => {
      const end = row.plannedEnd || '';
      const overdue = Boolean(end) && end < today && row.statusCategory !== 'done' && row.statusCategory !== 'closed';
      return h('span', { class: overdue ? 'cell-overdue' : undefined }, end || '—');
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 80,
    render: row => `${Number(row.progress ?? 0)}%`
  }
]);

const pagination = computed(() => ({
  page: page.value,
  pageSize,
  itemCount: total.value,
  showSizePicker: false,
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 条`
}));

function onPageChange(p: number) {
  page.value = p;
  load();
}

onMounted(() => {
  load();
  loadProjectNames();
});
</script>

<template>
  <div class="tasks-tab">
    <div class="filter-bar">
      <NSelect
        v-model:value="statusFilter"
        :options="statusOptions"
        placeholder="全部状态"
        clearable
        size="small"
        class="status-select"
        @update:value="onFilterChange"
      />
      <span class="filter-tip">点击行进入项目任务列表处理</span>
    </div>

    <NAlert v-if="failed" type="error" title="任务加载失败">
      <button type="button" class="pv-link" @click="load">重试</button>
    </NAlert>
    <NDataTable
      v-else
      class="pv-table"
      size="small"
      remote
      :bordered="false"
      :loading="loading"
      :columns="columns"
      :data="rows"
      :pagination="pagination"
      :row-props="row => ({ style: 'cursor: pointer', onClick: () => openTask(row) })"
      @update:page="onPageChange"
    >
      <template #empty>
        <NEmpty description="暂无我的任务，去项目里认领任务吧" />
      </template>
    </NDataTable>
  </div>
</template>

<style scoped>
.tasks-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
}
.status-select {
  width: 160px;
}
.filter-tip {
  font-size: 12px;
  color: var(--pv-muted);
}
.tasks-tab :deep(.cell-main) {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tasks-tab :deep(.cell-main strong) {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tasks-tab :deep(.cell-main span) {
  font-size: 12px;
  color: var(--pv-muted);
}
.tasks-tab :deep(.cell-overdue) {
  color: var(--pv-error);
}
</style>
