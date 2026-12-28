<script setup lang="ts">
// 20261226：需求追溯 FE-W38-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W38-02 SoD 年度自评、抽查与看板。
// 自评（覆盖率 / 设计有效 / 冲突闭环 / 得分 / 等级）+ 抽查任务 + HR 考核抄送台账；时间节点条；提交 / 出具报告为内存操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import { sodxApi } from '../api/sodx-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { HrCopy, SampleTask, SelfEval } from '../demo/ext/sodx-core';

defineOptions({ name: 'SodAssess' });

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

const loading = ref(false);
const err = ref('');
const tab = ref('self');
const selfEvals = ref<SelfEval[]>([]);
const samples = ref<SampleTask[]>([]);
const hrCopies = ref<HrCopy[]>([]);
const summary = reactive({ units: 0, submitted: 0, reported: 0, avgScore: 0, openConflict: 0, closedConflict: 0 });

const STATUS_MAP = { DRAFT: '未提交', SUBMITTED: '已提交', REPORTED: '已出具报告' } as const;
const GRADE_MAP = { A: 'A', B: 'B', C: 'C', D: 'D' } as const;

const STATUS_TAG_TYPE: Record<SelfEval['status'], 'warning' | 'info' | 'success'> = {
  DRAFT: 'warning',
  SUBMITTED: 'info',
  REPORTED: 'success'
};
const GRADE_TAG_TYPE: Record<SelfEval['grade'], 'success' | 'info' | 'warning' | 'error'> = {
  A: 'success',
  B: 'info',
  C: 'warning',
  D: 'error'
};
const SAMPLE_TAG_TYPE: Record<SampleTask['status'], 'success' | 'warning'> = {
  DONE: 'success',
  RUNNING: 'warning'
};
function statusTagType(s: SelfEval['status']): 'warning' | 'info' | 'success' {
  return STATUS_TAG_TYPE[s];
}
function gradeTagType(g: SelfEval['grade']): 'success' | 'info' | 'warning' | 'error' {
  return GRADE_TAG_TYPE[g];
}
function sampleTagType(s: SampleTask['status']): 'success' | 'warning' {
  return SAMPLE_TAG_TYPE[s];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [selfList, sampleList, copyList, sum] = await Promise.all([
      sodxApi.assess.selfEval(),
      sodxApi.assess.samples(),
      sodxApi.assess.hrCopies(),
      sodxApi.assess.summary()
    ]);
    selfEvals.value = selfList;
    samples.value = sampleList;
    hrCopies.value = copyList;
    Object.assign(summary, sum);
  } catch (e) {
    err.value = errText(e);
    selfEvals.value = [];
    samples.value = [];
    hrCopies.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function submit(item: SelfEval): Promise<void> {
  try {
    await sodxApi.assess.submit(item.id);
    toastOk('自评表已提交');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function report(item: SelfEval): Promise<void> {
  try {
    await sodxApi.assess.report(item.id);
    toastOk('体检报告已出具，并进入 HR 抄送流程');
    await load();
  } catch (e) {
    toastError(e);
  }
}

/** 已出具报告的单位可下载 Word 体检报告（真实 Blob 下载） */
function downloadEvalReport(item: SelfEval): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>SoD 年度自评体检报告 ${escapeHtml(item.unit)}</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}table{border-collapse:collapse;width:100%;}td,th{border:1px solid #333;padding:6px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>职责分离（SoD）年度自评体检报告</h1>
<table>
<tr><th>参评单位</th><td>${escapeHtml(item.unit)}</td><th>自评等级</th><td>${escapeHtml(item.grade)}</td></tr>
<tr><th>覆盖率</th><td>${item.coverage.toFixed(1)}%</td><th>设计有效率</th><td>${item.designValid.toFixed(1)}%</td></tr>
<tr><th>冲突数 / 已闭环</th><td>${item.conflictCount} / ${item.closedCount}</td><th>自评得分</th><td>${item.score.toFixed(1)}</td></tr>
<tr><th>负责人</th><td>${escapeHtml(item.owner)}</td><th>最近更新</th><td>${escapeHtml(item.updatedAt)}</td></tr>
<tr><th>自评说明</th><td colspan="3">${escapeHtml(item.note)}</td></tr>
</table>
<p style="margin-top:24px;">审计部（盖章）：____________&emsp;&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `SoD自评体检报告-${item.unit}-${dayjs().format('YYYYMMDD')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('体检报告 Word 已开始下载');
}

const sortedSelf = computed(() => [...selfEvals.value].sort((a, b) => b.score - a.score));

/** 按当前 Tab 导出 CSV 台账 */
function exportCurrentCsv(): void {
  const stamp = dayjs().format('YYYYMMDD-HHmm');
  if (tab.value === 'self') {
    const header = [
      '参评单位',
      '覆盖率(%)',
      '设计有效率(%)',
      '冲突数',
      '已闭环',
      '自评得分',
      '等级',
      '状态',
      '负责人',
      '更新时间',
      '说明'
    ];
    const lines = sortedSelf.value.map(r =>
      [
        r.unit,
        r.coverage,
        r.designValid,
        r.conflictCount,
        r.closedCount,
        r.score.toFixed(1),
        r.grade,
        STATUS_MAP[r.status],
        r.owner,
        r.updatedAt,
        r.note
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `SoD单位自评台账-${stamp}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
  } else if (tab.value === 'sample') {
    const header = ['抽查任务', '选样规则', '被抽单位', '底稿问题', '评分', '负责人', '状态', '更新时间'];
    const lines = samples.value.map(r =>
      [
        r.name,
        r.rule,
        r.units,
        r.issues,
        r.score.toFixed(1),
        r.owner,
        r.status === 'DONE' ? '已完成' : '进行中',
        r.updatedAt
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `SoD抽查任务台账-${stamp}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
  } else {
    const header = ['参评单位', '得分', '等级', '抄送时间', '接收部门', '抄送渠道'];
    const lines = hrCopies.value.map(r =>
      [r.unit, r.score.toFixed(1), r.grade, r.copiedAt, r.receiver, r.channel].map(csvCell).join(',')
    );
    downloadBlob(
      `SoD-HR抄送台账-${stamp}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
  }
  toastOk('台账 CSV 已开始下载');
}

const timeline = computed(() => {
  const y = dayjs().year();
  return [
    { date: `${y}.11.30`, label: '年度自评截止', note: '各单位完成 SoD 自评表填报并提交' },
    { date: `${y}.12.31`, label: '抽查完成', note: '审计部按选样规则完成底稿抽查与评分' },
    { date: `次年 ${y + 1}.4.10`, label: 'HR 抄送', note: '体检结果与等级抄送人力资源部纳入考核' }
  ];
});

function renderMetric(value: number, suffix: string): ReturnType<typeof h> {
  return h('div', { class: 'metric' }, [
    h('div', { class: 'metric-track' }, [h('div', { class: 'metric-fill', style: { width: `${value}%` } })]),
    h('span', { class: 'metric-num' }, `${value.toFixed(1)}${suffix}`)
  ]);
}

const selfColumns = [
  {
    title: '参评单位',
    key: 'unit',
    minWidth: 180,
    render: (r: SelfEval) =>
      h('div', [h('div', { class: 'unit-name' }, r.unit), h('div', { class: 'sub-text' }, r.note)])
  },
  { title: '覆盖率', key: 'coverage', width: 130, render: (r: SelfEval) => renderMetric(r.coverage, '%') },
  { title: '设计有效', key: 'designValid', width: 130, render: (r: SelfEval) => renderMetric(r.designValid, '%') },
  {
    title: '冲突 / 闭环',
    key: 'conflict',
    width: 110,
    render: (r: SelfEval) => h('span', { class: 'num' }, `${r.conflictCount} / ${r.closedCount}`)
  },
  { title: '自评得分', key: 'score', width: 130, render: (r: SelfEval) => renderMetric(r.score, '') },
  {
    title: '等级',
    key: 'grade',
    width: 70,
    render: (r: SelfEval) =>
      h(NTag, { size: 'tiny', bordered: false, type: gradeTagType(r.grade) }, () => GRADE_MAP[r.grade])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: SelfEval) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (r: SelfEval) => {
      if (r.status === 'DRAFT') {
        return h(
          NPopconfirm,
          { onPositiveClick: () => submit(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '提交自评'),
            default: () => `确认提交「${r.unit}」年度自评表？提交后将进入审计出具报告环节。`
          }
        );
      }
      if (r.status === 'SUBMITTED') {
        return h(
          NPopconfirm,
          { onPositiveClick: () => report(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '出具报告'),
            default: () => `确认出具「${r.unit}」SoD 体检报告？出具后将同步进入 HR 抄送流程。`
          }
        );
      }
      return h('div', { class: 'ops-line' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => downloadEvalReport(r) },
          () => '下载报告'
        ),
        h('span', { class: 'sub-text' }, '已抄送 HR')
      ]);
    }
  }
];

