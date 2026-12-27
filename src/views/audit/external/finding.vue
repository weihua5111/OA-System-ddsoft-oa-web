// 20261225-chenweihua：外审发现（FE-W01-10）。外审 / 监管 / 复核发现台账，整改状态流转与转问题台账。
<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDatePicker, NDrawer, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { defEvalExtApi } from '../api/def-eval-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ExternalFinding, FindingCmd, FindingQuery, FindingStatusCmd } from '../types/def-eval-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const SOURCE_MAP: Record<string, string> = { EXTERNAL_AUDIT: '外审发现', REGULATOR: '监管检查', REVIEW: '内部复核' };
const SOURCE_OPTIONS = Object.keys(SOURCE_MAP).map(v => ({ value: v, label: SOURCE_MAP[v] }));
const STATUS_MAP: Record<string, string> = {
  OPEN: '未整改',
  RECTIFYING: '整改中',
  RESOLVED: '已整改',
  CLOSED: '已关闭'
};
const STATUS_OPTIONS = Object.keys(STATUS_MAP).map(v => ({ value: v, label: STATUS_MAP[v] }));
const ISSUE_MAP: Record<string, string> = { NONE: '未转', PENDING: '待转台账', ISSUED: '已转台账' };

const rows = ref<ExternalFinding[]>([]);
const total = ref(0);
const loading = ref(false);
const err = ref('');
const filters = reactive<FindingQuery & { pageNum: number; pageSize: number }>({
  keyword: '',
  status: '',
  sourceType: '',
  toIssueStatus: '',
  pageNum: 1,
  pageSize: 10
});

const ISSUE_OPTIONS = [
  { value: 'NONE', label: ISSUE_MAP.NONE },
  { value: 'PENDING', label: ISSUE_MAP.PENDING },
  { value: 'ISSUED', label: ISSUE_MAP.ISSUED }
];

function statusTagType(s: string): 'error' | 'warning' | 'success' | 'default' {
  if (s === 'CLOSED') return 'success';
  if (s === 'RECTIFYING') return 'warning';
  if (s === 'OPEN') return 'error';
  return 'default';
}

function issueTagType(s: string): 'success' | 'warning' | 'default' {
  if (s === 'ISSUED') return 'success';
  if (s === 'PENDING') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await defEvalExtApi.external.findingPage({
      keyword: filters.keyword?.trim() || undefined,
      status: filters.status || undefined,
      sourceType: filters.sourceType || undefined,
      toIssueStatus: filters.toIssueStatus || undefined,
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && filters.pageNum > 1) {
      filters.pageNum -= 1;
      await load();
    }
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
  filters.pageNum = 1;
  load();
}

function reset(): void {
  filters.keyword = '';
  filters.status = '';
  filters.sourceType = '';
  filters.toIssueStatus = '';
  filters.pageNum = 1;
  load();
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / filters.pageSize)));

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  id: '',
  saving: false,
  form: {
    title: '',
    sourceType: 'EXTERNAL_AUDIT',
    periodStart: '',
    periodEnd: '',
    amount: null as number | null,
    amountType: '',
    description: '',
    ownerDept: '',
    ownerName: '',
    remark: ''
  }
});

function openCreate(): void {
  modal.id = '';
  modal.form = {
    title: '',
    sourceType: 'EXTERNAL_AUDIT',
    periodStart: '',
    periodEnd: '',
    amount: null,
    amountType: '',
    description: '',
    ownerDept: '',
    ownerName: '',
    remark: ''
  };
  modal.show = true;
}

