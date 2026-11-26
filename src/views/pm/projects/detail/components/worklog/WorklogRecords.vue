<script setup lang="ts">
// 20261127-chenweihua：工时记录表——服务端分页+状态筛选；草稿/已驳回可编辑删除提交，
// 已通过只能红冲（负数冲销走审批）；批量提交勾选行。
import { h, reactive, ref } from 'vue';
import { NButton, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmWorklogApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import type { PmTask, PmWorklog } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import WorklogFormModal from './WorklogFormModal.vue';
import {
  WORKLOG_STATUS_OPTIONS,
  canRedFlush,
  taskNameOf,
  workTypeName,
  worklogEditable,
  worklogStatusName,
  worklogStatusTagType
} from './worklogShared';

const props = defineProps<{ projectId: string; tasks: PmTask[]; reloadTasks?: () => void }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmWorklog[]>([]);
const statusFilter = ref<string | null>(null);
const checkedIds = ref<string[]>([]);
const submitting = ref(false);
const modalShow = ref(false);
const editing = ref<PmWorklog | null>(null);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 条`
});

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() =>
    pmWorklogApi.page({
      projectId: props.projectId,
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      status: statusFilter.value || undefined
    })
  );
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data?.rows ?? [];
  pagination.itemCount = Number(res.data?.total ?? 0);
  checkedIds.value = [];
}

function onFilterChange() {
  pagination.page = 1;
  load();
}

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  load();
}

function onCheck(keys: Array<string | number>) {
  checkedIds.value = keys.map(String);
}

function openCreate() {
  editing.value = null;
  modalShow.value = true;
}

function openEdit(row: PmWorklog) {
  editing.value = row;
  modalShow.value = true;
}

async function batchSubmit() {
  if (!checkedIds.value.length) return;
  submitting.value = true;
  const res = await pmSettle(() => pmWorklogApi.submit(checkedIds.value));
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, '提交失败'));
    return;
  }
  message.success('已提交，等待审批');
  emit('changed');
  await load();
}

async function doRemove(row: PmWorklog) {
  const res = await pmSettle(() => pmWorklogApi.remove(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '删除失败'));
    return;
  }
  message.success('工时已删除');
  emit('changed');
  await load();
}

async function doRedFlush(row: PmWorklog) {
  const res = await pmSettle(() => pmWorklogApi.redFlush(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '红冲失败'));
    return;
  }
  message.success('已生成红冲单（负数工时，需审批后回退成本）');
  emit('changed');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板），与 task 簇 taskColumns 同口径
const columns: DataTableColumns<PmWorklog> = [
  { type: 'selection', disabled: row => !worklogEditable(row) },
  { title: '日期', key: 'workDate', width: 108 },
  {
    title: '任务',
    key: 'taskId',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => taskNameOf(props.tasks, row.taskId)
  },
  { title: '人员', key: 'userName', width: 90, render: row => row.userName || '—' },
  {
    title: '小时',
    key: 'hours',
    width: 76,
    render: row =>
      h(
        'span',
        { style: Number(row.hours) < 0 ? 'color: rgb(var(--error-color)); font-weight: 500' : 'font-weight: 500' },
        String(Number(row.hours ?? 0))
      )
  },
  { title: '类型', key: 'workType', width: 76, render: row => workTypeName(row.workType) },
  {
    title: '状态',
    key: 'status',
    width: 128,
    render: row =>
      h(NSpace, { size: 4, align: 'center', wrap: false }, () => [
        h(NTag, { size: 'small', type: worklogStatusTagType(row.status), bordered: false }, () =>
          worklogStatusName(row.status)
        ),
        row.redFlushOf ? h(NTag, { size: 'small', type: 'error', bordered: true }, () => '红冲') : null,
        row.status === 'rejected' && row.rejectReason
          ? h('span', { style: 'font-size: 12px; color: var(--text-3)', title: row.rejectReason }, '有驳回理由')
          : null
      ])
  },
  { title: '备注', key: 'remark', minWidth: 140, ellipsis: { tooltip: true }, render: row => row.remark || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 176,
    render: row =>
      h(NSpace, { size: 4, wrap: false }, () => [
        worklogEditable(row)
          ? h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        canRedFlush(row)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => doRedFlush(row) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'warning' }, () => '红冲'),
                default: () => '将生成一条负数工时冲销单（走审批），通过后回退项目实际成本，确认红冲？'
              }
            )
          : null,
        worklogEditable(row)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => doRemove(row) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
                default: () => '删除后不可恢复，确认删除该工时记录？'
              }
            )
          : null
      ])
  }
];

defineExpose({ load });
load();
</script>

<template>
  <div class="wl-records">
    <div class="toolbar">
      <NSelect
        v-model:value="statusFilter"
        :options="WORKLOG_STATUS_OPTIONS"
        placeholder="全部状态"
        clearable
        class="status-select"
        @update:value="onFilterChange"
      />
      <NButton size="small" :disabled="!checkedIds.length" :loading="submitting" @click="batchSubmit">
        批量提交{{ checkedIds.length ? `（${checkedIds.length}）` : '' }}
      </NButton>
      <span class="toolbar-hint">草稿/已驳回可编辑删除；已通过仅可红冲</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
      <NButton size="small" type="primary" @click="openCreate">
        <template #icon>
          <NIcon><AddOutline /></NIcon>
        </template>
        记工时
      </NButton>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="工时记录加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && rows.length === 0" description="暂无工时记录，记录任务投入从这里开始">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">记工时</NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          remote
          :columns="columns"
          :data="rows"
          :pagination="pagination"
          :bordered="false"
          :scroll-x="1080"
          size="small"
          :row-key="(r: PmWorklog) => String(r.id)"
          :checked-row-keys="checkedIds"
          @update:checked-row-keys="onCheck"
          @update:page="onPageChange"
          @update:page-size="onPageSizeChange"
        />
      </div>
    </NSpin>

    <WorklogFormModal
      v-model:show="modalShow"
      :project-id="projectId"
      :tasks="tasks"
      :worklog="editing"
      :reload-tasks="reloadTasks"
      @saved="
        () => {
          emit('changed');
          load();
        }
      "
    />
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.status-select {
  width: 140px;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.table-body {
  min-height: 200px;
}
</style>
