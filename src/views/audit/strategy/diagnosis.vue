<script setup lang="ts">
// 20261225-chenweihua：W19-08 战略诊断。
// 诊断指标体系（财务 / 客户 / 运营 / 成长四维得分条）+ 问题诊断清单（维度 / 优先级 / 状态筛选 + 分页）；
// 诊断报告、问题详情抽屉、发起诊断内存操作与问题跟踪闭环。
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
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { c10StratOpsApi, stratOpsApi } from '../api/strat-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  DIAG_DIMENSION_MAP,
  DIAG_DIMENSION_OPTIONS,
  type DiagnosisDimension,
  type DiagnosisDimensionScore,
  type DiagnosisIssue,
  type DiagnosisIssueCmd,
  ISSUE_PRIORITY_MAP,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_MAP,
  type IssuePriority,
  type IssueStatus
} from '../demo/ext/strat-ops';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyDiagnosis' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function fileDate(): string {
  const d = new Date();
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}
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

// 演示态问题处理轨迹（模块级响应式，会话内保留）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(id: string, seed: TrailEntry[]): TrailEntry[] {
  if (!trailMap[id]) trailMap[id] = seed;
  return trailMap[id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  const list = trailMap[id];
  list.unshift({ at: nowText(), action, operator: '审计专员（演示）', note });
}

const loading = ref(false);
const err = ref('');
const dimensions = ref<DiagnosisDimensionScore[]>([]);
const issues = ref<DiagnosisIssue[]>([]);
const total = ref(0);

