<script setup lang="ts">
// 20261225-chenweihua：G2-审计档案归档。
// 年度 / 状态 / 关键词筛选；分页；提交归档、验收通过、退回重整理（填写原因）；详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ARCHIVE_STATUS_MAP } from '../demo/ext/finding-report';
import type { ArchiveRecord, ArchiveStatus } from '../demo/ext/finding-report';

defineOptions({ name: 'AuditArchiveList' });

const loading = ref(false);
const err = ref('');
const rows = ref<ArchiveRecord[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const yearOptions = [2025, 2026].map(y => ({ label: `${y} 年`, value: y }));
const statusOptions = Object.entries(ARCHIVE_STATUS_MAP).map(([value, label]) => ({ label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(s: ArchiveStatus): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (s === 'ACCEPTED') return 'success';
  if (s === 'SUBMITTED') return 'info';
  if (s === 'RETURNED') return 'warning';
  if (s === 'ORGANIZING') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await findingReportApi.archive.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 业务动作 ----------------

async function submit(row: ArchiveRecord): Promise<void> {
  try {
    await findingReportApi.archive.submit(row.id);
    toastOk('已提交归档验收');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function accept(row: ArchiveRecord): Promise<void> {
  try {
    await findingReportApi.archive.accept(row.id, row.qualityScore || 90);
    toastOk('验收通过');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const returnModal = reactive({ show: false, id: '', reason: '' });

function openReturn(row: ArchiveRecord): void {
  returnModal.id = row.id;
  returnModal.reason = '';
  returnModal.show = true;
}

async function submitReturn(): void {
  try {
    await findingReportApi.archive.return(returnModal.id, returnModal.reason);
    toastOk('已退回重整理');
    returnModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ArchiveRecord | null });

async function openDetail(row: ArchiveRecord): Promise<void> {
  try {
    detail.item = await findingReportApi.archive.get(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '档案编号', key: 'id', width: 130, render: (row: ArchiveRecord) => h('span', { class: 'mono' }, row.id) },
  {
    title: '项目名称',
    key: 'projectName',
    minWidth: 180,
    render: (row: ArchiveRecord) =>
      h('div', [
        h('button', { class: 'link', onClick: () => openDetail(row) }, () => row.projectName),
        h('div', { class: 'sub-text' }, row.projectId)
      ])
  },
  { title: '年度', key: 'year', width: 90 },
  { title: '保管期限', key: 'retention', width: 90 },
  {
    title: '册数',
    key: 'volumes',
    width: 80,
    render: (row: ArchiveRecord) => h('span', { class: 'num' }, row.volumes)
  },
  {
    title: '电子文件',
    key: 'fileCount',
    width: 90,
    render: (row: ArchiveRecord) => h('span', { class: 'num' }, row.fileCount)
  },
  { title: '归档人', key: 'archiver', width: 100, render: (row: ArchiveRecord) => row.archiver || '-' },
  { title: '归档日期', key: 'archiveDate', width: 100, render: (row: ArchiveRecord) => row.archiveDate || '-' },
  {
    title: '质检得分',
    key: 'qualityScore',
    width: 90,
    render: (row: ArchiveRecord) => h('span', { class: 'num' }, row.qualityScore || '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: ArchiveRecord) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => ARCHIVE_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (row: ArchiveRecord) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        h(
          NButton,
          {
            text: true,
            type: 'warning',
            size: 'tiny',
            disabled: row.status !== 'ORGANIZING' && row.status !== 'RETURNED' && row.status !== 'PENDING',
            onClick: () => submit(row)
          },
          () => '提交归档'
        ),
        h(
          NButton,
          {
            text: true,
            type: 'success',
            size: 'tiny',
            disabled: row.status !== 'SUBMITTED',
            onClick: () => accept(row)
          },
          () => '验收通过'
        ),
        h(
          NButton,
          {
            text: true,
            type: 'error',
            size: 'tiny',
            disabled: row.status !== 'SUBMITTED',
            onClick: () => openReturn(row)
          },
          () => '退回'
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="审计档案归档" desc="审计项目卷宗归档：案卷册数、电子文件、保管期限、质检得分与验收流转状态">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="归档年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="档案编号 / 项目 / 归档人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1240"
          :row-key="(row: ArchiveRecord) => row.id"
        >
          <template #empty>
            <NEmpty description="暂无档案记录" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 退回 -->
    <NDrawer v-model:show="returnModal.show" :width="480" placement="right">
      <NDrawerContent title="退回重整理" closable>
        <div class="f-row span2">
          <label>退回原因</label>
          <NInput
            v-model:value="returnModal.reason"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="说明卷宗缺项、索引不全、文件缺失等事项"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="returnModal.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitReturn">确认退回</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.projectName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ARCHIVE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>归档年度</label>
            {{ detail.item.year }}
          </div>
          <div>
            <label>保管期限</label>
            {{ detail.item.retention }}
          </div>
          <div>
            <label>案卷册数</label>
            {{ detail.item.volumes }}
          </div>
          <div>
            <label>电子文件数</label>
            {{ detail.item.fileCount }}
          </div>
          <div>
            <label>归档人</label>
            {{ detail.item.archiver || '-' }}
          </div>
          <div>
            <label>归档日期</label>
            {{ detail.item.archiveDate || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>质检得分</label>
          <p>{{ detail.item.qualityScore ? `${detail.item.qualityScore} 分` : '待验收' }}</p>
        </div>
        <div class="d-block">
          <label>备注 / 退回原因</label>
          <p>{{ detail.item.note || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.sub-text,
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
</style>
