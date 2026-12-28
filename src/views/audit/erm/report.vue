<script setup lang="ts">
// 20261226：需求追溯 FE-W14-06（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-ERM-07 全面风险管理报告。
// 报告期、报告名称、编制人、状态（草稿/审核中/已发布/已归档）、风险态势摘要与关键指标；
// 支持生成新一期报告（内存）、提交审核、发布、查看详情抽屉（分节要点）与筛选分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ErmReport, ReportStatus } from '../demo/ext/erm';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import AuditTraceableMetric from '../components/AuditTraceableMetric.vue';

defineOptions({ name: 'ErmReport' });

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
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

const STATUS_MAP: Record<ReportStatus, string> = {
  DRAFT: '草稿',
  REVIEWING: '审核中',
  PUBLISHED: '已发布',
  ARCHIVED: '已归档'
};

function statusTagType(s: ReportStatus): 'default' | 'info' | 'success' | 'warning' {
  if (s === 'REVIEWING') return 'info';
  if (s === 'PUBLISHED') return 'success';
  if (s === 'ARCHIVED') return 'warning';
  return 'default';
}

function indicatorTagType(status: string): 'error' | 'warning' | 'success' | 'info' {
  if (status === 'HIGH') return 'error';
  if (status === 'WARN') return 'warning';
  if (status === 'WATCH') return 'info';
  return 'success';
}

const columns = [
  { title: '编号', key: 'code', width: 150, render: (r: ErmReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告名称',
    key: 'title',
    minWidth: 200,
    render: (r: ErmReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  { title: '报告期', key: 'period', width: 130 },
  { title: '编制人', key: 'compiler', width: 100, render: (r: ErmReport) => r.compiler || '-' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ErmReport) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '发布时间',
    key: 'publishedAt',
    width: 130,
    render: (r: ErmReport) => h('span', { class: 'num' }, r.publishedAt || '-')
  },
  {
    title: '操作',
    key: 'ops',
    width: 240,
    render: (r: ErmReport) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'DRAFT') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => runAction(r, 'submitReview') },
            {
              trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '提交审核'),
              default: () => `确认提交「${r.title}」进入审核流程？`
            }
          )
        );
      }
      if (r.status === 'REVIEWING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => runAction(r, 'publish') },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '发布'),
              default: () => `确认发布「${r.title}」？发布后将生成正式报告并记录发布时间。`
            }
          )
        );
      }
      if (r.status === 'PUBLISHED') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => exportReportWord(r) }, () => '下载')
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => runAction(r, 'archive') },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '归档'),
              default: () => `确认归档「${r.title}」？归档后报告只读保留。`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const loading = ref(false);
const err = ref('');
const rows = ref<ErmReport[]>([]);
const total = ref(0);
const periods = ref<string[]>([]);
const stats = ref({ draft: 0, reviewing: 0, published: 0 });