const query = reactive({
  dimension: null as DiagnosisDimension | null,
  priority: null as IssuePriority | null,
  status: null as IssueStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${total.value} 条`;
});

const statusOptions = Object.entries(ISSUE_STATUS_MAP).map(([value, label]) => ({ label, value }));

const summary = computed(() => {
  const dims = dimensions.value;
  const avg = dims.length ? Math.round((dims.reduce((s, d) => s + d.score, 0) / dims.length) * 10) / 10 : 0;
  const weakest = dims.length ? [...dims].sort((a, b) => a.score - b.score)[0] : null;
  const open = issues.value.filter(i => i.status !== 'CLOSED').length;
  return { avg, weakest, open, total: total.value };
});

function priorityTagType(p: IssuePriority): 'error' | 'warning' | 'success' {
  if (p === 'HIGH') return 'error';
  if (p === 'MEDIUM') return 'warning';
  return 'success';
}

function statusTagType(s: IssueStatus): 'warning' | 'info' | 'success' {
  if (s === 'OPEN') return 'warning';
  if (s === 'TRACKING') return 'info';
  return 'success';
}

function scoreTrack(score: number): number {
  return Math.min(100, Math.max(0, score));
}

async function loadDimensions(): Promise<void> {
  dimensions.value = await stratOpsApi.diagnosis.dimensions();
}

async function loadIssues(): Promise<void> {
  const page = await stratOpsApi.diagnosis.issuePage({
    dimension: query.dimension || undefined,
    priority: query.priority || undefined,
    status: query.status || undefined,
    keyword: query.keyword.trim() || undefined,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  issues.value = page.rows || [];
  total.value = page.total || 0;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadDimensions(), loadIssues()]);
    if (!issues.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await loadIssues();
    }
  } catch (e) {
    err.value = errText(e);
    issues.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  loadIssues();
}

function reset(): void {
  query.dimension = null;
  query.priority = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  loadIssues();
}

async function rerun(): Promise<void> {
  loading.value = true;
  try {
    await stratOpsApi.diagnosis.rerun();
    await Promise.all([loadDimensions(), loadIssues()]);
    toastOk('战略诊断已重新发起，指标评分已刷新');
  } catch (e) {
    toastError(e);
  } finally {
    loading.value = false;
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as DiagnosisIssue | null });

function openDetail(item: DiagnosisIssue): void {
  ensureTrail(item.id, [
    { at: item.foundAt, action: '诊断问题登记', operator: '审计组' },
    ...(item.status !== 'OPEN'
      ? [
          {
            at: item.foundAt,
            action: item.status === 'CLOSED' ? '问题闭环（演示初始状态）' : '转入跟踪（演示初始状态）',
            operator: '审计组'
          }
        ]
      : [])
  ]);
  detail.item = item;
  detail.show = true;
}

async function advanceIssue(item: DiagnosisIssue): Promise<void> {
  const next: IssueStatus = item.status === 'OPEN' ? 'TRACKING' : 'CLOSED';
  try {
    await stratOpsApi.diagnosis.issueStatus(item.id, next);
    pushTrail(
      item.id,
      next === 'CLOSED' ? '问题闭环' : '转入跟踪',
      `状态流转：${ISSUE_STATUS_MAP[item.status]} → ${ISSUE_STATUS_MAP[next]}`
    );
    toastOk(next === 'CLOSED' ? '问题已闭环，轨迹已记录' : '已转入跟踪，轨迹已记录');
    await loadIssues();
    if (detail.item && detail.item.id === item.id) detail.item = { ...detail.item, status: next };
  } catch (e) {
    toastError(e);
  }
}

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 真实下载 Word 可打开的 HTML 报告（Blob + a.download），禁止仅弹 toast 的占位导出 */
function exportReport(): void {
  const rowsHtml = issues.value
    .map(
      i => `<tr>
        <td>${escHtml(i.code)}</td><td>${escHtml(i.problem)}</td>
        <td>${escHtml(DIAG_DIMENSION_MAP[i.dimension])}</td>
        <td>${escHtml(ISSUE_PRIORITY_MAP[i.priority])}</td>
        <td>${escHtml(ISSUE_STATUS_MAP[i.status])}</td>
        <td>${escHtml(i.rootCause)}</td><td>${escHtml(i.suggestion)}</td>
      </tr>`
    )
    .join('');
  const dimsHtml = dimensions.value
    .map(d => `<tr><td>${escHtml(d.name)}</td><td>${d.score}</td><td>${d.target}</td><td>${escHtml(d.note)}</td></tr>`)
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>战略诊断报告</title>
<style>body{font-family:"Microsoft YaHei",sans-serif;font-size:12px;color:#222} h1{font-size:18px} h2{font-size:14px} table{border-collapse:collapse;width:100%;margin-bottom:12px} th,td{border:1px solid #999;padding:6px;text-align:left;vertical-align:top} th{background:#f2f2f2}</style></head>
<body>
<h1>战略诊断报告</h1>
<p>生成时间：${nowText()}（前端演示数据，仅用于审计演示）</p>
<h2>一、综合诊断结论</h2>
<p>综合诊断得分：${summary.value.avg} 分；短板维度：${escHtml(summary.value.weakest?.name ?? '-')}（${summary.value.weakest?.score ?? '-'} 分）；在跟踪问题 ${summary.value.open} 项 / 共 ${summary.value.total} 项。</p>
<p>${escHtml(
    `本次诊断覆盖财务、客户、运营、成长四个维度，综合得分 ${summary.value.avg} 分；短板集中在${
      summary.value.weakest ? summary.value.weakest.name : '各维度'
    }，建议按优先级跟踪根因整改与措施落地，并在下一诊断周期复核改进成效。`
  )}</p>
<h2>二、维度评分</h2>
<table><thead><tr><th>维度</th><th>得分</th><th>目标</th><th>说明</th></tr></thead><tbody>${dimsHtml}</tbody></table>
<h2>三、诊断问题清单（当前筛选结果 ${issues.value.length} 条）</h2>
<table><thead><tr><th>编号</th><th>问题</th><th>维度</th><th>优先级</th><th>状态</th><th>根因分析</th><th>建议措施</th></tr></thead><tbody>${rowsHtml}</tbody></table>
</body></html>`;
  downloadBlob(`战略诊断报告-${fileDate()}.doc`, html, 'application/msword;charset=utf-8');
  toastOk(`诊断报告已下载（${issues.value.length} 条问题，Word HTML）`);
}

// ---------------- 诊断问题新增 / 编辑 / 删除 / 导出 ----------------

const issueModal = reactive({ show: false, saving: false, editingId: '', form: emptyIssue() });

function emptyIssue(): DiagnosisIssueCmd {
  return {
    dimension: 'FINANCE',
    problem: '',
    rootCause: '',
    suggestion: '',
    priority: 'MEDIUM',
    status: 'OPEN'
  };
}

function openIssueCreate(): void {
  issueModal.editingId = '';
  issueModal.form = emptyIssue();
  issueModal.show = true;
}

function openIssueEdit(i: DiagnosisIssue): void {
  issueModal.editingId = i.id;
  issueModal.form = {
    dimension: i.dimension,
    problem: i.problem,
    rootCause: i.rootCause,
    suggestion: i.suggestion,
    priority: i.priority,
    status: i.status
  };
  issueModal.show = true;
}

async function submitIssue(): Promise<void> {
  const f = issueModal.form;
  const msg = requireFields([{ label: '诊断问题', value: f.problem }]);
  if (msg) {
    toastError(msg);
    return;
  }
  issueModal.saving = true;
  try {
    if (issueModal.editingId) {
      await c10StratOpsApi.diagnosis.issueUpdate(issueModal.editingId, f);
      toastOk('诊断问题已更新');
    } else {
      await c10StratOpsApi.diagnosis.issueCreate(f);
      toastOk('诊断问题已登记');
    }
    issueModal.show = false;
    await loadIssues();
    if (detail.item && detail.item.id === issueModal.editingId) {
      const fresh = issues.value.find(x => x.id === issueModal.editingId);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

async function removeIssue(i: DiagnosisIssue): Promise<void> {
  try {
    await c10StratOpsApi.diagnosis.issueRemove(i.id);
    toastOk(`问题 ${i.code} 已删除`);
    if (detail.item?.id === i.id) detail.show = false;
    await loadIssues();
  } catch (e) {
    toastError(e);
  }
}

async function exportIssuesCsv(): Promise<void> {
  try {
    const page = await stratOpsApi.diagnosis.issuePage({
      dimension: query.dimension || undefined,
      priority: query.priority || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `战略诊断问题-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '维度', render: (r: DiagnosisIssue) => DIAG_DIMENSION_MAP[r.dimension] },
        { title: '问题', key: 'problem' },
        { title: '根因', key: 'rootCause' },
        { title: '建议', key: 'suggestion' },
        { title: '优先级', render: (r: DiagnosisIssue) => ISSUE_PRIORITY_MAP[r.priority] },
        { title: '状态', render: (r: DiagnosisIssue) => ISSUE_STATUS_MAP[r.status] },
        { title: '发现日期', key: 'foundAt' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 项问题（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

// ---------------- 维度评分维护 ----------------

const dimModal = reactive({
  show: false,
  saving: false,
  key: null as DiagnosisDimension | null,
  form: { score: 0, target: 100, note: '' }
});

function openDimEdit(d: DiagnosisDimensionScore): void {
  dimModal.key = d.key;
  dimModal.form = { score: d.score, target: d.target, note: d.note };
  dimModal.show = true;
}

async function submitDim(): Promise<void> {
  if (!dimModal.key) return;
  if (dimModal.form.score < 0 || dimModal.form.score > 100 || dimModal.form.target < 0 || dimModal.form.target > 100) {
    toastError('得分与目标值必须在 0-100 之间');
    return;
  }
  dimModal.saving = true;
  try {
    await c10StratOpsApi.diagnosis.dimensionUpdate(dimModal.key, { ...dimModal.form });
    toastOk('维度评分已更新');
    dimModal.show = false;
    await loadDimensions();
  } catch (e) {
    toastError(e);
  } finally {
    dimModal.saving = false;
  }
}

const issueColumns = [
  { title: '问题编号', key: 'code', width: 108, render: (i: DiagnosisIssue) => h('span', { class: 'mono' }, i.code) },
  {
    title: '诊断问题',
    key: 'problem',
    minWidth: 180,
    render: (i: DiagnosisIssue) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(i) }, () => i.problem)
  },
  { title: '维度', key: 'dimension', width: 96, render: (i: DiagnosisIssue) => DIAG_DIMENSION_MAP[i.dimension] },
  {
    title: '根因分析',
    key: 'rootCause',
    minWidth: 180,
    render: (i: DiagnosisIssue) => h('span', { class: 'ellipsis', title: i.rootCause }, i.rootCause)
  },
  {
    title: '优先级',
    key: 'priority',
    width: 88,
    render: (i: DiagnosisIssue) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: priorityTagType(i.priority) },
        () => ISSUE_PRIORITY_MAP[i.priority]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (i: DiagnosisIssue) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(i.status) }, () => ISSUE_STATUS_MAP[i.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (i: DiagnosisIssue) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(i) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openIssueEdit(i) }, () => '编辑'),
        i.status === 'CLOSED'
          ? null
          : h(
              NPopconfirm,
              { onPositiveClick: () => advanceIssue(i) },
              {
                trigger: () =>
                  h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                    i.status === 'OPEN' ? '转入跟踪' : '闭环'
                  ),
                default: () => '确认推进该问题状态？操作将记录处理轨迹。'
              }
            ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeIssue(i) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除诊断问题 ${i.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="战略诊断" desc="财务 / 客户 / 运营 / 成长四维指标诊断；问题根因、建议措施与跟踪闭环纳入改进清单">
    <PageAiAdvice page-key="strategy/diagnosis" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.dimension"
          size="small"
          placeholder="诊断维度"
          clearable
          :options="DIAG_DIMENSION_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.priority"
          size="small"
          placeholder="优先级"
          clearable
          :options="ISSUE_PRIORITY_OPTIONS"
          class="w-100"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="跟踪状态"
          clearable
          :options="statusOptions"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="问题 / 根因 / 建议"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportIssuesCsv">导出问题 CSV</NButton>
      <NButton size="small" type="primary" :loading="loading" @click="rerun">发起诊断</NButton>
      <NButton size="small" type="primary" ghost @click="openIssueCreate">登记问题</NButton>
    </template>

    <div class="dim-grid">
      <div v-for="d in dimensions" :key="d.key" class="dim-card">
        <div class="dim-head">
          <span class="dim-name">{{ d.name }}</span>
          <span class="dim-head-right">
            <span class="dim-score">
              {{ d.score }}
              <i>/ {{ d.target }}</i>
            </span>
            <NButton size="tiny" text type="primary" @click="openDimEdit(d)">维护</NButton>
          </span>
        </div>
        <div class="dim-track">
          <i class="dim-fill" :class="{ low: d.score < 80 }" :style="{ width: `${scoreTrack(d.score)}%` }" />
        </div>
        <div class="dim-note">{{ d.note }}</div>
      </div>
      <NEmpty v-if="!dimensions.length" description="暂无诊断维度评分" size="small" />
    </div>

    <div class="card report-card">
      <div class="report-head">
        <div class="card-title">诊断报告</div>
        <NButton size="tiny" type="primary" ghost @click="exportReport">下载诊断报告</NButton>
      </div>
      <div class="report-body">
        <div class="report-row">
          <span class="report-k">综合诊断得分</span>
          <span class="report-v num">{{ summary.avg }} 分</span>
        </div>
        <div class="report-row">
          <span class="report-k">短板维度</span>
          <span class="report-v">
            {{ summary.weakest ? summary.weakest.name : '-' }}（{{ summary.weakest?.score ?? '-' }} 分）
          </span>
        </div>
        <div class="report-row">
          <span class="report-k">在跟踪问题</span>
          <span class="report-v">{{ summary.open }} 项 / 共 {{ summary.total }} 项</span>
        </div>
        <p class="report-text">
          本次诊断覆盖财务、客户、运营、成长四个维度，综合得分 {{ summary.avg }} 分； 短板集中在{{
            summary.weakest ? summary.weakest.name : '各维度'
          }}，建议按优先级跟踪根因整改与措施落地， 并在下一诊断周期复核改进成效。
        </p>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="issueColumns"
          :data="issues"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: DiagnosisIssue) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无诊断问题，可登记根因与改进建议" size="small">
              <NButton size="small" type="primary" @click="openIssueCreate">登记问题</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadIssues())">
          上一页
        </NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadIssues())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 问题详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.problem }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false">{{ DIAG_DIMENSION_MAP[detail.item.dimension] }}</NTag>
            <NTag size="small" :bordered="false" :type="priorityTagType(detail.item.priority)">
              {{ ISSUE_PRIORITY_MAP[detail.item.priority] }}优先级
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ISSUE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>诊断维度</label>
            {{ DIAG_DIMENSION_MAP[detail.item.dimension] }}
          </div>
          <div>
            <label>发现日期</label>
            {{ detail.item.foundAt }}
          </div>
          <div>
            <label>跟踪状态</label>
            {{ ISSUE_STATUS_MAP[detail.item.status] }}
          </div>
        </div>
        <div class="d-block">
          <label>根因分析</label>
          <p>{{ detail.item.rootCause || '-' }}</p>
        </div>
        <div class="d-block">
          <label>建议措施</label>
          <p>{{ detail.item.suggestion || '-' }}</p>
        </div>
        <div class="d-block">
          <label>处理轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </div>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton size="small" type="primary" @click="openIssueEdit(detail.item!)">编辑</NButton>
          <NPopconfirm v-if="detail.item.status !== 'CLOSED'" @positive-click="advanceIssue(detail.item)">
            <template #trigger>
              <NButton size="small" type="warning">
                {{ detail.item.status === 'OPEN' ? '转入跟踪' : '闭环问题' }}
              </NButton>
            </template>
            确认推进该问题状态？操作将记录处理轨迹。
          </NPopconfirm>
          <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeIssue(detail.item!)">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除</NButton>
            </template>
            确认删除该诊断问题？仅作用于演示内存态。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="issueModal.show"
      preset="card"
      :title="issueModal.editingId ? '编辑诊断问题' : '登记诊断问题'"
      style="width: 620px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>诊断维度</label>
          <NSelect v-model:value="issueModal.form.dimension" size="small" :options="DIAG_DIMENSION_OPTIONS" />
        </div>
        <div class="f-row">
          <label>优先级</label>
          <NSelect v-model:value="issueModal.form.priority" size="small" :options="ISSUE_PRIORITY_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            问题描述
            <i>*</i>
          </label>
          <NInput v-model:value="issueModal.form.problem" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>根因分析</label>
          <NInput v-model:value="issueModal.form.rootCause" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>建议措施</label>
          <NInput v-model:value="issueModal.form.suggestion" type="textarea" size="small" :rows="2" />
        </div>
        <div v-if="issueModal.editingId" class="f-row">
          <label>跟踪状态</label>
          <NSelect v-model:value="issueModal.form.status" size="small" :options="statusOptions" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="dimModal.show" preset="card" title="维护诊断维度评分" style="width: 480px">
      <div class="form-grid">
        <div class="f-row">
          <label>当前得分</label>
          <NInput v-model:number="dimModal.form.score" size="small" />
        </div>
        <div class="f-row">
          <label>目标值</label>
          <NInput v-model:number="dimModal.form.target" size="small" />
        </div>
        <div class="f-row span2">
          <label>维度说明</label>
          <NInput v-model:value="dimModal.form.note" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="dimModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="dimModal.saving" @click="submitDim">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="strategy/diagnosis" />
  </AuditPage>
</template>

<style scoped>
.dim-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.dim-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.dim-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.dim-name {
  font-size: 13px;
  color: var(--pv-text);
}
.dim-score {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dim-score i {
  font-style: normal;
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
.dim-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dim-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.dim-fill.low {
  background: rgb(var(--warning-color) / 0.8);
}
.dim-note {
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.dim-head-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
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
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.report-card {
  padding: 16px 20px;
}
.report-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.report-head .card-title {
  margin-bottom: 0;
}
.card-title {
  margin-bottom: 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.report-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.report-row {
  display: flex;
  align-items: baseline;
  gap: 16px;
  font-size: 12px;
}
.report-k {
  flex: 0 0 100px;
  color: var(--pv-muted);
}
.report-v {
  color: var(--pv-text);
}
.report-text {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.w-100 {
  width: 100px;
}
.w-110 {
  width: 110px;
}
.w-120 {
  width: 120px;
}
.w-220 {
  width: 220px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 220px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
</style>
