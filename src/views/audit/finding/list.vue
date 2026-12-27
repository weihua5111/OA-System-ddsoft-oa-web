<script setup lang="ts">
// 20261226：需求追溯 FE-W03-06（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：G2-审计发现（问题）列表。
// 严重程度 / 类别 / 状态 / 关键词筛选；分页；新建发现、确认、下发整改；点编号跳转详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NInputNumber, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  FINDING_CATEGORIES,
  FINDING_SEVERITY_MAP,
  FINDING_SEVERITY_OPTIONS,
  FINDING_STATUS_MAP
} from '../demo/ext/finding-report';
import type { Finding, FindingSeverity, FindingStatus } from '../demo/ext/finding-report';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditFindingList' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<Finding[]>([]);
const total = ref(0);

const query = reactive({
  severity: null as string | null,
  category: null as string | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const categoryOptions = FINDING_CATEGORIES.map(c => ({ label: c, value: c }));
const severityOptions = FINDING_SEVERITY_OPTIONS;
const statusOptions = Object.entries(FINDING_STATUS_MAP).map(([value, label]) => ({ label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function severityTagType(s: FindingSeverity): 'error' | 'warning' | 'info' {
  if (s === 'MAJOR') return 'error';
  if (s === 'MEDIUM') return 'warning';
  return 'info';
}

function statusTagType(s: FindingStatus): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (s === 'CLOSED') return 'success';
  if (s === 'RECTIFIED') return 'info';
  if (s === 'ISSUED') return 'warning';
  if (s === 'PENDING_CONFIRM') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await findingReportApi.finding.page({
      severity: query.severity || undefined,
      category: query.category || undefined,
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
  query.severity = null;
  query.category = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 导出当前筛选结果 CSV（真实下载） ----------------

const exporting = ref(false);

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await findingReportApi.finding.page({
      severity: query.severity || undefined,
      category: query.category || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 9999
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的发现');
      return;
    }
    const header = ['编号', '标题', '被审计单位', '类别', '严重程度', '金额(万元)', '整改时限', '状态', '定性依据'];
    const lines = [
      header.join(','),
      ...list.map(f =>
        [
          f.id,
          f.title,
          f.orgName,
          f.category,
          FINDING_SEVERITY_MAP[f.severity],
          f.amount.toFixed(1),
          f.deadline,
          FINDING_STATUS_MAP[f.status],
          f.basis
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    downloadBlob(`审计发现清单-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${lines.join('\n')}`, 'text/csv;charset=utf-8');
    toastOk(`已导出 ${list.length} 条审计发现（CSV）`);
  } catch (e) {
    toastError(e);
  } finally {
    exporting.value = false;
  }
}

// ---------------- 新建 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    title: '',
    orgName: '',
    category: '财务收支',
    severity: 'MINOR' as FindingSeverity,
    amount: 0,
    basis: '',
    deadline: '',
    facts: ''
  }
});

function openCreate(): void {
  modal.form = {
    title: '',
    orgName: '',
    category: '财务收支',
    severity: 'MINOR',
    amount: 0,
    basis: '',
    deadline: '',
    facts: ''
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写发现标题');
    return;
  }
  if (!modal.form.orgName.trim()) {
    toastError('请填写被审计单位');
    return;
  }
  if (!modal.form.basis.trim()) {
    toastError('请填写定性依据');
    return;
  }
  if (!modal.form.deadline) {
    toastError('请选择整改时限');
    return;
  }
  if (modal.form.amount === null || modal.form.amount < 0) {
    toastError('问题金额须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    const id = await findingReportApi.finding.create(modal.form);
    toastOk('发现已创建');
    modal.show = false;
    await load();
    router.push(`/audit/finding/detail/${id}`);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 业务动作 ----------------

async function confirm(row: Finding): Promise<void> {
  try {
    await findingReportApi.finding.confirm(row.id);
    toastOk('已确认发现');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function issue(row: Finding): Promise<void> {
  try {
    await findingReportApi.finding.issue(row.id);
    toastOk('已下发整改');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Finding | null });

async function openDetail(row: Finding): Promise<void> {
  try {
    detail.item = await findingReportApi.finding.get(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function goDetail(row: Finding): void {
  router.push(`/audit/finding/detail/${row.id}`);
}

const columns = [
  {
    title: '编号',
    key: 'id',
    width: 120,
    render: (row: Finding) => h('button', { class: 'link mono', type: 'button', onClick: () => goDetail(row) }, () => row.id)
  },
  {
    title: '问题标题',
    key: 'title',
    minWidth: 220,
    render: (row: Finding) =>
      h('div', [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(row) }, () => row.title),
        h('div', { class: 'sub-text', title: row.basis }, row.basis)
      ])
  },
  { title: '被审计单位', key: 'orgName', width: 140, ellipsis: { tooltip: true } },
  { title: '类别', key: 'category', width: 100 },
  {
    title: '严重程度',
    key: 'severity',
    width: 90,
    render: (row: Finding) =>
      h(NTag, { size: 'small', bordered: false, type: severityTagType(row.severity) }, () => FINDING_SEVERITY_MAP[row.severity])
  },
  { title: '金额(万元)', key: 'amount', width: 100, render: (row: Finding) => h('span', { class: 'num' }, row.amount.toFixed(1)) },
  { title: '整改时限', key: 'deadline', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: Finding) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => FINDING_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (row: Finding) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        row.status === 'PENDING_CONFIRM' || row.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => confirm(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '确认'),
                default: () => '确认该审计发现？确认后写入流转记录。'
              }
            )
          : null,
        row.status === 'CONFIRMED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => issue(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '下发整改'),
                default: () => '确认下发整改要求给被审计单位？'
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="审计发现（问题）" desc="审计过程中形成的问题线索：类别、严重程度、金额、定性依据与整改流转状态">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重程度"
          clearable
          :options="severityOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="问题类别"
          clearable
          :options="categoryOptions"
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
          placeholder="标题 / 单位 / 定性依据"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建发现</NButton>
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
          :row-key="(row: Finding) => row.id"
        >
          <template #empty>
            <NEmpty description="暂无审计发现" size="small" />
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

    <!-- 新建 -->
    <NDrawer v-model:show="modal.show" :width="640" placement="right">
      <NDrawerContent title="新建审计发现" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>问题标题<i>*</i></label>
            <NInput v-model:value="modal.form.title" size="small" maxlength="120" placeholder="请输入问题标题" />
          </div>
          <div class="f-row">
            <label>被审计单位<i>*</i></label>
            <NInput v-model:value="modal.form.orgName" size="small" placeholder="请输入被审计单位" />
          </div>
          <div class="f-row">
            <label>问题类别</label>
            <NSelect v-model:value="modal.form.category" size="small" :options="categoryOptions" />
          </div>
          <div class="f-row">
            <label>严重程度</label>
            <NSelect v-model:value="modal.form.severity" size="small" :options="severityOptions" />
          </div>
          <div class="f-row">
            <label>金额(万元)</label>
            <NInputNumber v-model:value="modal.form.amount" size="small" :min="0" :show-button="false" style="width: 100%" />
          </div>
          <div class="f-row">
            <label>整改时限<i>*</i></label>
            <input v-model="modal.form.deadline" type="date" class="date-native" />
          </div>
          <div class="f-row span2">
            <label>定性依据<i>*</i></label>
            <NInput v-model:value="modal.form.basis" type="textarea" size="small" :rows="2" placeholder="违反的制度 / 条款" />
          </div>
          <div class="f-row span2">
            <label>事实描述</label>
            <NInput v-model:value="modal.form.facts" type="textarea" size="small" :rows="3" placeholder="时间、金额、经过与证据线索" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="severityTagType(detail.item.severity)">
              {{ FINDING_SEVERITY_MAP[detail.item.severity] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ FINDING_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>被审计单位</label>
            {{ detail.item.orgName }}
          </div>
          <div>
            <label>类别</label>
            {{ detail.item.category }}
          </div>
          <div>
            <label>金额(万元)</label>
            {{ detail.item.amount.toFixed(1) }}
          </div>
        </div>
        <div class="d-block">
          <label>事实描述</label>
          <p>{{ detail.item.facts || '-' }}</p>
        </div>
        <div class="d-block">
          <label>定性依据</label>
          <p>{{ detail.item.basis || '-' }}</p>
        </div>
        <div class="d-block">
          <label>审计建议</label>
          <p>{{ detail.item.suggestion || '-' }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="goDetail(detail.item!)">查看完整详情</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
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
