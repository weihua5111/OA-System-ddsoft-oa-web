<script setup lang="ts">
// 20261225-chenweihua：FE-W24-02 监管报送。
// 报送任务列表（编号/名称/报送机构/类型/截止日期/状态，状态与机构筛选 + 分页）；详情抽屉含报送内容与审核记录；
// 填报弹窗、提交报送操作。数据出口：regCoreApi.report。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REPORT_STATUS_MAP, REPORT_STATUS_OPTIONS, state as regState } from '../demo/ext/reg-core';
import type { RegReport, ReportStatus } from '../demo/ext/reg-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  genId,
  nowFullText,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRegReport' });

const AGENCY_OPTIONS = [
  { label: '国务院国资委', value: '国务院国资委' },
  { label: '中国证监会', value: '中国证监会' },
  { label: '上交所', value: '上交所' },
  { label: '深交所', value: '深交所' },
  { label: '财政部', value: '财政部' },
  { label: '审计署', value: '审计署' },
  { label: '行业主管部门', value: '行业主管部门' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<RegReport[]>([]);
const total = ref(0);

const query = reactive({
  status: null as ReportStatus | null,
  agency: null as string | null,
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

function statusTagType(status: ReportStatus): 'warning' | 'info' | 'success' | 'error' {
  if (status === 'SUBMITTED') return 'success';
  if (status === 'FILLED') return 'info';
  if (status === 'RETURNED') return 'error';
  return 'warning';
}

// ---------------- C02 深度：新增/编辑/删除/Word 台账/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '报送编号', key: 'no' },
  { title: '报送名称', key: 'name' },
  { title: '报送机构', key: 'agency' },
  { title: '报送类型', key: 'reportType' },
  { title: '经办人', key: 'owner' },
  { title: '截止日期', key: 'deadline' },
  { title: '状态', format: (r: RegReport) => REPORT_STATUS_MAP[r.status] },
  { title: '报送内容', key: 'content' }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeReport,
  exportWordAll,
  modalShow,
  editing,
  openCreate,
  openEdit
} = useC02Depth<RegReport>({
  entity: 'reg-report',
  label: '监管报送任务',
  stateList: regState.reports,
  baseName: '监管报送台账',
  wordTitle: '监管报送台账（全量筛选）',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    regCoreApi.report.page({
      status: query.status,
      agency: query.agency,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: load
});

const editFields: DepthField[] = [
  { key: 'name', label: '报送名称', required: true, full: true },
  { key: 'no', label: '报送编号', placeholder: '留空则自动生成' },
  { key: 'agency', label: '报送机构', type: 'select', options: AGENCY_OPTIONS },
  { key: 'reportType', label: '报送类型', required: true, placeholder: '如：定期报告 / 专项报告' },
  { key: 'owner', label: '经办人', required: true },
  { key: 'deadline', label: '截止日期', type: 'date', required: true },
  { key: 'status', label: '状态', type: 'select', options: REPORT_STATUS_OPTIONS },
  { key: 'content', label: '报送内容', type: 'textarea', full: true }
];

function buildReportRow(form: Record<string, unknown>): RegReport {
  const id = editing.value?.id || genId('REG-RPT');
  return {
    id,
    no: String(form.no || editing.value?.no || id),
    name: String(form.name || ''),
    agency: String(form.agency || '国务院国资委'),
    reportType: String(form.reportType || '定期报告'),
    owner: String(form.owner || '合规操作员（演示）'),
    deadline: String(form.deadline || dayjs().add(7, 'day').format('YYYY-MM-DD')),
    status: (form.status as ReportStatus) || 'DRAFT',
    content: String(form.content || ''),
    auditRecords: editing.value?.auditRecords || [],
    createdAt: editing.value?.createdAt || nowFullText()
  };
}

function saveReport(form: Record<string, unknown>): void {
  const isEdit = Boolean(editing.value);
  const row = buildReportRow(form);
  const idx = regState.reports.findIndex(x => x.id === row.id);
  if (idx >= 0) regState.reports[idx] = row;
  else regState.reports.unshift(row);
  addTrace(
    traceKey('reg-report', row.id),
    isEdit ? '编辑报送任务' : '新增报送任务',
    `${row.no}「${row.name}」已${isEdit ? '更新' : '创建'}（演示内存态）`
  );
  toastOk(isEdit ? '报送任务已更新（演示内存态）' : '报送任务已新增（演示内存态）');
  modalShow.value = false;
  load();
}

const columns = [
  { title: '编号', key: 'no', width: 110, render: (r: RegReport) => h('span', { class: 'mono' }, r.no) },
  {
    title: '报送名称',
    key: 'name',
    minWidth: 200,
    render: (r: RegReport) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `经办人：${r.owner}`)
      ])
  },
  { title: '报送机构', key: 'agency', width: 150 },
  { title: '报送类型', key: 'reportType', width: 100 },
  {
    title: '截止日期',
    key: 'deadline',
    width: 120,
    render: (r: RegReport) => {
      const overdue = r.status !== 'SUBMITTED' && dayjs(r.deadline).isBefore(dayjs().startOf('day'));
      return h(
        'span',
        { class: overdue ? 'num deadline-overdue' : 'num' },
        `${r.deadline}${overdue ? '（已逾期）' : ''}`
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: RegReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => REPORT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (r: RegReport) => {
      const canSubmit = r.status === 'FILLED' || r.status === 'RETURNED';
      return h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'info', size: 'tiny', disabled: r.status === 'SUBMITTED', onClick: () => openFill(r) },
          () => '填报'
        ),
        h(
          NPopconfirm,
          { disabled: !canSubmit, onPositiveClick: () => submitReport(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'success', size: 'tiny', disabled: !canSubmit }, () => '提交报送'),
            default: () =>
              canSubmit
                ? '确认将该报送任务提交监管端口？提交后状态变为「已报送」，填报入口关闭。'
                : '当前状态不允许提交：仅「已填报/已退回」任务可提交。'
          }
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReport(r.id, r.no) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除报送任务「${r.name}」？仅影响演示内存数据。`
          }
        )
      ]);
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await regCoreApi.report.page({
      status: query.status,
      agency: query.agency,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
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
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.agency = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 真实导出（CSV 台账 / Word 报送报告） ----------------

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

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

async function exportCsv(): Promise<void> {
  try {
    const p = await regCoreApi.report.page({
      status: query.status,
      agency: query.agency,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无报送任务可导出');
      return;
    }
    const header = ['报送编号', '报送名称', '报送机构', '报送类型', '经办人', '截止日期', '状态', '报送内容'];
    const lines = p.rows.map(r =>
      [r.no, r.name, r.agency, r.reportType, r.owner, r.deadline, REPORT_STATUS_MAP[r.status], r.content]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `监管报送台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条报送任务`);
  } catch (e) {
    toastError(e);
  }
}

function exportReportWord(r: RegReport): void {
  const records = r.auditRecords
    .map(
      a =>
        `<tr><td>${escapeHtml(a.time)}</td><td>${escapeHtml(a.action)}</td><td>${escapeHtml(a.actor)}</td><td>${escapeHtml(a.note)}</td></tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(r.name)} 监管报送报告</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;}h1{font-size:18pt;text-align:center;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:6px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>监管报送报告</h1>
<p>编号：${escapeHtml(r.no)}&emsp;报送机构：${escapeHtml(r.agency)}&emsp;类型：${escapeHtml(r.reportType)}</p>
<p>报送名称：${escapeHtml(r.name)}</p>
<p>经办人：${escapeHtml(r.owner)}&emsp;截止日期：${escapeHtml(r.deadline)}&emsp;状态：${escapeHtml(REPORT_STATUS_MAP[r.status])}</p>
<h3>一、报送内容</h3><p>${escapeHtml(r.content || '尚未填报')}</p>
<h3>二、审核与流转记录（${r.auditRecords.length}）</h3>
<table><thead><tr><th>时间</th><th>动作</th><th>操作人</th><th>备注</th></tr></thead><tbody>${records || '<tr><td colspan="4">暂无流转记录</td></tr>'}</tbody></table>
<p style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
</body></html>`;
  downloadBlob(`${r.no}-监管报送报告.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('监管报送报告 Word 文档已开始下载');
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RegReport | null });

async function openDetail(item: RegReport): Promise<void> {
  try {
    detail.item = await regCoreApi.report.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 填报弹窗 ----------------

const fillModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { content: '' }
});

function openFill(item: RegReport): void {
  fillModal.id = item.id;
  fillModal.form.content = item.content;
  fillModal.show = true;
}

async function submitFill(): Promise<void> {
  if (!fillModal.form.content.trim()) {
    toastError('请填写报送内容');
    return;
  }
  fillModal.saving = true;
  try {
    await regCoreApi.report.fill(fillModal.id, fillModal.form);
    const target = regState.reports.find(x => x.id === fillModal.id);
    addTrace(traceKey('reg-report', fillModal.id), '保存填报内容', target?.name || fillModal.id);
    toastOk('填报已保存');
    fillModal.show = false;
    await load();
    if (detail.item?.id === fillModal.id) await openDetail(target || detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    fillModal.saving = false;
  }
}

async function submitReport(item: RegReport): Promise<void> {
  const canSubmit = item.status === 'FILLED' || item.status === 'RETURNED';
  if (!canSubmit) {
    toastError('当前状态不允许提交：仅「已填报/已退回」任务可提交');
    return;
  }
  try {
    await regCoreApi.report.submit(item.id);
    addTrace(traceKey('reg-report', item.id), '提交监管报送', `${item.no}「${item.name}」已提交`);
    toastOk('报送任务已提交，流转记录已更新');
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="监管报送" desc="定期、临时与专项监管报送任务的填报、复核、提交与退回闭环跟踪">
    <PageAiAdvice page-key="regtech/report" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="REPORT_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.agency"
          size="small"
          placeholder="报送机构"
          clearable
          :options="AGENCY_OPTIONS"
          style="width: 180px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 经办人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word 台账</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增报送任务</NButton>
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
          :row-key="(r: RegReport) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无报送任务，可新增定期/临时/专项报送任务" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增报送任务</NButton>
              </template>
            </NEmpty>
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ REPORT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
            <span>{{ detail.item.agency }}</span>
          </div>
          <div class="d-actions">
            <NButton size="tiny" @click="openEdit(detail.item)">编辑</NButton>
            <NButton
              size="tiny"
              type="info"
              :disabled="detail.item.status === 'SUBMITTED'"
              @click="openFill(detail.item)"
            >
              填报
            </NButton>
            <NPopconfirm
              :disabled="detail.item.status !== 'FILLED' && detail.item.status !== 'RETURNED'"
              @positive-click="submitReport(detail.item)"
            >
              <template #trigger>
                <NButton
                  size="tiny"
                  type="success"
                  :disabled="detail.item.status !== 'FILLED' && detail.item.status !== 'RETURNED'"
                >
                  提交报送
                </NButton>
              </template>
              确认提交该报送任务？提交后填报入口关闭。
            </NPopconfirm>
            <NButton size="tiny" @click="exportReportWord(detail.item)">导出报告 Word</NButton>
            <NButton size="tiny" @click="openTraces(detail.item.id)">操作轨迹</NButton>
            <NPopconfirm
              @positive-click="
                removeReport(detail.item.id, detail.item.no);
                detail.show = false;
              "
            >
              <template #trigger>
                <NButton size="tiny" type="error">删除</NButton>
              </template>
              确认删除该报送任务？仅影响演示内存数据。
            </NPopconfirm>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>报送类型</label>
            {{ detail.item.reportType }}
          </div>
          <div>
            <label>经办人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>截止日期</label>
            {{ detail.item.deadline }}
          </div>
        </div>

        <div class="d-block">
          <label>报送内容</label>
          <p>{{ detail.item.content || '尚未填报' }}</p>
        </div>

        <div class="d-block">
          <label>审核与流转记录（{{ detail.item.auditRecords.length }}）</label>
          <div v-if="detail.item.auditRecords.length" class="timeline">
            <div v-for="r in detail.item.auditRecords" :key="r.time + r.action" class="tl-row">
              <div class="tl-date">{{ r.time }}</div>
              <div class="tl-body">
                <div class="tl-top">
                  <span class="tl-action">{{ r.action }}</span>
                  <span class="tl-actor">{{ r.actor }}</span>
                </div>
                <div class="tl-note">{{ r.note }}</div>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无流转记录" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 填报弹窗 -->
    <NModal v-model:show="fillModal.show" preset="card" title="填报报送内容" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            报送内容
            <i>*</i>
          </label>
          <NInput v-model:value="fillModal.form.content" type="textarea" size="small" :rows="5" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="fillModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="fillModal.saving" @click="submitFill">保存填报</NButton>
        </div>
      </template>
    </NModal>

    <DepthEditModal
      v-model:show="modalShow"
      :title="editing ? '编辑监管报送任务' : '新增监管报送任务'"
      :fields="editFields"
      :row="editing"
      @save="saveReport"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="监管报送操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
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
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-actions {
  margin-top: 10px;
}
.deadline-overdue {
  color: var(--pv-error);
  font-weight: 600;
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
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-row {
  display: flex;
  gap: 12px;
  min-width: 0;
}
.tl-date {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-body {
  min-width: 0;
}
.tl-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tl-action {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-actor {
  font-size: 11px;
  color: var(--pv-muted);
}
.tl-note {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>
