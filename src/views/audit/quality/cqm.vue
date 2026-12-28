<script setup lang="ts">
// 20261225-chenweihua：FE-W21-03 质量控制手册：章节目录 + 条文内容区 + 版本信息 + 复核记录筛选分页 + 详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import GapBCrudModal from '../components/gap/gapB-CrudModal.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField, gapBToast } from '../components/gap/gapB-kit';
import { qmsCoreApi } from '../api/qms-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import { CQM_REVIEW_STATUS_MAP, CQM_REVIEW_STATUS_OPTIONS } from '../demo/ext/qms-core';
import type { QmsCqmManual, QmsCqmReview } from '../demo/ext/qms-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQmsCqm' });

const loading = ref(false);
const err = ref('');
const manuals = ref<QmsCqmManual[]>([]);
const selected = ref<QmsCqmManual | null>(null);
const activeChapter = ref(0);
const reviews = ref<QmsCqmReview[]>([]);
const total = ref(0);
const detail = ref<QmsCqmReview | null>(null);

const query = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => `共 ${total.value} 条`);
const manualOptions = computed(() => manuals.value.map(m => ({ label: `${m.title}（${m.version}）`, value: m.id })));

function reviewStatusType(s: QmsCqmReview['status']): 'success' | 'error' | 'warning' {
  if (s === 'PASS') return 'success';
  if (s === 'NEEDS_FIX') return 'error';
  return 'warning';
}

const reviewColumns = [
  { title: '编号', key: 'code', width: 120, render: (row: QmsCqmReview) => h('span', { class: 'mono' }, row.code) },
  { title: '手册版本', key: 'manualTitle', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '复核人',
    key: 'reviewer',
    width: 100,
    render: (row: QmsCqmReview) => h('span', { class: 'nowrap' }, row.reviewer)
  },
  {
    title: '复核日期',
    key: 'reviewDate',
    width: 110,
    render: (row: QmsCqmReview) => h('span', { class: 'nowrap' }, row.reviewDate)
  },
  {
    title: '问题数',
    key: 'problemCount',
    width: 80,
    render: (row: QmsCqmReview) => h('span', { class: 'num' }, String(row.problemCount))
  },
  {
    title: '结论',
    key: 'status',
    width: 90,
    render: (row: QmsCqmReview) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: reviewStatusType(row.status) },
        () => CQM_REVIEW_STATUS_MAP[row.status]
      )
  },
  { title: '复核摘要', key: 'summary', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 176,
    render: (row: QmsCqmReview) =>
      h('div', { class: 'gapb-row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => gapBOpenEdit(row) }, () => '编辑'),
        h(GapBConfirmButton, {
          text: '删除',
          size: 'tiny',
          title: `确认删除复核记录「${row.code}」？删除仅作用于当前页面内存态，刷新后复位。`,
          onConfirm: () => gapBDelete(row)
        })
      ])
  }
];

async function loadManuals(): Promise<void> {
  manuals.value = await qmsCoreApi.cqm.manuals();
  if (!selected.value && manuals.value.length) {
    selected.value = await qmsCoreApi.cqm.get(manuals.value[0].id);
  }
}