function openEdit(f: ExternalFinding): void {
  modal.id = f.id;
  modal.form = {
    title: f.title,
    sourceType: f.sourceType,
    periodStart: f.periodStart || '',
    periodEnd: f.periodEnd || '',
    amount: f.amount ?? null,
    amountType: f.amountType || '',
    description: f.description || '',
    ownerDept: f.ownerDept || '',
    ownerName: f.ownerName || '',
    remark: f.remark || ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.title.trim()) {
    toastError('请填写发现标题');
    return;
  }
  const cmd: FindingCmd = {
    title: f.title.trim(),
    sourceType: f.sourceType,
    periodStart: f.periodStart || undefined,
    periodEnd: f.periodEnd || undefined,
    amount: f.amount ?? null,
    amountType: f.amountType || undefined,
    description: f.description,
    ownerDept: f.ownerDept,
    ownerName: f.ownerName,
    remark: f.remark
  };
  modal.saving = true;
  try {
    if (modal.id) await defEvalExtApi.external.findingUpdate(modal.id, cmd);
    else await defEvalExtApi.external.findingCreate(cmd);
    toastOk('发现已保存');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 状态流转 / 转台账 ----------------

const nextStatus: Record<string, string> = { OPEN: 'RECTIFYING', RECTIFYING: 'RESOLVED', RESOLVED: 'CLOSED' };

async function advanceStatus(f: ExternalFinding): Promise<void> {
  const next = nextStatus[f.status];
  if (!next) return;
  const cmd: FindingStatusCmd = { status: next, note: '' };
  try {
    await defEvalExtApi.external.findingStatus(f.id, cmd);
    toastOk(`已流转至「${STATUS_MAP[next]}」`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toIssue(f: ExternalFinding): Promise<void> {
  try {
    const r = await defEvalExtApi.external.findingToIssue(f.id);
    toastOk(`已提交转问题台账，状态：${ISSUE_MAP[r.toIssueStatus]}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const drawer = reactive({ show: false, finding: null as ExternalFinding | null });

function openDetail(f: ExternalFinding): void {
  drawer.finding = f;
  drawer.show = true;
}

const columns = [
  { title: '编号', key: 'findingCode', width: 128, render: (f: ExternalFinding) => h('span', { class: 'mono' }, f.findingCode) },
  {
    title: '发现标题',
    key: 'title',
    minWidth: 180,
    render: (f: ExternalFinding) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(f) }, () => f.title)
  },
  { title: '来源', key: 'sourceType', width: 96, render: (f: ExternalFinding) => SOURCE_MAP[f.sourceType] || f.sourceType },
  {
    title: '期间',
    key: 'period',
    width: 120,
    render: (f: ExternalFinding) =>
      h('span', { class: 'num' }, [f.periodStart || '-', f.periodEnd ? ` ~ ${f.periodEnd}` : ''])
  },
  { title: '金额（元）', key: 'amount', width: 100, render: (f: ExternalFinding) => h('span', { class: 'num' }, f.amount ?? '-') },
  {
    title: '整改状态',
    key: 'status',
    width: 96,
    render: (f: ExternalFinding) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(f.status) }, () => STATUS_MAP[f.status] || f.status)
  },
  {
    title: '转台账',
    key: 'toIssueStatus',
    width: 100,
    render: (f: ExternalFinding) =>
      h(
        NTag,
        {
          size: 'tiny',
          bordered: false,
          type: issueTagType(f.toIssueStatus)
        },
        () => ISSUE_MAP[f.toIssueStatus] || f.toIssueStatus
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (f: ExternalFinding) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(f) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(f) }, () => '编辑'),
        nextStatus[f.status]
          ? h(
              NPopconfirm,
              { onPositiveClick: () => advanceStatus(f) },
              {
                trigger: () =>
                  h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => STATUS_MAP[nextStatus[f.status]]),
                default: () => `确认将该外审发现流转至「${STATUS_MAP[nextStatus[f.status]]}」？流转后不可逆向回退。`
              }
            )
          : null,
        f.toIssueStatus === 'NONE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => toIssue(f) },
              {
                trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '转台账'),
                default: () => '确认将该发现转入问题台账？转入后生成待跟踪问题记录。'
              }
            )
          : null,
        f.toIssueStatus === 'PENDING' ? h('span', { class: 'muted' }, '转入中') : null
      ])
  }
];
</script>

<template>
  <AuditPage title="外审发现" desc="外审 / 监管 / 复核发现登记、整改跟踪与转问题台账">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="filters.keyword"
          size="small"
          placeholder="编号 / 标题"
          clearable
          style="width: 190px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="filters.sourceType"
          size="small"
          clearable
          placeholder="来源"
          :options="SOURCE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="filters.status"
          size="small"
          clearable
          placeholder="整改状态"
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="filters.toIssueStatus"
          size="small"
          clearable
          placeholder="转台账"
          :options="ISSUE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增发现</NButton>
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
          :row-key="(f: ExternalFinding) => f.id"
        >
          <template #empty>
            <NEmpty description="暂无发现数据" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ total }} 条</span>
        <NButton size="tiny" :disabled="filters.pageNum <= 1" @click="((filters.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ filters.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="filters.pageNum >= pageCount" @click="((filters.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 新增 / 编辑 -->
    <NModal v-model:show="modal.show" preset="card" :title="modal.id ? '编辑发现' : '新增发现'" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            发现标题
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>来源</label>
          <NSelect v-model:value="modal.form.sourceType" size="small" :options="SOURCE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>金额类型</label>
          <NInput v-model:value="modal.form.amountType" size="small" placeholder="如 错报 / 损失金额" />
        </div>
        <div class="f-row">
          <label>期间起</label>
          <NDatePicker
            :formatted-value="modal.form.periodStart || null"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            clearable
            placeholder="选择开始日期"
            style="width: 100%"
            @update:formatted-value="(v: string | null) => (modal.form.periodStart = v || '')"
          />
        </div>
        <div class="f-row">
          <label>期间止</label>
          <NDatePicker
            :formatted-value="modal.form.periodEnd || null"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            clearable
            placeholder="选择结束日期"
            style="width: 100%"
            @update:formatted-value="(v: string | null) => (modal.form.periodEnd = v || '')"
          />
        </div>
        <div class="f-row">
          <label>金额（元）</label>
          <NInputNumber v-model:value="modal.form.amount" size="small" :min="0" :precision="2" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="modal.form.ownerDept" size="small" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" />
        </div>
        <div class="f-row span2">
          <label>问题摘要</label>
          <NInput v-model:value="modal.form.description" type="textarea" :rows="3" maxlength="500" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="drawer.show" :width="420" placement="right">
      <div v-if="drawer.finding" class="detail">
        <div class="d-title">{{ drawer.finding.title }}</div>
        <div class="mono">{{ drawer.finding.findingCode }}</div>
        <div class="d-grid">
          <div>
            <label>来源</label>
            <div>{{ SOURCE_MAP[drawer.finding.sourceType] || drawer.finding.sourceType }}</div>
          </div>
          <div>
            <label>整改状态</label>
            <div>{{ STATUS_MAP[drawer.finding.status] || drawer.finding.status }}</div>
          </div>
          <div>
            <label>转台账</label>
            <div>{{ ISSUE_MAP[drawer.finding.toIssueStatus] || drawer.finding.toIssueStatus }}</div>
          </div>
          <div>
            <label>金额（元）</label>
            <div>{{ drawer.finding.amount ?? '-' }}</div>
          </div>
          <div>
            <label>期间</label>
            <div>{{ drawer.finding.periodStart || '-' }} ~ {{ drawer.finding.periodEnd || '-' }}</div>
          </div>
          <div>
            <label>责任人</label>
            <div>
              {{ drawer.finding.ownerName || '-' }}
              <span v-if="drawer.finding.ownerDept">/ {{ drawer.finding.ownerDept }}</span>
            </div>
          </div>
          <div class="span2">
            <label>问题摘要</label>
            <div>{{ drawer.finding.description || '-' }}</div>
          </div>
          <div v-if="drawer.finding.closedAt" class="span2">
            <label>关闭时间</label>
            <div>{{ drawer.finding.closedAt }}</div>
          </div>
          <div v-if="drawer.finding.remark" class="span2">
            <label>备注</label>
            <div>{{ drawer.finding.remark }}</div>
          </div>
        </div>
      </div>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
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
  white-space: nowrap;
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
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.muted) {
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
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
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
  gap: 8px;
}
.detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 4px 0;
}
.d-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  font-size: 12px;
}
.d-grid .span2 {
  grid-column: 1 / -1;
}
.d-grid label {
  display: block;
  color: var(--pv-muted);
  margin-bottom: 4px;
}
.d-grid div > div {
  color: var(--pv-text-2);
}
</style>
