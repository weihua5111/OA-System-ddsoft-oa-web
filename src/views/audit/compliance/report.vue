<script setup lang="ts">
// 20261225-chenweihua：FE-W16-08 合规报告（报告期、类型、编制部门、状态、合规态势摘要与关键指标、分节要点）。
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
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  ComplianceReport,
  ReportKpi,
  ReportQuery,
  ReportSection,
  ReportStatus,
  ReportType
} from '../demo/ext/compliance-ops';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceOpsState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import AuditTraceableMetric from '../components/AuditTraceableMetric.vue';

defineOptions({ name: 'ComplianceReport' });

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceReport[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, draft: 0, published: 0, archived: 0 });

const query = reactive<ReportQuery & { keyword: string; pageNum: number; pageSize: number }>({
  type: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const TYPE_MAP: Record<ReportType, string> = {
  MONTHLY: '月度合规简报',
  QUARTERLY: '季度合规报告',
  ANNUAL: '年度合规管理报告',
  SPECIAL: '专项报告'
};
const TYPE_OPTIONS = (Object.keys(TYPE_MAP) as ReportType[]).map(v => ({ label: TYPE_MAP[v], value: v }));

const STATUS_MAP: Record<ReportStatus, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  DRAFT: { label: '草稿', type: 'default' },
  REVIEWING: { label: '审核中', type: 'info' },
  PUBLISHED: { label: '已发布', type: 'success' },
  ARCHIVED: { label: '已归档', type: 'warning' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as ReportStatus[]).map(v => ({ label: STATUS_MAP[v].label, value: v }));

const TREND_MAP = { UP: '上升', DOWN: '下降', FLAT: '持平' } as const;

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceOpsApi.report.page({
      type: query.type,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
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

async function loadStats(): Promise<void> {
  try {
    const p = await complianceOpsApi.report.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.draft = p.rows.filter(r => r.status === 'DRAFT' || r.status === 'REVIEWING').length;
    stats.published = p.rows.filter(r => r.status === 'PUBLISHED').length;
    stats.archived = p.rows.filter(r => r.status === 'ARCHIVED').length;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 生成报告 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', type: 'MONTHLY' as ReportType, period: '', dept: '', summary: '' }
});

function openCreate(): void {
  modal.form = { name: '', type: 'MONTHLY', period: '', dept: '合规与法务部', summary: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!modal.form.period.trim()) {
    toastError('请填写报告期');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.report.generate(modal.form);
    toastOk('报告已生成（草稿）');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ComplianceReport | null });

async function openDetail(row: ComplianceReport): Promise<void> {
  try {
    detail.item = await complianceOpsApi.report.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitReview(row: ComplianceReport): Promise<void> {
  try {
    await complianceOpsApi.report.submitReview(row.id);
    addTrace(traceKey('compliance-report', row.id), '提交审核', row.name);
    toastOk('已提交审核');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function publish(row: ComplianceReport): Promise<void> {
  try {
    await complianceOpsApi.report.publish(row.id);
    addTrace(traceKey('compliance-report', row.id), '发布报告', row.name);
    toastOk('报告已发布');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function archive(row: ComplianceReport): Promise<void> {
  try {
    await complianceOpsApi.report.archive(row.id);
    addTrace(traceKey('compliance-report', row.id), '归档报告', row.name);
    toastOk('报告已归档');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

/** 导出报告为 Word 可打开的 HTML 文档（真实 Blob 下载，非 toast 模拟） */
function escapeHtml(v: unknown): string {
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(v ?? '').replace(/[&<>"']/g, ch => map[ch]);
}

function exportReport(item: ComplianceReport): void {
  try {
    const kpiRows = item.kpis
      .map(
        k =>
          `<tr><td>${escapeHtml(k.label)}</td><td>${escapeHtml(k.value)}</td><td>${escapeHtml(TREND_MAP[k.trend])}</td></tr>`
      )
      .join('');
    const sections = item.sections
      .map(s => `<h2>${escapeHtml(s.title)}</h2><ul>${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`)
      .join('');
    const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(item.name)}</title><style>body{font-family:'宋体',SimSun,serif;font-size:12pt;line-height:1.7}h1{font-size:18pt;text-align:center}h2{font-size:14pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px}</style></head><body><h1>${escapeHtml(item.name)}</h1><p>编号：${escapeHtml(item.code)}&nbsp;&nbsp;报告期：${escapeHtml(item.period)}&nbsp;&nbsp;编制部门：${escapeHtml(item.dept)}&nbsp;&nbsp;状态：${escapeHtml(STATUS_MAP[item.status].label)}</p><h2>合规态势摘要</h2><p>${escapeHtml(item.summary || '-')}</p><h2>关键指标</h2><table><thead><tr><th>指标</th><th>数值</th><th>趋势</th></tr></thead><tbody>${kpiRows || '<tr><td colspan="3">暂无指标</td></tr>'}</tbody></table>${sections}</body></html>`;
    const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.code || 'compliance-report'}-${item.name}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toastOk('报告已导出为 Word 文档');
  } catch (e) {
    toastError(e);
  }
}

function trendClass(trend: string): string {
  if (trend === 'UP') return 'up';
  if (trend === 'DOWN') return 'down';
  return 'flat';
}

// ---------------- C02 深度：编辑/删除/批量导出/轨迹/KPI 与分节维护 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '报告名称', key: 'name' },
  { title: '报告期', key: 'period' },
  { title: '类型', format: (r: ComplianceReport) => TYPE_MAP[r.type] },
  { title: '编制部门', key: 'dept' },
  { title: '状态', format: (r: ComplianceReport) => STATUS_MAP[r.status].label },
  { title: '态势摘要', key: 'summary' }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeReport,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<ComplianceReport>({
  entity: 'compliance-report',
  label: '合规报告',
  stateList: complianceOpsState.reports,
  baseName: '合规报告台账',
  wordTitle: '合规报告台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.report.page({
      type: query.type,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const editFields: DepthField[] = [
  { key: 'name', label: '报告名称', required: true, full: true },
  { key: 'type', label: '报告类型', type: 'select', required: true, options: TYPE_OPTIONS },
  { key: 'period', label: '报告期', required: true },
  { key: 'dept', label: '编制部门' },
  { key: 'summary', label: '态势摘要', type: 'textarea', full: true }
];

function saveReportEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.name = String(form.name || row.name);
  row.type = (form.type as ReportType) || row.type;
  row.period = String(form.period || row.period);
  row.dept = String(form.dept || '');
  row.summary = String(form.summary || '');
  addTrace(traceKey('compliance-report', row.id), '编辑报告信息', `更新「${row.name}」`);
  toastOk('报告信息已更新（演示内存态）');
  modalShow.value = false;
  reloadAll();
}

function targetReport(): ComplianceReport | null {
  if (!detail.item) return null;
  return complianceOpsState.reports.find(r => r.id === detail.item?.id) || null;
}

function syncDetail(target: ComplianceReport): void {
  if (detail.item) {
    detail.item.kpis = target.kpis;
    detail.item.sections = target.sections;
  }
}

const newKpi = reactive({ label: '', value: '', trend: 'FLAT' as ReportKpi['trend'] });

function addKpi(): void {
  const target = targetReport();
  if (!target) return;
  if (!newKpi.label.trim() || !newKpi.value.trim()) {
    toastError('请填写指标名称与数值');
    return;
  }
  target.kpis.push({ label: newKpi.label.trim(), value: newKpi.value.trim(), trend: newKpi.trend });
  syncDetail(target);
  addTrace(traceKey('compliance-report', target.id), '新增报告指标', `${newKpi.label} = ${newKpi.value}`);
  newKpi.label = '';
  newKpi.value = '';
  newKpi.trend = 'FLAT';
  toastOk('指标已添加');
}

function removeKpi(idx: number): void {
  const target = targetReport();
  if (!target) return;
  const [removed] = target.kpis.splice(idx, 1);
  syncDetail(target);
  addTrace(traceKey('compliance-report', target.id), '删除报告指标', removed?.label || String(idx));
}

const newSection = reactive({ title: '', points: '' });
const newPointMap = reactive<Record<number, string>>({});

function addSection(): void {
  const target = targetReport();
  if (!target) return;
  if (!newSection.title.trim()) {
    toastError('请填写分节标题');
    return;
  }
  const section: ReportSection = {
    title: newSection.title.trim(),
    points: newSection.points
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean)
  };
  target.sections.push(section);
  syncDetail(target);
  addTrace(traceKey('compliance-report', target.id), '新增报告分节', section.title);
  newSection.title = '';
  newSection.points = '';
  toastOk('分节已添加');
}

function removeSection(idx: number): void {
  const target = targetReport();
  if (!target) return;
  const [removed] = target.sections.splice(idx, 1);
  syncDetail(target);
  addTrace(traceKey('compliance-report', target.id), '删除报告分节', removed?.title || String(idx));
}

function addPoint(si: number): void {
  const target = targetReport();
  if (!target) return;
  const text = (newPointMap[si] || '').trim();
  if (!text) {
    toastError('请填写要点内容');
    return;
  }
  target.sections[si].points.push(text);
  syncDetail(target);
  newPointMap[si] = '';
}

function removePoint(si: number, pi: number): void {
  const target = targetReport();
  if (!target) return;
  target.sections[si].points.splice(pi, 1);
  syncDetail(target);
}

const columns = [
  { title: '编号', key: 'code', width: 140, render: (r: ComplianceReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告名称',
    key: 'name',
    minWidth: 220,
    render: (r: ComplianceReport) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'cell-sub' }, r.summary)
      ])
  },
  {
    title: '报告期',
    key: 'period',
    width: 110,
    render: (r: ComplianceReport) => h('span', { class: 'num' }, r.period)
  },
  {
    title: '类型',
    key: 'type',
    width: 140,
    render: (r: ComplianceReport) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => TYPE_MAP[r.type])
  },
  { title: '编制部门', key: 'dept', width: 130, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ComplianceReport) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 340,
    fixed: 'right' as const,
    render: (r: ComplianceReport) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.status === 'DRAFT') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => submitReview(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '提交审核'),
              default: () => `确认提交报告「${r.name}」进入审核流程？`
            }
          )
        );
      }
      if (r.status === 'REVIEWING') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => publish(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '发布'),
              default: () => `确认审核通过并发布报告「${r.name}」？发布后对合规看板可见。`
            }
          )
        );
      }
      if (r.status === 'PUBLISHED') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => archive(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '归档'),
              default: () => `确认归档报告「${r.name}」？`
            }
          )
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReport(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除报告「${r.name}」？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="合规报告"
    desc="月度简报、季度 / 年度合规管理报告与专项报告的编制、审核、发布与归档台账，含态势摘要与关键指标"
  >
    <PageAiAdvice page-key="compliance/report" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="报告类型"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 150px"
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
          placeholder="编号 / 名称 / 报告期 / 编制部门"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word 台账</NButton>
      <NButton size="small" type="primary" @click="openCreate">生成报告</NButton>
    </template>


    <div class="stats">
      <AuditTraceableMetric
        label="报告总数"
        :value="stats.total"
        unit="份"
        scope="当前演示态合规报告台账全量条目数，取自报告清单分页记录的 total 字段"
        source-to="/audit/compliance/report"
        owner="编制部门（dept 字段）"
        note="源记录即本页报告清单，按 code 与 period 逐条核对"
      />
      <AuditTraceableMetric
        label="草稿 / 审核中"
        :value="stats.draft"
        unit="份"
        scope="合规报告台账中 status 为 DRAFT 或 REVIEWING 的报告数"
        source-to="/audit/compliance/report"
        owner="编制部门（dept 字段）"
        note="状态映射见本页状态列，可在清单按状态筛选复核"
      />
      <AuditTraceableMetric
        label="已发布"
        :value="stats.published"
        unit="份"
        scope="合规报告台账中 status 为 PUBLISHED 的报告数"
        source-to="/audit/compliance/report"
        owner="编制部门（dept 字段）"
        note="摘要与关键指标见各报告详情抽屉"
      />
      <AuditTraceableMetric
        label="已归档"
        :value="stats.archived"
        unit="份"
        scope="合规报告台账中 status 为 ARCHIVED 的报告数"
        source-to="/audit/compliance/report"
        owner="编制部门（dept 字段）"
        note="按 status 字段归档标记统计，不含草稿与审核中报告"
      />
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="报告清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceReport) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无合规报告，可生成月度 / 季度 / 年度报告" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">生成报告</NButton>
              </template>
            </NEmpty>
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

    <!-- 生成报告 -->
    <NModal v-model:show="modal.show" preset="card" title="生成合规报告" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>
            报告类型
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.type" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            报告期
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.period" size="small" placeholder="如：2026 年 6 月" />
        </div>
        <div class="f-row">
          <label>编制部门</label>
          <NInput v-model:value="modal.form.dept" size="small" />
        </div>
        <div class="f-row span2">
          <label>态势摘要</label>
          <NInput v-model:value="modal.form.summary" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">生成草稿</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ TYPE_MAP[detail.item.type] }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>报告期</label>
            {{ detail.item.period }}
          </div>
          <div>
            <label>编制部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>报告类型</label>
            {{ TYPE_MAP[detail.item.type] }}
          </div>
        </div>

        <div class="d-block">
          <label>合规态势摘要</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>

        <div class="d-block">
          <label>关键指标（{{ detail.item.kpis.length }}）</label>
          <div v-if="detail.item.kpis.length" class="kpi-grid">
            <div v-for="(k, ki) in detail.item.kpis" :key="`${k.label}-${ki}`" class="kpi-cell">
              <NButton size="tiny" type="error" text class="kpi-del" @click="removeKpi(ki)">删除</NButton>
              <span class="kpi-value">{{ k.value }}</span>
              <span class="kpi-label">{{ k.label }}</span>
              <span class="kpi-trend" :class="trendClass(k.trend)">{{ TREND_MAP[k.trend] }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无关键指标，可在下方添加" size="small" />
          <div class="inline-add">
            <NInput v-model:value="newKpi.label" size="small" placeholder="指标名称" />
            <NInput v-model:value="newKpi.value" size="small" placeholder="数值" />
            <NSelect
              v-model:value="newKpi.trend"
              size="small"
              style="width: 96px"
              :options="[
                { label: '上升', value: 'UP' },
                { label: '下降', value: 'DOWN' },
                { label: '持平', value: 'FLAT' }
              ]"
            />
            <NButton size="small" type="primary" @click="addKpi">添加指标</NButton>
          </div>
        </div>

        <div class="d-block">
          <label>分节要点（{{ detail.item.sections.length }}）</label>
          <div v-if="detail.item.sections.length">
            <div v-for="(s, si) in detail.item.sections" :key="si" class="section">
              <div class="section-head">
                <div class="section-title">{{ s.title }}</div>
                <NButton size="tiny" type="error" text @click="removeSection(si)">删除分节</NButton>
              </div>
              <ul class="section-points">
                <li v-for="(p, pi) in s.points" :key="pi" class="point-row">
                  <span>{{ p }}</span>
                  <NButton size="tiny" type="error" text @click="removePoint(si, pi)">删除</NButton>
                </li>
              </ul>
              <div class="inline-add">
                <NInput
                  v-model:value="newPointMap[si]"
                  size="tiny"
                  placeholder="新增要点，回车提交"
                  @keyup.enter="addPoint(si)"
                />
                <NButton size="tiny" type="primary" @click="addPoint(si)">添加</NButton>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无分节要点，可在下方新增" size="small" />
          <div class="section-add">
            <NInput v-model:value="newSection.title" size="small" placeholder="分节标题，如：合规风险态势" />
            <NInput
              v-model:value="newSection.points"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="要点内容，每行一条（可留空后逐条添加）"
            />
            <NButton size="small" type="primary" block @click="addSection">新增分节</NButton>
          </div>
        </div>

        <div class="d-actions">
          <NButton size="small" type="primary" @click="exportReport(detail.item)">导出 Word 报告</NButton>
          <NButton v-if="detail.item.status === 'DRAFT'" size="small" type="primary" @click="submitReview(detail.item)">
            提交审核
          </NButton>
          <NButton v-if="detail.item.status === 'REVIEWING'" size="small" type="success" @click="publish(detail.item)">
            发布
          </NButton>
          <NButton v-if="detail.item.status === 'PUBLISHED'" size="small" type="warning" @click="archive(detail.item)">
            归档
          </NButton>
          <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeReport(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除报告</NButton>
            </template>
            确认删除该报告？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑报告信息"
      :fields="editFields"
      :row="editing"
      @save="saveReportEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规报告操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.inline-add {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.section-add {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  padding: 12px;
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.point-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.kpi-cell {
  position: relative;
}
.kpi-del {
  position: absolute;
  top: 4px;
  right: 4px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  max-width: 360px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  flex-wrap: wrap;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-export-bar {
  margin-top: 16px;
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
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
}
.kpi-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 11px;
  color: var(--pv-muted);
}
.kpi-trend {
  font-size: 11px;
}
.kpi-trend.up {
  color: var(--pv-success);
}
.kpi-trend.down {
  color: var(--pv-error);
}
.kpi-trend.flat {
  color: var(--pv-muted);
}
.section {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.section-title {
  color: var(--pv-text);
  font-weight: 600;
  margin-bottom: 6px;
}
.section-points {
  margin: 0;
  padding-left: 16px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
</style>
