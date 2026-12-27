<script setup lang="ts">
// 20261225-chenweihua：FE-W28-10 数据质量监控。
// DQ 规则列表与执行结果；质量评分 SVG 环形仪表；问题清单；问题一键生成预警工单（内存生成并跳转）。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { WarnDqIssue, WarnDqResult, WarnDqRule } from '../demo/ext/warn-ops';

defineOptions({ name: 'AuditWarnDq' });

const router = useRouter();

const RESULT_MAP: Record<WarnDqResult, string> = { PASS: '通过', FAIL: '失败', WARN: '告警' };
const LEVEL_MAP: Record<string, string> = { CRITICAL: '严重', HIGH: '高', MEDIUM: '中', LOW: '低' };

function resultTagType(result: string): 'success' | 'error' | 'warning' {
  if (result === 'PASS') return 'success';
  if (result === 'FAIL') return 'error';
  return 'warning';
}

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'CRITICAL') return 'error';
  if (level === 'HIGH') return 'warning';
  if (level === 'MEDIUM') return 'info';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rules = ref<WarnDqRule[]>([]);
const selectedId = ref<string | null>(null);
const ticketLoadingId = ref('');

const selected = computed(() => rules.value.find(r => r.id === selectedId.value) || null);

const stats = computed(() => {
  const list = rules.value;
  const pass = list.filter(r => r.result === 'PASS').length;
  const fail = list.filter(r => r.result === 'FAIL').length;
  const warn = list.filter(r => r.result === 'WARN').length;
  const avg = list.length ? Math.round((list.reduce((acc, r) => acc + r.score, 0) / list.length) * 10) / 10 : 0;
  return { total: list.length, pass, fail, warn, avg };
});

