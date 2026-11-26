<script setup lang="ts">
// 20261127-chenweihua：问题 tab——问题日志表（服务端分页/状态优先级筛选），
// 超目标日且未解决的行标红；riskId 存在时给「关联风险」跳转（双向关联的问题侧入口）。
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NPopconfirm, NSpace, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmIssueApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import PmPriorityTag from '@/views/pm/components/PmPriorityTag.vue';
import type { PmIssue } from '@/types/api/pm';
import { pmSettle } from '../../components/pm-data';
import IssueFormModal from '../components/risk/IssueFormModal.vue';
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  ISSUE_TYPE_OPTIONS,
  cnOf,
  isIssueOverdue,
  issueStatusTagType
} from '../components/risk/riskShared';

const props = defineProps<{ projectId: string }>();
const message = useMessage();
const dialog = useDialog();
const router = useRouter();

const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmIssue[]>([]);
const statusFilter = ref<string | null>(null);
const priorityFilter = ref<string | null>(null);
const modalShow = ref(false);
const editing = ref<PmIssue | null>(null);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 项`
});

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() =>
    pmIssueApi.page({
      projectId: props.projectId,
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      status: statusFilter.value || undefined,
      priority: priorityFilter.value || undefined
    })
  );
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data?.rows ?? [];
  pagination.itemCount = Number(res.data?.total ?? 0);
}

function reloadFromFirst() {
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

function openCreate() {
  editing.value = null;
  modalShow.value = true;
}

function openEdit(row: PmIssue) {
  editing.value = row;
  modalShow.value = true;
}

function goRisks() {
  router.push(`/pm/projects/detail/${props.projectId}?tab=risks`);
}

function confirmEscalate(row: PmIssue) {
  dialog.warning({
    title: '升级问题',
    content: `将按升级路径通知上一层处理问题 ${row.issueCode ?? ''}「${row.title}」，确认升级？`,
    positiveText: '确认升级',
    negativeText: '取消',
    onPositiveClick: async () => {
      const res = await pmSettle(() => pmIssueApi.escalate(String(row.id)));
      if (!res.ok) {
        message.error(requestErrorText(res.error, '升级失败'));
        return;
      }
      message.success('已升级，将按升级路径通知上一层');
      await load();
    }
  });
}

async function doRemove(row: PmIssue) {
  const res = await pmSettle(() => pmIssueApi.remove(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '删除失败'));
    return;
  }
  message.success('问题已删除');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板），与 task 簇 taskColumns 同口径
const columns: DataTableColumns<PmIssue> = [
  { title: '编号', key: 'issueCode', width: 88 },
  { title: '标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '类型', key: 'issueType', width: 100, render: r => cnOf(ISSUE_TYPE_OPTIONS, r.issueType) },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: r => h(PmPriorityTag, { priority: r.priority })
  },
  { title: '提出人', key: 'reporterName', width: 90, render: r => r.reporterName || '—' },
  { title: '责任人', key: 'ownerName', width: 90, render: r => r.ownerName || '—' },
  {
    title: '目标解决日',
    key: 'targetDate',
    width: 116,
    render: r => h('span', { class: isIssueOverdue(r) ? 'issue-overdue-date' : '' }, r.targetDate || '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r =>
      h(NTag, { size: 'small', bordered: false, type: issueStatusTagType(r.status) }, () =>
        cnOf(ISSUE_STATUS_OPTIONS, r.status)
      )
  },
  {
    title: '关联风险',
    key: 'riskId',
    width: 96,
    render: r =>
      r.riskId
        ? h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: goRisks }, () => '查看风险')
        : '—'
  },
  {
    title: '操作',
    key: 'actions',
    width: 176,
    fixed: 'right',
    render: r =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(r) }, () => '编辑'),
        r.status === 'open' || r.status === 'in_progress'
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'warning', onClick: () => confirmEscalate(r) },
              () => '升级'
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => doRemove(r) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '确认删除该问题？'
          }
        )
      ])
  }
];

function rowClassName(row: PmIssue): string {
  return isIssueOverdue(row) ? 'issue-overdue-row' : '';
}

onMounted(() => {
  load();
});
</script>

<template>
  <div class="issues-tab pv-panel">
    <div class="toolbar">
      <NSelect
        v-model:value="statusFilter"
        :options="ISSUE_STATUS_OPTIONS"
        placeholder="全部状态"
        clearable
        class="filter-select"
        @update:value="reloadFromFirst"
      />
      <NSelect
        v-model:value="priorityFilter"
        :options="ISSUE_PRIORITY_OPTIONS"
        placeholder="全部优先级"
        clearable
        class="filter-select"
        @update:value="reloadFromFirst"
      />
      <span class="toolbar-hint">超目标日未解决的问题整行标红</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
      <NButton size="small" type="primary" @click="openCreate">登记问题</NButton>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="问题日志加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && rows.length === 0" description="暂无问题记录，执行中发现的障碍登记到这里">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">登记问题</NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          remote
          :columns="columns"
          :data="rows"
          :pagination="pagination"
          :bordered="false"
          :scroll-x="1200"
          size="small"
          :row-key="(r: PmIssue) => String(r.id)"
          :row-class-name="rowClassName"
          @update:page="onPageChange"
          @update:page-size="onPageSizeChange"
        />
      </div>
    </NSpin>

    <IssueFormModal v-model:show="modalShow" :project-id="projectId" :issue="editing" @saved="load" />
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
.filter-select {
  width: 160px;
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
.issues-tab :deep(.issue-overdue-date) {
  color: rgb(var(--error-color));
  font-weight: 600;
}
.issues-tab :deep(.issue-overdue-row .n-data-table-td) {
  background: rgb(var(--error-color) / 0.05);
}
.issues-tab :deep(.n-data-table .n-data-table-td) {
  padding-top: 12px;
  padding-bottom: 12px;
}
</style>
