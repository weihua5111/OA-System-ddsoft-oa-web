<script setup lang="ts">
// 20261127-chenweihua：子任务表——添加行后即时 scrollIntoView(auto)+高亮（指引硬规则 9）。
import { h, nextTick, ref, watch } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { pmTaskApi } from '@/service/api/pm';
import PmStatusTag from '@/views/pm/components/PmStatusTag.vue';
import type { PmConfig, PmTask } from '@/types/api/pm';
import { errMsg, statusName } from './taskShared';

const props = defineProps<{ task: PmTask; projectId: string; config: PmConfig | null }>();
const emit = defineEmits<{ (e: 'open', id: string): void; (e: 'changed'): void }>();

const rows = ref<PmTask[]>([]);
const loading = ref(false);
const error = ref('');
const newTitle = ref('');
const adding = ref(false);
const flashId = ref('');
const wrapRef = ref<HTMLElement | null>(null);
let flashTimer: ReturnType<typeof setTimeout> | null = null;

const columns: DataTableColumns<PmTask> = [
  { title: '编号', key: 'taskCode', width: 90, render: row => row.taskCode || `#${row.taskNo ?? ''}` },
  {
    title: '标题',
    key: 'title',
    minWidth: 180,
    render: row =>
      h(NButton, { text: true, type: 'primary', size: 'small', onClick: () => emit('open', row.id) }, () => row.title)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(PmStatusTag, {
        category: row.statusCategory,
        name: statusName(props.config, row.itemType, row.status)
      })
  },
  { title: '负责人', key: 'assigneeName', width: 100, render: row => row.assigneeName || '未指派' },
  { title: '进度', key: 'progress', width: 70, render: row => `${Number(row.progress ?? 0)}%` }
];

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const res = await pmTaskApi.page({
      projectId: props.projectId,
      parentId: props.task.id,
      pageNum: 1,
      pageSize: 200
    });
    rows.value = res?.rows || [];
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.task.id, load, { immediate: true });

async function addRow() {
  const title = newTitle.value.trim();
  if (!title || adding.value) return;
  adding.value = true;
  try {
    const id = await pmTaskApi.create({
      projectId: props.projectId,
      parentId: props.task.id,
      title,
      itemType: 'task'
    });
    newTitle.value = '';
    await load();
    emit('changed');
    // 新行即时滚动可见 + 高亮 2s：让用户确认落点，不用自己在表里找
    flashId.value = String(id);
    await nextTick();
    wrapRef.value?.querySelector('.pm-subtask-flash')?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashId.value = '';
    }, 2000);
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    adding.value = false;
  }
}

function rowClass(row: PmTask) {
  return String(row.id) === flashId.value ? 'pm-subtask-flash' : '';
}
</script>

<template>
  <div ref="wrapRef" class="pm-subtasks">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-subtasks__error">{{ error }}</NAlert>
    <NDataTable
      size="small"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="(row: PmTask) => row.id"
      :row-class-name="rowClass"
      :max-height="320"
    >
      <template #empty><NEmpty size="small" description="暂无子任务" /></template>
    </NDataTable>
    <div class="pm-subtasks__add">
      <NInput v-model:value="newTitle" size="small" placeholder="子任务标题，回车添加" @keyup.enter="addRow" />
      <NButton size="small" type="primary" ghost :loading="adding" :disabled="!newTitle.trim()" @click="addRow">
        添加行
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.pm-subtasks__error {
  margin-bottom: 8px;
}
.pm-subtasks__add {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
/* 高亮行走主题选中底，2s 后由 flashId 清空移除；:deep 穿透到 NDataTable 的 tr */
.pm-subtasks :deep(.pm-subtask-flash td) {
  background: var(--active-bg-color) !important;
  transition: background-color 0.15s;
}
</style>