// 环形仪表：半径 44，周长按 0-100 折算
const gauge = computed(() => {
  const score = selected.value?.score ?? 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.min(100, Math.max(0, score)) / 100);
  return { r, c, offset, score };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await warnOpsApi.dq.list();
    rules.value = list || [];
    if (!selectedId.value && rules.value.length) selectedId.value = rules.value[0].id;
  } catch (e) {
    err.value = errText(e);
    rules.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function pickRule(r: WarnDqRule): Promise<void> {
  selectedId.value = r.id;
}

async function createTicket(issue: WarnDqIssue): Promise<void> {
  if (!selected.value) return;
  ticketLoadingId.value = issue.id;
  try {
    const ticket = await warnOpsApi.dq.generateTicket(selected.value.id, issue.id);
    toastOk(`已生成整改工单 ${ticket.code}，可在工单台账跟踪处置`);
    router.push('/audit/warn/ticket');
  } catch (e) {
    toastError(e);
  } finally {
    ticketLoadingId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出全部 DQ 规则下的质量问题清单 CSV */
function exportIssues(): void {
  const rows = rules.value.flatMap(rule => rule.issues.map(issue => ({ rule, issue })));
  if (!rows.length) {
    toastError('当前没有可导出的质量问题');
    return;
  }
  const lines = [
    ['规则编号', '规则名称', '数据集', '质量维度', '问题编号', '级别', '关联对象', '问题描述'].map(csvCell).join(','),
    ...rows.map(({ rule, issue }) =>
      [
        rule.code,
        rule.name,
        rule.dataset,
        rule.dimension,
        issue.id,
        LEVEL_MAP[issue.level] || issue.level,
        issue.refCode,
        issue.desc
      ]
        .map(csvCell)
        .join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `数据质量问题清单-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${rows.length} 条质量问题`);
}

const ruleColumns = [
  { title: '规则编号', key: 'code', width: 128, render: (r: WarnDqRule) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'name',
    minWidth: 200,
    render: (r: WarnDqRule) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => pickRule(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.dataset)
      ])
  },
  { title: '维度', key: 'dimension', width: 96 },
  {
    title: '结果',
    key: 'result',
    width: 80,
    render: (r: WarnDqRule) =>
      h(NTag, { size: 'tiny', bordered: false, type: resultTagType(r.result) }, () => RESULT_MAP[r.result])
  },
  { title: '评分', key: 'score', width: 80, render: (r: WarnDqRule) => h('span', { class: 'num' }, String(r.score)) },
  {
    title: '问题数',
    key: 'issueCount',
    width: 90,
    render: (r: WarnDqRule) => h('span', { class: 'num' }, String(r.issueCount))
  }
];

function ruleRowClass(r: WarnDqRule): string {
  return selectedId.value === r.id ? 'active' : '';
}
</script>

<template>
  <AuditPage title="数据质量监控" desc="预警指标与业务主数据质量规则执行结果、评分仪表与问题整改工单联动">
    <template #actions>
      <NButton size="small" ghost type="primary" @click="exportIssues">导出问题 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">规则总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pass }}</span>
        <span class="stat-label">通过</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.fail }}</span>
        <span class="stat-label">失败</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.warn }}</span>
        <span class="stat-label">告警</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avg }}</span>
        <span class="stat-label">平均质量分</span>
      </div>
    </div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="ruleColumns"
            :data="rules"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WarnDqRule) => r.id"
            :row-class-name="ruleRowClass"
          >
            <template #empty>
              <NEmpty description="暂无数据质量规则" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="side">
        <div v-if="selected" class="card">
          <div class="panel-head">
            <span class="panel-title">{{ selected.name }}</span>
            <NTag size="small" :bordered="false" :type="resultTagType(selected.result)">
              {{ RESULT_MAP[selected.result] }}
            </NTag>
          </div>

          <div class="gauge-row">
            <svg viewBox="0 0 110 110" class="gauge">
              <circle :cx="55" :cy="55" :r="gauge.r" class="gauge-track" />
              <circle
                :cx="55"
                :cy="55"
                :r="gauge.r"
                class="gauge-fill"
                :stroke-dasharray="gauge.c"
                :stroke-dashoffset="gauge.offset"
              />
              <text x="55" y="52" text-anchor="middle" class="gauge-score">{{ gauge.score }}</text>
              <text x="55" y="68" text-anchor="middle" class="gauge-unit">质量分</text>
            </svg>
            <div class="gauge-meta">
              <div class="meta-row">
                <label>数据集</label>
                <span>{{ selected.dataset }}</span>
              </div>
              <div class="meta-row">
                <label>质量维度</label>
                <span>{{ selected.dimension }}</span>
              </div>
              <div class="meta-row">
                <label>阈值</label>
                <span>{{ selected.threshold }} 分</span>
              </div>
              <div class="meta-row">
                <label>最近执行</label>
                <span>{{ selected.lastRunAt }}</span>
              </div>
            </div>
          </div>

          <div class="block">
            <label>问题清单（{{ selected.issues.length }}）</label>
            <div v-if="selected.issues.length" class="issue-list">
              <div v-for="issue in selected.issues" :key="issue.id" class="issue-row">
                <div class="issue-main">
                  <div class="issue-head">
                    <NTag size="tiny" :bordered="false" :type="levelTagType(issue.level)">
                      {{ LEVEL_MAP[issue.level] }}
                    </NTag>
                    <span class="issue-ref">{{ issue.refCode }}</span>
                  </div>
                  <p class="issue-desc">{{ issue.desc }}</p>
                </div>
                <NPopconfirm @positive-click="createTicket(issue)">
                  <template #trigger>
                    <NButton size="small" type="primary" :loading="ticketLoadingId === issue.id">生成工单</NButton>
                  </template>
                  确认将该数据质量问题生成预警整改工单？生成后可在工单台账跟踪。
                </NPopconfirm>
              </div>
            </div>
            <NEmpty v-else description="未发现质量问题" size="small" />
          </div>
        </div>
        <div v-else><NEmpty description="暂无规则详情" size="small" /></div>
      </div>
    </div>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片撑满整列，避免底部留空 */
.side > .card {
  flex: 1 1 0;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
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
.dt :deep(.n-data-table-tr.active .n-data-table-td) {
  background: var(--pv-fill);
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.gauge-row {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 12px;
}
.gauge {
  width: 110px;
  height: 110px;
  flex: 0 0 110px;
}
.gauge-track {
  fill: none;
  stroke: var(--pv-fill);
  stroke-width: 10;
}
.gauge-fill {
  fill: none;
  stroke: rgb(var(--primary-color));
  stroke-width: 10;
  stroke-linecap: round;
  transform: rotate(-90deg);
  transform-origin: 50% 50%;
}
.gauge-score {
  font-size: 20px;
  font-weight: 600;
  fill: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.gauge-unit {
  font-size: 11px;
  fill: var(--pv-muted);
}
.gauge-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.meta-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
}
.meta-row label {
  color: var(--pv-muted);
}
.block {
  margin-bottom: 12px;
}
.block label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.issue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.issue-main {
  min-width: 0;
}
.issue-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.issue-ref {
  font-size: 11px;
  color: var(--pv-muted);
}
.issue-desc {
  margin: 6px 0 0;
  color: var(--pv-text-2);
  line-height: 1.55;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
