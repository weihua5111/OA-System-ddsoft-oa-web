<script setup lang="ts">
/**
 * 模块任务面板（20261130-chenweihua）
 *
 * 任务与模块的关系：
 * - 所有任务（CRM / 项目 / 合同 / 任务中心原生）都落在 collab_task 总表，
 *   /collab-task/workbench 是统一的管理中心；
 * - 任务带 biz_type + biz_id 指向关联模块；客户 / 项目 / 合同等模块的任务面板
 *   用同一张总表按 biz_type + biz_id 取数，因此无论任务在哪里新建，
 *   只要关联了本模块，就能在本模块的任务区看到。
 *
 * 本组件是各模块共用的「关联任务」展示区。模块已有自己的原生任务列表时，
 * 传 exclude-source 排除同源任务，避免 CRM 任务在客户详情里出现两次、项目任务在项目详情里出现两次。
 */
import { h, onMounted, ref, watch } from 'vue';
import { NAlert, NButton, NDataTable, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchTaskPage } from '@/service/api/collab-task';
import type { Task } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskFormDrawer from './TaskFormDrawer.vue';

const props = withDefaults(
  defineProps<{
    /** 关联业务类型：customer / project / contract / lead / opportunity / order ... */
    bizType: string;
    /** 关联业务 ID（客户 ID / 项目 ID / 合同 ID） */
    bizId: string;
    /** 关联业务名称，新建任务时预填 */
    bizName?: string;
    /** 面板标题 */
    title?: string;
    /** 排除同源任务（模块已有原生任务列表时用） */
    excludeSource?: string;
    /** 排除指定任务 id（任务详情页展示「相关任务」时把自己排除掉） */
    excludeId?: string;
    showCreate?: boolean;
  }>(),
  { title: '关联任务', bizName: '', excludeSource: '', excludeId: '', showCreate: true }
);

const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const rows = ref<Task[]>([]);
const total = ref(0);
const loading = ref(false);
const loadError = ref('');
const drawerShow = ref(false);
const editingTask = ref<Task | null>(null);
const PAGE_SIZE = 50;

const SOURCE_LABEL: Record<string, string> = {
  CRM: 'CRM',
  PM: '项目',
  COLLAB: '任务中心'
};

async function load(): Promise<void> {
  if (!props.bizId) return;
  loading.value = true;
  loadError.value = '';
  try {
    const res = await fetchTaskPage({ bizType: props.bizType, bizId: props.bizId, page: 1, pageSize: PAGE_SIZE });
    const all = res.data?.list || [];
    // 20261206-chenweihua：excludeId 用于任务详情页的「相关任务」，把自己从列表里去掉
    const visible = all.filter(
      t =>
        String(t.id) !== String(props.excludeId || '') &&
        (!props.excludeSource || (t.source || 'COLLAB') !== props.excludeSource)
    );
    rows.value = visible;
    // 被排除的条数要从总数里扣掉，否则会出现「共 N 条但只显示 N-1 条」的错觉
    total.value = Math.max(0, (res.data?.total ?? all.length) - (all.length - visible.length));
  } catch (e: any) {
    // 保留旧数据，查询失败不能伪装成「没有关联任务」
    loadError.value = e?.message || '加载失败';
  } finally {
    loading.value = false;
  }
}

/** 打开任务：外部来源回跳原系统，任务中心原生任务在本页表单里编辑 */
function openTask(row: Task): void {
  if (row.source && row.sourceUrl) {
    window.open(row.sourceUrl, '_blank');
    return;
  }
  editingTask.value = row;
  drawerShow.value = true;
}

/** 在任务中心查看：按业务类型 + ID 预筛选，来源预筛由 workbench 自己解析 */
function openWorkbench(): void {
  const url = `/collab-task/workbench?bizType=${encodeURIComponent(props.bizType)}&bizId=${encodeURIComponent(
    props.bizId
  )}`;
  window.open(url, '_blank');
}

const columns: DataTableColumns<Task> = [
  {
    title: '任务标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row =>
      h(NButton, { quaternary: true, size: 'small', onClick: () => openTask(row) }, { default: () => row.title })
  },
  {
    title: '负责人',
    key: 'assigneeName',
    width: 110,
    render: row => row.assigneeName || '—'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(
        NTag,
        { size: 'small', bordered: false },
        { default: () => TASK_STATUS_LABEL[row.status] || row.sourceStatus || '—' }
      )
  },
  {
    title: '截止',
    key: 'dueDate',
    width: 160,
    render: row => row.planEnd || '—'
  },
  {
    title: '来源',
    key: 'source',
    width: 100,
    render: row =>
      h(
        NTag,
        { size: 'small', bordered: false, type: row.source ? 'info' : 'default' },
        { default: () => SOURCE_LABEL[row.source || 'COLLAB'] || row.source || '任务中心' }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row =>
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openTask(row) },
        { default: () => (row.source && row.sourceUrl ? '回跳来源' : '编辑') }
      )
  }
];

function openCreate(): void {
  editingTask.value = null;
  drawerShow.value = true;
}

function onSaved(): void {
  message.success('任务已保存');
  load();
  emit('changed');
}

watch(
  () => [props.bizId, props.bizType],
  () => {
    rows.value = [];
    load();
  }
);

onMounted(load);

/** 20261206-chenweihua：宿主页用同一个新建任务表单时，保存后调用本方法刷新关联任务列表 */
defineExpose({ reload: load });
</script>

<template>
  <div class="related-task-panel">
    <div class="related-task-panel__head">
      <div class="related-task-panel__title">
        {{ title }}
        <span v-if="total" class="related-task-panel__count">{{ rows.length }}</span>
      </div>
      <NSpace :size="8">
        <NButton size="tiny" quaternary @click="load">刷新</NButton>
        <NButton size="tiny" quaternary @click="openWorkbench">在任务中心查看</NButton>
        <NButton v-if="showCreate" size="tiny" type="primary" @click="openCreate">新建任务</NButton>
      </NSpace>
    </div>

    <NAlert v-if="loadError" type="error" :bordered="false" class="related-task-panel__error">
      {{ loadError }}
      <NButton size="tiny" type="primary" ghost @click="load">重试</NButton>
    </NAlert>

    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :bordered="false"
      size="small"
      :scroll-x="860"
      :max-height="260"
    >
      <template #empty>
        <div class="related-task-panel__empty">暂无关联任务，关联本对象后任务会自动出现在这里</div>
      </template>
    </NDataTable>

    <div v-if="total > rows.length" class="related-task-panel__more">
      共 {{ total }} 条，仅显示前 {{ rows.length }} 条，
      <NButton quaternary size="tiny" type="primary" @click="openWorkbench">查看全部</NButton>
    </div>

    <TaskFormDrawer
      v-model:show="drawerShow"
      :task="editingTask"
      :preset-biz="editingTask ? null : { type: bizType, id: bizId, name: bizName }"
      @saved="onSaved"
    />
  </div>
</template>

<style scoped>
.related-task-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.related-task-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.related-task-panel__title {
  font-size: 14px;
  font-weight: 600;
}
.related-task-panel__count {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  opacity: 0.65;
}
.related-task-panel__error,
.related-task-panel__more {
  font-size: 12px;
}
.related-task-panel__empty {
  padding: 16px 0;
  font-size: 13px;
  opacity: 0.65;
  text-align: center;
}
</style>
