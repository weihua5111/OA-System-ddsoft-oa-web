<script setup lang="ts">
// 20261225-chenweihua：FE-W31-07 GRC 综合报告。
// 报告列表（状态 / 关键词 + 分页）+ 详情抽屉（五域评分条 + 摘要）+ 生成报告弹窗 + 真实 HTML 报告导出。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { GrcReport, ReportStatus } from '../demo/ext/grc-arch-main';
import { REPORT_STATUS_MAP, REPORT_STATUS_OPTIONS } from '../demo/ext/grc-arch-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import AuditTraceableMetric from '../components/AuditTraceableMetric.vue';

defineOptions({ name: 'AuditGrcReport' });

const loading = ref(false);
const err = ref('');
const rows = ref<GrcReport[]>([]);
const total = ref(0);

const query = reactive({ status: null as ReportStatus | null, keyword: '', pageNum: 1, pageSize: 10 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const statusTag: Record<ReportStatus, 'warning' | 'success' | 'default'> = {
  DRAFT: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'default'
};

const DOMAIN_SCORES: Array<{ key: keyof GrcReport['domainScores']; label: string }> = [
  { key: 'governance', label: '治理' },
  { key: 'risk', label: '风险' },
  { key: 'control', label: '内控' },
  { key: 'compliance', label: '合规' },
  { key: 'audit', label: '审计' }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchMainApi.report.page({
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-report', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<GrcReport | null>(null);

async function openDetail(item: GrcReport): Promise<void> {
  try {
    const fetched = await grcArchMainApi.report.detail(item.id);
    const [merged] = overlayList('c01-report', [fetched]);
    detail.value = merged ?? fetched;
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function publish(item: GrcReport): Promise<void> {
  try {
    await grcArchMainApi.report.publish(item.id);
    addTrace(traceScope('grc-report', item.id), '发布报告', item.name);
    toastOk('报告已发布');
    await load();
    if (detail.value) {
      const fetched = await grcArchMainApi.report.detail(detail.value.id);
      const [merged] = overlayList('c01-report', [fetched]);
      detail.value = merged ?? fetched;
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 台账导出 ----------------

const editModal = reactive({
  show: false,
  editId: '',
  form: {
    name: '',
    period: '',
    score: 0,
    summary: '',
    domainScores: { governance: 0, risk: 0, control: 0, compliance: 0, audit: 0 } as GrcReport['domainScores']
  }
});

function openEdit(item: GrcReport): void {
  editModal.editId = item.id;
  editModal.form = {
    name: item.name,
    period: item.period,
    score: item.score,
    summary: item.summary,
    domainScores: { ...item.domainScores }
  };
  editModal.show = true;
}

function submitEdit(): void {
  const origin = detail.value ?? rows.value.find(r => r.id === editModal.editId);
  if (!origin) return;
  const f = editModal.form;
  if (!f.name.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!f.period.trim()) {
    toastError('请填写报告期次');
    return;
  }
  if (f.score === null || f.score < 0 || f.score > 100) {
    toastError('综合评分需为 0-100');
    return;
  }
  const updated: GrcReport = {
    ...origin,
    name: f.name.trim(),
    period: f.period.trim(),
    score: Number(f.score),
    summary: f.summary.trim(),
    domainScores: { ...f.domainScores }
  };
  overlayUpsert('c01-report', updated, true);
  addTrace(traceScope('grc-report', updated.id), '编辑报告', `${updated.name}（综合评分 ${updated.score}）`);
  if (detail.value?.id === updated.id) detail.value = updated;
  editModal.show = false;
  toastOk('报告已更新（演示内存态，刷新复位）');
  load();
}

async function removeReport(item: GrcReport): Promise<void> {
  overlayRemove('c01-report', item.id);
  addTrace(traceScope('grc-report', item.id), '删除报告', item.name);
  toastOk('报告已删除（演示内存态，刷新复位）');
  if (detail.value?.id === item.id) detailShow.value = false;
  await load();
}

const ledgerColumns: C01Column<GrcReport>[] = [
  { title: '编号', key: 'code' },
  { title: '报告名称', key: 'name' },
  { title: '期次', key: 'period' },
  { title: '综合评分', key: 'score', format: r => (r.score > 0 ? r.score : '待评分') },
  { title: '状态', key: 'status', format: r => REPORT_STATUS_MAP[r.status] },
  { title: '生成时间', key: 'generatedAt' },
  { title: '摘要', key: 'summary' }
];

async function exportLedger(): Promise<void> {
  try {
    const page = await grcArchMainApi.report.page({
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-report', page.rows || []);
    const count = exportCsv(`GRC综合报告台账-${fileStamp()}`, ledgerColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条报告台账（CSV）；单份报告可在详情导出 HTML`);
  } catch (e) {
    toastError(e);
  }
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 真实导出：生成可直接用 Word/浏览器打开的独立 HTML 报告并触发下载 */
function exportReport(item: GrcReport): void {
  const scoreRows = DOMAIN_SCORES.map(
    d =>
      `<tr><td>${d.label}评分</td><td style="text-align:right">${
        item.domainScores[d.key] > 0 ? item.domainScores[d.key] : '待评分'
      }</td></tr>`
  ).join('');
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(item.name)} - ${escapeHtml(item.code)}</title>
<style>
  body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #1f2937; margin: 32px; line-height: 1.7; }
  h1 { font-size: 20px; text-align: center; margin-bottom: 4px; }
  .sub { text-align: center; color: #6b7280; font-size: 12px; margin-bottom: 24px; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 13px; }
  th, td { border: 1px solid #d1d5db; padding: 8px 12px; text-align: left; }
  th { background: #f3f4f6; width: 160px; }
  .score { font-size: 28px; font-weight: 700; color: #1d4ed8; text-align: center; margin: 16px 0; }
  .summary { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; white-space: pre-wrap; }
  .foot { margin-top: 28px; color: #9ca3af; font-size: 12px; text-align: right; }
</style>
</head>
<body>
  <h1>${escapeHtml(item.name)}</h1>
  <div class="sub">报告编号：${escapeHtml(item.code)} | 报告期次：${escapeHtml(item.period)} | 状态：${
    REPORT_STATUS_MAP[item.status]
  }</div>
  <div class="score">综合评分：${item.score > 0 ? item.score : '待评分'}</div>
  <table>
    <thead><tr><th>评价维度</th><th style="text-align:right">得分</th></tr></thead>
    <tbody>${scoreRows}</tbody>
  </table>
  <h3>报告摘要</h3>
  <div class="summary">${escapeHtml(item.summary)}</div>
  <div class="foot">生成时间：${escapeHtml(item.generatedAt)} | 导出时间：${dayjs().format(
    'YYYY-MM-DD HH:mm:ss'
  )} | DDSOFT-OA 内控审计演示态</div>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `GRC综合报告-${item.code}-${dayjs().format('YYYYMMDDHHmm')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`报告「${item.name}」已导出为 HTML 文件`);
}

function currentPeriod(): string {
  const d = dayjs();
  return `${d.year()} 年第 ${Math.floor(d.month() / 3) + 1} 季度`;
}

// ---------------- 生成报告 ----------------

const modal = reactive({ show: false, saving: false, form: { name: '', period: '' } });

function openCreate(): void {
  modal.form = { name: '', period: currentPeriod() };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!modal.form.period.trim()) {
    toastError('请填写报告期次');
    return;
  }
  modal.saving = true;
  try {
    await grcArchMainApi.report.generate({ name: modal.form.name.trim(), period: modal.form.period.trim() });
    toastOk('报告已生成，待评分后发布');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (item: GrcReport) => h('span', { class: 'mono' }, item.code) },
  {
    title: '报告名称',
    key: 'name',
    minWidth: 200,
    render: (item: GrcReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  { title: '期次', key: 'period', width: 130 },
  {
    title: '综合评分',
    key: 'score',
    width: 100,
    render: (item: GrcReport) =>
      item.score > 0 ? h('span', { class: 'num' }, String(item.score)) : h('span', { class: 'empty-inline' }, '待评分')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: GrcReport) =>
      h(NTag, { size: 'small', bordered: false, type: statusTag[item.status] }, () => REPORT_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (item: GrcReport) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑')
      ];
      if (item.status === 'DRAFT' && item.score > 0) {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => publish(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '发布'),
              default: () => '确认发布该综合报告？发布后状态将变更为已发布。'
            }
          )
        );
      }
      btns.push(
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => exportReport(item) }, () => '导出')
      );
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReport(item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除报告「${item.name}」？`
          }
        )
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="GRC 综合报告" desc="治理、风险、内控、合规、审计五域综合评分与阶段性报告汇总">
    <PageAiAdvice page-key="grc/report" />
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
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="报告名 / 期次 / 编号"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">导出台账 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增报告</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="trace-strip">
      <AuditTraceableMetric
        label="报告台账条目数"
        :value="total"
        unit="份"
        scope="当前状态 / 关键词筛选下 GRC 综合报告台账条目数，取自分页 total 字段"
        source-to="/audit/grc/report"
        owner="报告生成留痕（generatedAt 字段，未单列责任人）"
        note="五域评分与报告摘要见各报告详情抽屉"
      />
      <AuditTraceableMetric
        label="本页已发布数"
        :value="rows.filter(r => r.status === 'PUBLISHED').length"
        unit="份"
        :scope="`当前页 ${rows.length} 份报告中 status 为 PUBLISHED 的数量，随分页与筛选变化`"
        source-to="/audit/grc/report"
        owner="报告生成留痕（generatedAt 字段，未单列责任人）"
        note="按状态列筛选「已发布」可逐条复核"
      />
    </div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="820"
          :row-key="(r: GrcReport) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无综合报告" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="600" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ REPORT_STATUS_MAP[detail.status] }}
            </NTag>
            <span>{{ detail.period }}</span>
            <span>生成于 {{ detail.generatedAt }}</span>
          </div>
        </div>

        <div class="score-panel">
          <div v-for="d in DOMAIN_SCORES" :key="d.key" class="score-row">
            <span class="score-label">{{ d.label }}</span>
            <div class="score-bar">
              <span class="score-fill" :style="{ width: detail.domainScores[d.key] + '%' }"></span>
            </div>
            <span class="num">{{ detail.domainScores[d.key] > 0 ? detail.domainScores[d.key] : '—' }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>报告摘要</label>
          <p>{{ detail.summary }}</p>
        </div>

        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.id" entity="grc-report" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" @click="exportReport(detail)">导出 HTML</NButton>
            <NButton size="small" @click="openEdit(detail)">编辑</NButton>
            <NPopconfirm v-if="detail.status === 'DRAFT' && detail.score > 0" @positive-click="publish(detail)">
              <template #trigger>
                <NButton size="small" type="success">发布报告</NButton>
              </template>
              确认发布该综合报告？发布后状态将变更为已发布。
            </NPopconfirm>
            <NTag v-else-if="detail.status !== 'DRAFT'" size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ REPORT_STATUS_MAP[detail.status] }}
            </NTag>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="editModal.show" preset="card" title="编辑综合报告" :style="{ width: '620px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>
            报告期次
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.period" size="small" />
        </div>
        <div class="f-row">
          <label>综合评分（0-100）</label>
          <NInputNumber
            v-model:value="editModal.form.score"
            size="small"
            :min="0"
            :max="100"
            :precision="0"
            style="width: 100%"
          />
        </div>
        <div v-for="d in DOMAIN_SCORES" :key="d.key" class="f-row">
          <label>{{ d.label }}域评分</label>
          <NInputNumber
            v-model:value="editModal.form.domainScores[d.key]"
            size="small"
            :min="0"
            :max="100"
            :precision="0"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>报告摘要</label>
          <NInput v-model:value="editModal.form.summary" type="textarea" :rows="4" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '480px' }" title="生成综合报告">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" placeholder="如：2026 年第四季度 GRC 运行报告" />
        </div>
        <div class="f-row span2">
          <label>
            报告期次
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.period" size="small" placeholder="如：2026 年第四季度" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">生成</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.trace-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.tbl .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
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
.score-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}
.score-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.score-label {
  flex: 0 0 44px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.score-bar {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.score-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
  line-height: 1.6;
  white-space: pre-wrap;
}
.d-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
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