const sampleColumns = [
  {
    title: '抽查任务',
    key: 'name',
    minWidth: 180,
    render: (r: SampleTask) =>
      h('div', [h('div', { class: 'unit-name' }, r.name), h('div', { class: 'sub-text' }, `更新于 ${r.updatedAt}`)])
  },
  { title: '选样规则', key: 'rule', width: 260, render: (r: SampleTask) => h('span', { class: 'ellipsis' }, r.rule) },
  { title: '被抽单位', key: 'units', width: 150 },
  {
    title: '底稿问题',
    key: 'issues',
    width: 90,
    render: (r: SampleTask) => h('span', { class: 'num' }, `${r.issues} 项`)
  },
  {
    title: '评分',
    key: 'score',
    width: 90,
    render: (r: SampleTask) => h('span', { class: 'num' }, r.score.toFixed(1))
  },
  { title: '负责人', key: 'owner', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: SampleTask) =>
      h(NTag, { size: 'tiny', bordered: false, type: sampleTagType(r.status) }, () =>
        r.status === 'DONE' ? '已完成' : '进行中'
      )
  }
];

const hrColumns = [
  { title: '参评单位', key: 'unit', minWidth: 160 },
  { title: '得分', key: 'score', width: 100, render: (r: HrCopy) => h('span', { class: 'num' }, r.score.toFixed(1)) },
  {
    title: '等级',
    key: 'grade',
    width: 70,
    render: (r: HrCopy) =>
      h(NTag, { size: 'tiny', bordered: false, type: gradeTagType(r.grade as SelfEval['grade']) }, () => r.grade)
  },
  { title: '抄送时间', key: 'copiedAt', width: 150, render: (r: HrCopy) => h('span', { class: 'num' }, r.copiedAt) },
  { title: '接收部门', key: 'receiver', width: 130 },
  { title: '抄送渠道', key: 'channel', minWidth: 120 }
];
</script>

