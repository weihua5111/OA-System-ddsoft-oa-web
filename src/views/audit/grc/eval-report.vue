<script setup lang="ts">
// 20261225-chenweihua：FE-W30-07 内控评价报告。
// 报告列表（编号 / 年度 / 报告名 / 编制单位 / 状态；年度 + 状态 + 关键词筛选 + 分页）+
// 详情抽屉（章节树 + 内容摘要 + 缺陷统计）+ 生成报告弹窗 + 提交审核 / 印发操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { EvalReport, EvalStatus } from '../demo/ext/grc-core-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcEvalReport' });

const STATUS_MAP: Record<EvalStatus, string> = {
  DRAFT: '草稿',
  REVIEWING: '审核中',
  ISSUED: '已印发'
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as EvalStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const statusTag = (s: EvalStatus): 'success' | 'warning' | 'default' => {
  if (s === 'ISSUED') return 'success';
  if (s === 'REVIEWING') return 'warning';
  return 'default';
};

const loading = ref(false);
const err = ref('');
const rows = ref<EvalReport[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  status: null as EvalStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});
const yearOptions = ref<Array<{ label: string; value: number }>>([]);

async function loadYearOptions(): Promise<void> {
  try {
    const all = await grcOpsApi.evalReport.page({ pageNum: 1, pageSize: 500 });
    yearOptions.value = [...new Set((all.rows || []).map(r => r.year))]
      .sort((a, b) => b - a)
      .map(y => ({ label: `${y} 年`, value: y }));
  } catch {
    yearOptions.value = [];
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcOpsApi.evalReport.page({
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

onMounted(() => {
  load();
  loadYearOptions();
});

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

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as EvalReport | null });

async function openDetail(item: EvalReport): Promise<void> {
  try {
    detail.item = await grcOpsApi.evalReport.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitReview(): Promise<void> {
  if (!detail.item) return;
  try {
    await grcOpsApi.evalReport.submitReview(detail.item.id);
    toastOk('已提交审核');
    await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function issue(): Promise<void> {
  if (!detail.item) return;
  try {
    await grcOpsApi.evalReport.issue(detail.item.id);
    toastOk('报告已印发');
    await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 生成报告 ----------------

const currentYear = dayjs().year();

const modal = reactive({
  show: false,
  saving: false,
  form: { year: currentYear, name: '', unit: '内控合规部', summary: '' }
});

function openCreate(): void {
  modal.form = { year: dayjs().year(), name: '', unit: '内控合规部', summary: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!Number.isInteger(f.year) || f.year < 2000 || f.year > 2100) {
    toastError('请填写合法的报告年度（2000-2100）');
    return;
  }
  modal.saving = true;
  try {
    await grcOpsApi.evalReport.create({ ...f, year: f.year });
    toastOk('报告已生成（草稿）');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 130, render: (r: EvalReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告名称',
    key: 'name',
    minWidth: 200,
    render: (r: EvalReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '编制单位', key: 'unit', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: EvalReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTag(r.status) }, () => STATUS_MAP[r.status])
  },
  { title: '编制人', key: 'creatorName', width: 100 },
  {
    title: '创建时间',
    key: 'createdAt',
    width: 140,
    render: (r: EvalReport) => h('span', { class: 'muted' }, r.createdAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (r: EvalReport) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="内控评价报告" desc="内控评价报告台账：章节摘要、缺陷统计与编制单位，支持草稿提交审核与印发流程">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 报告名 / 编制单位"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">生成报告</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EvalReport) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无评价报告" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.year }} 年度</span>
          </div>
        </div>

        <div class="defect-row">
          <div class="defect-card">
            <span class="defect-num">{{ detail.item.defects.major }}</span>
            <span class="defect-label">重要缺陷</span>
          </div>
          <div class="defect-card">
            <span class="defect-num">{{ detail.item.defects.general }}</span>
            <span class="defect-label">一般缺陷</span>
          </div>
          <div class="defect-card">
            <span class="defect-num">{{ detail.item.defects.minor }}</span>
            <span class="defect-label">轻微缺陷</span>
          </div>
        </div>

        <div class="d-block">
          <label>评价摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <label>章节（{{ detail.item.chapters.length }}）</label>
          <div class="chapter-list">
            <div v-for="(c, i) in detail.item.chapters" :key="i" class="chapter-row">
              <div class="chapter-title">{{ i + 1 }}. {{ c.title }}</div>
              <div class="muted">{{ c.summary }}</div>
            </div>
          </div>
          <NEmpty v-if="!detail.item.chapters.length" description="暂无章节内容" size="small" />
        </div>
        <div class="d-foot">
          <NPopconfirm @positive-click="submitReview">
            <template #trigger>
              <NButton size="small" :disabled="detail.item.status !== 'DRAFT'">提交审核</NButton>
            </template>
            确认提交该评价报告进入审核流程？
          </NPopconfirm>
          <NPopconfirm @positive-click="issue">
            <template #trigger>
              <NButton size="small" type="success" :disabled="detail.item.status !== 'REVIEWING'">印发报告</NButton>
            </template>
            确认印发该报告？印发后将对全集团发布。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 生成报告 -->
    <NModal v-model:show="modal.show" preset="card" title="生成评价报告" style="width: 640px">
      <div class="form-grid">
        <div class="f-row">
          <label>年度</label>
          <NInputNumber
            v-model:value="modal.form.year"
            size="small"
            :min="2000"
            :max="2100"
            :show-button="false"
            placeholder="如 2026"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>编制单位</label>
          <NInput v-model:value="modal.form.unit" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row span2">
          <label>评价摘要</label>
          <NInput v-model:value="modal.form.summary" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">生成</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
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
.defect-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
}
.defect-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.defect-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.defect-label {
  font-size: 12px;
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
.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.chapter-row {
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.chapter-title {
  font-size: 13px;
  color: var(--pv-text);
  margin-bottom: 2px;
}
.d-foot {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>