const query = reactive({
  keyword: '',
  status: null as string | null,
  period: null as string | null,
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

/** 导出单期风险报告 Word（含摘要、关键指标、分节要点） */
function exportReportWord(r: ErmReport): void {
  const indicators = r.keyIndicators
    .map(
      k =>
        `<tr><td>${escapeHtml(k.name)}</td><td>${escapeHtml(k.value)} ${escapeHtml(k.unit)}</td><td>${escapeHtml(k.status)}</td></tr>`
    )
    .join('');
  const sections = r.sections
    .map(
      s =>
        `<h2>${escapeHtml(s.title)}</h2><ul>${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('') || '<li>暂无要点</li>'}</ul>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(r.title)}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}h2{font-size:13pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>${escapeHtml(r.title)}</h1>
<p>报告编号：${escapeHtml(r.code)}&emsp;报告期：${escapeHtml(r.period)}&emsp;编制人：${escapeHtml(r.compiler || '-')}&emsp;状态：${escapeHtml(STATUS_MAP[r.status])}</p>
<h2>一、风险态势摘要</h2><p>${escapeHtml(r.summary).replace(/\n/g, '<br/>')}</p>
<h2>二、关键指标</h2>
<table><thead><tr><th>指标</th><th>数值</th><th>状态</th></tr></thead><tbody>${indicators || '<tr><td colspan="3">暂无指标</td></tr>'}</tbody></table>
<h2>三、分节要点</h2>${sections || '<p>暂无分节要点</p>'}
<p style="margin-top:24px;">编制人：____________&emsp;审核人：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `全面风险管理报告-${r.code}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('风险管理报告 Word 已开始下载');
}

/** 导出报告台账 CSV（当前筛选全量） */
async function exportLedger(): Promise<void> {
  try {
    const page = await ermApi.report.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      period: query.period || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无报告可导出');
      return;
    }
    const header = ['编号', '报告名称', '报告期', '编制人', '状态', '创建时间', '发布时间'];
    const lines = list.map(r =>
      [r.code, r.title, r.period, r.compiler, STATUS_MAP[r.status], r.createdAt, r.publishedAt || '']
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `风险管理报告台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 期报告（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await ermApi.report.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      period: query.period || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
    await loadStats();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadStats(): Promise<void> {
  const page = await ermApi.report.page({ pageNum: 1, pageSize: 500 });
  const list = page.rows || [];
  periods.value = [...new Set(list.map(r => r.period))];
  stats.value = {
    draft: list.filter(r => r.status === 'DRAFT').length,
    reviewing: list.filter(r => r.status === 'REVIEWING').length,
    published: list.filter(r => r.status === 'PUBLISHED').length
  };
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.period = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ErmReport | null });

async function openDetail(r: ErmReport): Promise<void> {
  try {
    detail.item = await ermApi.report.detail(r.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 状态流转 ----------------

async function runAction(r: ErmReport, action: 'submitReview' | 'publish' | 'archive'): Promise<void> {
  try {
    if (action === 'submitReview') await ermApi.report.submitReview(r.id);
    if (action === 'publish') await ermApi.report.publish(r.id);
    if (action === 'archive') await ermApi.report.archive(r.id);
    toastOk('操作已完成');
    await load();
    if (detail.item?.id === r.id) detail.item = await ermApi.report.detail(r.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 生成新一期 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { period: '', title: '', compiler: '' }
});

function openCreate(): void {
  createModal.form = { period: '', title: '', compiler: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.period.trim()) {
    toastError('请填写报告期（如：2026 年第四季度）');
    return;
  }
  if (!createModal.form.title.trim()) {
    toastError('请填写报告名称');
    return;
  }
  if (!createModal.form.compiler.trim()) {
    toastError('请填写编制人');
    return;
  }
  createModal.saving = true;
  try {
    await ermApi.report.generate(createModal.form);
    toastOk('新一期报告草稿已生成');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// 20261227 L2-A：风险报告编辑/删除演示内存态收口（生成与审核发布归档流转沿用既有逻辑）
const reportStatusOptions = (Object.keys(STATUS_MAP) as ReportStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<ErmReport>(rows, {
  label: '全面风险报告',
  idPrefix: 'ERM-RPT',
  fields: [
    { key: 'title', label: '报告名称', required: true, span: true },
    { key: 'period', label: '报告期', required: true },
    { key: 'compiler', label: '编制人' },
    { key: 'status', label: '状态', type: 'select', options: reportStatusOptions }
  ],
  optionLabel: row => `${row.code} ${row.title}`,
  toForm: row => ({ title: row.title, period: row.period, compiler: row.compiler, status: row.status }),
  toPatch: values => ({
    title: String(values.title ?? ''),
    period: String(values.period ?? ''),
    compiler: String(values.compiler ?? ''),
    status: values.status as ReportStatus
  })
});
</script>

<template>
  <AuditPage title="全面风险管理报告" desc="风险态势摘要、关键指标与分节要点，报告编制、审核、发布与归档闭环">
    <PageAiAdvice page-key="erm/report" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.period"
          size="small"
          placeholder="报告期"
          clearable
          :options="periods.map(p => ({ label: p, value: p }))"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="报告状态"
          clearable
          :options="Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 报告名称 / 编制人"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">报告台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">生成新一期报告</NButton>
    </template>

    <div class="stats">
      <AuditTraceableMetric
        label="报告总数"
        :value="total"
        unit="份"
        scope="当前筛选条件下全面风险管理报告台账条目数，取自报告分页 total 字段"
        source-to="/audit/erm/report"
        owner="编制人（compiler 字段）"
        note="报告期取 period 字段，风险态势摘要与关键指标见详情抽屉"
      />
      <AuditTraceableMetric
        label="草稿"
        :value="stats.draft"
        unit="份"
        scope="全面风险管理报告台账全量记录中 status 为 DRAFT 的报告数"
        source-to="/audit/erm/report"
        owner="编制人（compiler 字段）"
        note="按状态统计，不改变本页当前筛选结果"
      />
      <AuditTraceableMetric
        label="审核中"
        :value="stats.reviewing"
        unit="份"
        scope="全面风险管理报告台账全量记录中 status 为 REVIEWING 的报告数"
        source-to="/audit/erm/report"
        owner="编制人（compiler 字段）"
        note="可在报告清单按「审核中」筛选核对"
      />
      <AuditTraceableMetric
        label="已发布"
        :value="stats.published"
        unit="份"
        scope="全面风险管理报告台账全量记录中 status 为 PUBLISHED 的报告数"
        source-to="/audit/erm/report"
        owner="编制人（compiler 字段）"
        note="发布时间见报告清单 publishedAt 字段"
      />
    </div>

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
          :row-key="(r: ErmReport) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无风险管理报告" size="small" />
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
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ detail.item.period }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>风险态势摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>

        <div class="block">
          <label>关键指标</label>
          <div v-if="detail.item.keyIndicators.length" class="kpi-chips">
            <div v-for="k in detail.item.keyIndicators" :key="k.name" class="kpi-chip">
              <NTag size="tiny" :bordered="false" :type="indicatorTagType(k.status)">{{ k.name }}</NTag>
              <span class="num-lg">
                {{ k.value }}
                <span class="unit">{{ k.unit }}</span>
              </span>
            </div>
          </div>
          <NEmpty v-else description="本期尚未汇总关键指标" size="small" />
        </div>

        <div class="block">
          <label>分节要点</label>
          <template v-if="detail.item.sections.length">
            <div v-for="section in detail.item.sections" :key="section.title" class="section">
              <div class="section-title">{{ section.title }}</div>
              <ul v-if="section.points.length" class="points">
                <li v-for="(p, i) in section.points" :key="i">{{ p }}</li>
              </ul>
              <NEmpty v-else description="本节暂无要点" size="small" />
            </div>
          </template>
          <NEmpty v-else description="暂无分节要点" size="small" />
        </div>

        <div class="d-grid">
          <div>
            <label>编制人</label>
            {{ detail.item.compiler || '-' }}
          </div>
          <div>
            <label>创建时间</label>
            {{ detail.item.createdAt }}
          </div>
          <div>
            <label>发布时间</label>
            {{ detail.item.publishedAt || '-' }}
          </div>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="exportReportWord(detail.item)">导出报告（Word）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 生成新一期 -->
    <NDrawer v-model:show="createModal.show" :width="520" placement="right">
      <NDrawerContent title="生成新一期报告" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>报告期</label>
            <NInput v-model:value="createModal.form.period" size="small" placeholder="如：2027 年第一季度" />
          </div>
          <div class="f-row span2">
            <label>报告名称</label>
            <NInput v-model:value="createModal.form.title" size="small" />
          </div>
          <div class="f-row span2">
            <label>编制人</label>
            <NInput v-model:value="createModal.form.compiler" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">生成草稿</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 20261227 L2-A：报告编辑/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      label="全面风险报告"
      :options="gapAOptions"
      v-model:selected-id="gapASelectedId"
      :show-create="false"
      edit-text="编辑报告"
      delete-text="删除报告"
      confirm-text="确认删除选中的全面风险报告？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据与审批轨迹。"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑全面风险报告"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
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
.block {
  margin-bottom: 16px;
}
.block label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.kpi-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.num-lg {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.unit {
  margin-left: 4px;
  font-size: 11px;
  color: var(--pv-muted);
  font-weight: 400;
}
.section {
  margin-bottom: 12px;
}
.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.points {
  margin: 0;
  padding-left: 16px;
  color: var(--pv-text-2);
  line-height: 1.6;
  font-size: 12px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
