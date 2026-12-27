<script setup lang="ts">
// 20261225-chenweihua：FE-W13-08 迎检管理。
// 检查任务列表筛选（检查方 / 状态 / 关键词）+ 资料清单（责任人 / 状态 / 到期）+ 问题清单与整改进度条；详情抽屉。
// 数据出口：specialItInvApi.inspection。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  INSPECTOR_MAP,
  INSPECTOR_OPTIONS,
  INSP_STATUS_MAP,
  INSP_STATUS_OPTIONS,
  type InspInspector,
  type InspStatus,
  type InspectionTask
} from '../demo/ext/special-it-inv';

defineOptions({ name: 'AuditSpecialInspection' });

const loading = ref(false);
const err = ref('');
const rows = ref<InspectionTask[]>([]);

const query = reactive({
  inspector: null as InspInspector | null,
  status: null as InspStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.inspector && i.inspector !== query.inspector) return false;
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.theme, i.code, i.owner].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  ongoing: rows.value.filter(i => i.status === 'ONGOING').length,
  issues: rows.value.reduce((s, i) => s + i.issueCount, 0),
  avgProgress: rows.value.length
    ? Math.round(rows.value.reduce((s, i) => s + i.remediationProgress, 0) / rows.value.length)
    : 0
}));

function statusTagType(status: InspStatus): 'default' | 'info' | 'warning' | 'success' {
  if (status === 'ONGOING') return 'info';
  if (status === 'PREPARING') return 'warning';
  if (status === 'CLOSED') return 'success';
  return 'default';
}

function docTagType(status: 'READY' | 'PENDING' | 'OVERDUE'): 'success' | 'warning' | 'error' {
  if (status === 'READY') return 'success';
  if (status === 'PENDING') return 'warning';
  return 'error';
}

function docStatusText(status: 'READY' | 'PENDING' | 'OVERDUE'): string {
  if (status === 'READY') return '就绪';
  if (status === 'PENDING') return '待准备';
  return '已逾期';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialItInvApi.inspection.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.inspector = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as InspectionTask | null });

async function openDetail(item: InspectionTask): Promise<void> {
  try {
    detail.item = await specialItInvApi.inspection.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const inspectionColumns = [
  {
    title: '检查主题 / 检查方',
    key: 'theme',
    minWidth: 200,
    render: (r: InspectionTask) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.theme),
        h('div', { class: 'sub-text' }, `${INSPECTOR_MAP[r.inspector]} · ${r.code}`)
      ])
  },
  {
    title: '检查时间',
    key: 'dateRange',
    width: 180,
    render: (r: InspectionTask) => h('span', { class: 'nowrap' }, `${r.startDate} ~ ${r.endDate}`)
  },
  {
    title: '资料清单',
    key: 'docs',
    width: 90,
    render: (r: InspectionTask) => h('span', { class: 'nowrap num' }, `${r.docs.length} 项`)
  },
  {
    title: '问题数',
    key: 'issueCount',
    width: 80,
    render: (r: InspectionTask) => h('span', { class: 'nowrap num' }, String(r.issueCount))
  },
  {
    title: '整改进度',
    key: 'remediationProgress',
    width: 150,
    render: (r: InspectionTask) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [
          h('div', { class: 'bar-fill', style: { width: `${r.remediationProgress}%` } })
        ]),
        h('span', { class: 'score-num' }, `${r.remediationProgress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: InspectionTask) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => INSP_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: InspectionTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ])
  }
];
</script>

<template>
  <AuditPage title="迎检管理" desc="外部检查任务对接、资料归集、问题导入与整改进度跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.inspector"
          size="small"
          placeholder="检查方"
          clearable
          :options="INSPECTOR_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="任务状态"
          clearable
          :options="INSP_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="检查主题 / 编号"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">检查任务</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.ongoing }}</span>
        <span class="kpi-label">迎检中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.issues }}</span>
        <span class="kpi-label">检查问题</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.avgProgress }}%</span>
        <span class="kpi-label">平均整改进度</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="inspectionColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: InspectionTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无检查任务" size="small" />
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.theme }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ INSP_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>检查方 {{ INSPECTOR_MAP[detail.item.inspector] }}</span>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>检查时间</label>
            {{ detail.item.startDate }} ~ {{ detail.item.endDate }}
          </div>
          <div>
            <label>问题数</label>
            {{ detail.item.issueCount }} 项
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.owner }}
          </div>
        </div>

        <div class="d-block">
          <label>整改进度</label>
          <div class="bar-track bar-lg">
            <div class="bar-fill" :style="{ width: `${detail.item.remediationProgress}%` }" />
          </div>
        </div>

        <div class="d-block">
          <label>资料清单</label>
          <div v-for="doc in detail.item.docs" :key="doc.name" class="doc-row">
            <div class="doc-main">
              <span class="doc-name">{{ doc.name }}</span>
              <span class="doc-owner">责任人 {{ doc.owner }}</span>
            </div>
            <div class="doc-side">
              <span class="doc-due">到期 {{ doc.dueDate }}</span>
              <NTag size="small" :bordered="false" :type="docTagType(doc.status)">{{ docStatusText(doc.status) }}</NTag>
            </div>
          </div>
          <NEmpty v-if="!detail.item.docs.length" description="暂无资料清单" size="small" />
        </div>

        <div class="d-block">
          <label>备注说明</label>
          <p>{{ detail.item.note }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.score-line) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  min-width: 60px;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.score-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-lg {
  height: 8px;
  margin: 8px 0;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
.doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.doc-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.doc-name {
  font-size: 12px;
  color: var(--pv-text);
}
.doc-owner {
  font-size: 11px;
  color: var(--pv-muted);
}
.doc-side {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.doc-due {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
</style>