<template>
  <AuditPage
    title="SoD 年度自评与抽查"
    desc="不相容职务分离年度自评、审计抽查与 HR 考核抄送：覆盖率、设计有效性、冲突闭环情况与等级 A–D 跟踪"
  >
    <PageAiAdvice page-key="sod/assess" />
    <template #actions>
      <GapBReadonlyBadge
        reason="SoD 年度自评看板：自评、抽查任务与 HR 考核抄送数据由年度评估流程与扫描生成，本页仅提供查询、导出及既有「提交自评 / 出具报告」状态流转（均有二次确认），不提供手工新增、编辑、删除，避免破坏评估口径与跨模块引用。"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCurrentCsv">导出台账（CSV）</NButton>
    </template>

    <div v-if="timeline.length" class="timeline">
      <div v-for="(node, idx) in timeline" :key="node.date" class="timeline-node">
        <div class="timeline-dot">{{ idx + 1 }}</div>
        <div class="timeline-body">
          <div class="timeline-date">{{ node.date }}</div>
          <div class="timeline-label">{{ node.label }}</div>
          <div class="timeline-note">{{ node.note }}</div>
        </div>
      </div>
    </div>
    <NEmpty v-else description="暂无评估节点" size="small" />

    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-label">参评单位</div>
        <div class="kpi-value">{{ summary.units }}</div>
        <div class="kpi-sub">纳入年度 SoD 自评范围</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">已提交 / 已出报告</div>
        <div class="kpi-value">{{ summary.submitted }} / {{ summary.reported }}</div>
        <div class="kpi-sub">未提交单位需在截止前完成填报</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">平均得分</div>
        <div class="kpi-value">{{ summary.avgScore.toFixed(1) }}</div>
        <div class="kpi-sub">按单位自评得分加权汇总</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">未闭环冲突</div>
        <div class="kpi-value">{{ summary.openConflict }}</div>
        <div class="kpi-sub">已闭环 {{ summary.closedConflict }} 项</div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NTabs v-model:value="tab" type="line" size="small">
          <!-- 自评 -->
          <NTabPane name="self" :tab="`单位自评（${selfEvals.length}）`">
            <NDataTable
              class="dt"
              :columns="selfColumns"
              :data="sortedSelf"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1000"
              :row-key="(r: SelfEval) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无单位自评记录" size="small" />
              </template>
            </NDataTable>
          </NTabPane>

          <!-- 抽查 -->
          <NTabPane name="sample" :tab="`抽查任务（${samples.length}）`">
            <NDataTable
              class="dt"
              :columns="sampleColumns"
              :data="samples"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="950"
              :row-key="(r: SampleTask) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无抽查任务" size="small" />
              </template>
            </NDataTable>
          </NTabPane>

          <!-- HR 抄送 -->
          <NTabPane name="hr" :tab="`HR 抄送台账（${hrCopies.length}）`">
            <NDataTable
              class="dt"
              :columns="hrColumns"
              :data="hrCopies"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="730"
              :row-key="(r: HrCopy) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无 HR 抄送记录" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
        </NTabs>
      </NSpin>
    </div>
  </AuditPage>
</template>

<style scoped>
.timeline {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.timeline-node {
  display: flex;
  gap: 12px;
  min-width: 0;
}
.timeline-dot {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--pv-primary-softer);
  color: var(--pv-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
}
.timeline-body {
  min-width: 0;
}
.timeline-date {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.timeline-label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.timeline-note {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.unit-name) {
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.sub-text),
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops-line) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.metric) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 56px;
  align-items: center;
  gap: 10px;
}
.dt :deep(.metric-track) {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.metric-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.metric-num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .timeline {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
