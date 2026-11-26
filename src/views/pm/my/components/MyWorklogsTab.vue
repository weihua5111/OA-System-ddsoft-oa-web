<script setup lang="ts">
// 20261127-chenweihua：我的工时 —— pmWorklogApi.my 服务端分页 + 状态/日期筛选 + 记工时弹窗。
// 草稿/已驳回可提交（submit）与删除（remove）；已提交/已通过只读（后端同口径）。
import { computed, h, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { pmProjectApi, pmWorklogApi } from '@/service/api/pm';
import type { PmWorklog } from '@/types/api/pm';
import { WORKLOG_STATUS_LABEL, WORK_TYPE_LABEL } from '@/views/pm/index/components/pmData';
import WorklogModal from './WorklogModal.vue';

defineOptions({ name: 'PmMyWorklogsTab' });

const message = useMessage();

const loading = ref(false);
const failed = ref(false);
const rows = ref<PmWorklog[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const statusFilter = ref<string | null>(null);
const dateRange = ref<[string, string] | null>(null);
const projectNames = ref<Record<string, string>>({});
const busyId = ref('');
const modalShow = ref(false);

const statusOptions = Object.entries(WORKLOG_STATUS_LABEL).map(([value, label]) => ({ label, value }));

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await pmWorklogApi.my({
      status: statusFilter.value || undefined,
      dateFrom: dateRange.value?.[0] || undefined,
      dateTo: dateRange.value?.[1] || undefined,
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
    // 项目名仅展示用途
  }
}

function onFilterChange() {
  page.value = 1;
  load();
}

function onPageChange(p: number) {
  page.value = p;
  load();
}

async function submitRow(row: PmWorklog) {
  busyId.value = String(row.id);
  try {
    await pmWorklogApi.submit([String(row.id)]);
    message.success('已提交审批');
    await load();
  } catch {
    // 全局已提示
  } finally {
    busyId.value = '';
  }
}

function removeRow(row: PmWorklog) {
  window.$dialog?.warning({
    title: '删除工时',
    content: `确认删除 ${row.workDate} 的 ${Number(row.hours)}h 工时记录？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      busyId.value = String(row.id);
      try {
        await pmWorklogApi.remove(String(row.id));
        message.success('已删除');
        await load();
      } catch {
        // 全局已提示
      } finally {
        busyId.value = '';
      }
    }
  });
}

function editable(row: PmWorklog): boolean {
  return row.status === 'draft' || row.status === 'rejected';
}

const columns = computed<DataTableColumns<PmWorklog>>(() => [
  { title: '日期', key: 'workDate', width: 110 },
  {
    title: '项目',
    key: 'projectId',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: r => projectNames.value[String(r.projectId)] || '—'
  },
  {
    title: '时长',
    key: 'hours',
    width: 80,
    render: r => h('span', { class: Number(r.hours) < 0 ? 'cell-flush' : undefined }, `${Number(r.hours)}h`)
  },
  { title: '类型', key: 'workType', width: 80, render: r => WORK_TYPE_LABEL[r.workType || ''] || r.workType || '—' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r =>
      h(
        'span',
        { class: `wl-status wl-${r.status || 'draft'}`, title: r.rejectReason || undefined },
        WORKLOG_STATUS_LABEL[r.status || ''] || r.status || '—'
      )
  },
  { title: '说明', key: 'remark', minWidth: 132, ellipsis: { tooltip: true }, render: r => r.remark || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    render: r => {
      if (!editable(r)) return h('span', { class: 'cell-muted' }, '—');
      const busy = busyId.value === String(r.id);
      return h('div', { class: 'cell-actions' }, [
        h('button', { type: 'button', class: 'pv-link', disabled: busy, onClick: () => submitRow(r) }, '提交'),
        h(
          'button',
          { type: 'button', class: 'pv-link pv-link-danger', disabled: busy, onClick: () => removeRow(r) },
          '删除'
        )
      ]);
    }
  }
]);

const pagination = computed(() => ({
  page: page.value,
  pageSize,
  itemCount: total.value,
  showSizePicker: false
}));

onMounted(() => {
  load();
  loadProjectNames();
});
</script>

<template>
  <div class="worklogs-tab">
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
      <NDatePicker
        v-model:formatted-value="dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        size="small"
        clearable
        class="date-range"
        @update:formatted-value="onFilterChange"
      />
      <NButton size="small" type="primary" class="add-btn" @click="modalShow = true">记工时</NButton>
    </div>

    <NAlert v-if="failed" type="error" title="工时记录加载失败">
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
      @update:page="onPageChange"
    >
      <template #empty>
        <NEmpty description="还没有工时记录">
          <template #extra>
            <NButton size="small" @click="modalShow = true">记一笔工时</NButton>
          </template>
        </NEmpty>
      </template>
    </NDataTable>

    <WorklogModal v-model:show="modalShow" @saved="load" />
  </div>
</template>

<style scoped>
.worklogs-tab {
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
  width: 140px;
}
.date-range {
  width: 260px;
}
.add-btn {
  margin-left: auto;
}
.worklogs-tab :deep(.cell-actions) {
  display: flex;
  gap: 12px;
}
.worklogs-tab :deep(.cell-muted) {
  color: var(--pv-faint);
}
.worklogs-tab :deep(.cell-flush) {
  color: var(--pv-error);
}
.worklogs-tab :deep(.wl-approved) {
  color: var(--pv-success);
}
.worklogs-tab :deep(.wl-submitted) {
  color: var(--pv-warning);
}
.worklogs-tab :deep(.wl-rejected) {
  color: var(--pv-error);
}
.worklogs-tab :deep(.wl-draft) {
  color: var(--pv-muted);
}
</style>