async function loadReviews(): Promise<void> {
  const page = await qmsCoreApi.cqm.reviews({
    keyword: query.keyword,
    status: query.status,
    manualId: selected.value?.id,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  reviews.value = page.rows;
  total.value = page.total;
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await loadManuals();
    await loadReviews();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  loadReviews();
}

async function switchManual(id: string): Promise<void> {
  if (!id) return;
  selected.value = await qmsCoreApi.cqm.get(id);
  activeChapter.value = 0;
  query.pageNum = 1;
  await loadReviews();
}

async function openDetail(row: QmsCqmReview): Promise<void> {
  try {
    detail.value = await qmsCoreApi.cqm.reviewGet(row.id);
  } catch (e) {
    toastError(e);
  }
}

const detailShow = computed({
  get: () => Boolean(detail.value),
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  ownerName: '负责人',
  owner: '责任部门',
  description: '描述',
  level: '等级',
  type: '类型',
  version: '版本',
  reviewer: '复核人',
  reviewAt: '复核时间',
  conclusion: '复核结论',
  opinion: '复核意见',
  manualName: '手册名称',
  chapter: '章节',
  result: '结果'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const data = await qmsCoreApi.cqm.reviews({ ...query, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '质量控制手册评审',
      title: '质量控制手册评审记录',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

function exportDetail(): void {
  if (!detail.value) return;
  exportRowsAuto({
    fileBase: `CQM评审-${detail.value.code}`,
    title: '质量控制手册复核记录',
    rows: [detail.value] as unknown as Record<string, unknown>[],
    titleMap: C11_TITLE_MAP
  });
  toastOk('已导出当前复核记录（CSV）');
}

// ---------------- B 批：复核记录内存态编辑 / 删除（刷新复位） ----------------

const gapBEditShow = ref(false);
const gapBEditing = ref<QmsCqmReview | null>(null);
const gapBForm = ref<Record<string, unknown>>({});
const gapBFields: GapBField[] = [
  { key: 'code', label: '记录编号', required: true, placeholder: '请输入编号' },
  { key: 'reviewer', label: '复核人', required: true, placeholder: '请输入复核人' },
  { key: 'reviewDate', label: '复核日期', placeholder: 'YYYY-MM-DD' },
  { key: 'problemCount', label: '问题数', type: 'number', min: 0, max: 9999 },
  { key: 'status', label: '复核结论', type: 'select', options: CQM_REVIEW_STATUS_OPTIONS },
  { key: 'manualTitle', label: '手册版本', placeholder: '手册版本名称' },
  { key: 'summary', label: '复核摘要', type: 'textarea', span: 2 },
  { key: 'conclusion', label: '复核意见', type: 'textarea', span: 2 }
];

function gapBOpenEdit(row: QmsCqmReview): void {
  gapBEditing.value = row;
  gapBForm.value = {
    code: row.code,
    reviewer: row.reviewer,
    reviewDate: row.reviewDate,
    problemCount: row.problemCount,
    status: row.status,
    manualTitle: row.manualTitle,
    summary: row.summary,
    conclusion: row.conclusion
  };
  gapBEditShow.value = true;
}

function gapBSubmitEdit(values: Record<string, unknown>): void {
  const row = gapBEditing.value;
  if (!row) return;
  row.code = String(values.code ?? '');
  row.reviewer = String(values.reviewer ?? '');
  row.reviewDate = String(values.reviewDate ?? '');
  row.problemCount = Number(values.problemCount ?? 0) || 0;
  row.status = String(values.status ?? row.status) as QmsCqmReview['status'];
  row.manualTitle = String(values.manualTitle ?? '');
  row.summary = String(values.summary ?? '');
  row.conclusion = String(values.conclusion ?? '');
  if (detail.value?.id === row.id) detail.value = { ...detail.value, ...row };
  gapBEditShow.value = false;
  gapBToast('复核记录已更新');
}

function gapBDelete(row: QmsCqmReview): void {
  const idx = reviews.value.findIndex(r => r.id === row.id);
  if (idx >= 0) reviews.value.splice(idx, 1);
  total.value = Math.max(0, total.value - 1);
  if (detail.value?.id === row.id) detail.value = null;
  gapBToast('复核记录已删除');
}

onMounted(loadAll);
</script>

<template>
  <AuditPage title="质量控制手册" desc="质量控制手册章节条文、版本信息与复核记录跟踪">
    <PageAiAdvice page-key="quality/cqm" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          :value="selected?.id"
          size="small"
          placeholder="选择手册版本"
          :options="manualOptions"
          class="manual-select"
          @update:value="switchManual"
        />
      </AuditFilterBar>
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="复核人 / 手册 / 摘要"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="复核结论"
          clearable
          :options="CQM_REVIEW_STATUS_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard
        :title="selected ? selected.title : '质量控制手册'"
        :extra="selected ? `${selected.code} · ${selected.version} · ${selected.effectiveDate} 生效` : ''"
      >
        <div v-if="selected" class="manual-body">
          <div class="manual-nav">
            <button
              v-for="(ch, i) in selected.chapters"
              :key="ch.id"
              class="nav-item"
              :class="{ on: i === activeChapter }"
              @click="activeChapter = i"
            >
              {{ ch.title }}
            </button>
            <div class="manual-meta">
              <div>
                <label>归口部门</label>
                {{ selected.owner }}
              </div>
              <div>
                <label>版本状态</label>
                {{ selected.status === 'PUBLISHED' ? '已发布' : '草稿' }}
              </div>
            </div>
          </div>
          <div class="manual-text">
            <div v-if="selected.chapters[activeChapter]" class="chapter-block">
              <div class="chapter-title">{{ selected.chapters[activeChapter].title }}</div>
              <div v-for="clause in selected.chapters[activeChapter].clauses" :key="clause.id" class="clause">
                <div class="clause-title">{{ clause.title }}</div>
                <p>{{ clause.text }}</p>
              </div>
            </div>
            <NEmpty v-else description="暂无章节条文" size="small" />
          </div>
        </div>
        <NEmpty v-else description="暂无手册" size="small" />
      </PanelCard>

      <PanelCard title="复核记录" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="reviewColumns"
          :data="reviews"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QmsCqmReview) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无复核记录" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadReviews())">
            上一页
          </NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadReviews())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.code" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="reviewStatusType(detail.status)">
            {{ CQM_REVIEW_STATUS_MAP[detail.status] }}
          </NTag>
          <span>问题数：{{ detail.problemCount }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>手册版本</label>
            {{ detail.manualTitle }}
          </div>
          <div>
            <label>复核人</label>
            {{ detail.reviewer }}
          </div>
          <div>
            <label>复核日期</label>
            {{ detail.reviewDate }}
          </div>
        </div>
        <div class="d-block">
          <label>复核摘要</label>
          <p>{{ detail.summary }}</p>
        </div>
        <div class="d-block">
          <label>复核意见</label>
          <p>{{ detail.conclusion }}</p>
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" type="primary" @click="exportDetail">导出本条</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- B 批：编辑复核记录（内存态） -->
    <GapBCrudModal
      v-model:show="gapBEditShow"
      title="编辑复核记录（演示）"
      :fields="gapBFields"
      :initial="gapBForm"
      submit-text="保存修改"
      @submit="gapBSubmitEdit"
    />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.manual-select {
  width: 320px;
}
.filter-input {
  width: 220px;
}
.filter-select {
  width: 130px;
}
.manual-body {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 16px;
  min-width: 0;
}
@media (max-width: 1280px) {
  .manual-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
.manual-nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.nav-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.nav-item.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-text);
}
.manual-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text);
}
.manual-meta label {
  display: block;
  color: var(--pv-muted);
  margin-bottom: 2px;
}
.manual-text {
  min-width: 0;
}
.chapter-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
}
.clause {
  margin-bottom: 12px;
}
.clause-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.clause p {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ops) {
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
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
}
.gapb-row-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
