<script setup lang="ts">
// 20261226：需求追溯 FE-W05-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-I04 整改总览看板。
// KPI（总数 / 整改中 / 待验收 / 已销号 / 逾期 / 完成率）；按单位整改率排名、按类别分布堆叠条、
// 按月整改趋势折线；逾期清单可下钻整改跟踪；支持年度 / 单位筛选与真实 CSV 导出。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';
import PanelCard from '../components/PanelCard.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ISSUE_STATUS_MAP, issueStatusTagType } from '../demo/ext/remediation-ext';
import type { Issue, IssueStatus } from '../demo/ext/remediation-ext';
import { c05Advice } from '../demo/ext/depth-C05';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRemedyDashboard' });

const aiAdvice = c05Advice('remediation/dashboard');

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<Issue[]>([]);

const query = reactive({ year: '2026' as string, unit: null as string | null });
const allUnits = ref<string[]>([]);

const unitOptions = computed(() => allUnits.value.map(u => ({ label: u, value: u })));

const yearOptions = computed(() => {
  const years = [...new Set(rows.value.map(i => i.createdAt.slice(0, 4)))].sort().reverse();
  return [{ label: '全部年度', value: 'ALL' }, ...years.map(y => ({ label: `${y} 年`, value: y }))];
});

const filtered = computed(() =>
  rows.value.filter(i => {
    if (query.unit && i.unit !== query.unit) return false;
    if (query.year && query.year !== 'ALL' && !i.createdAt.startsWith(query.year)) return false;
    return true;
  })
);

// KPI 随年度 / 单位筛选从演示数据实时派生，避免与列表口径脱节
const kpi = computed(() => {
  const list = filtered.value;
  const closed = list.filter(i => i.status === 'CLOSED' || i.status === 'ACCEPTED').length;
  const overdue = list.filter(i => i.status === 'OVERDUE').length;
  return {
    total: list.length,
    fixing: list.filter(i => i.status === 'FIXING').length,
    pendingAccept: list.filter(i => i.status === 'PENDING_ACCEPT').length,
    closed,
    overdue,
    completionRate: list.length ? Math.round((closed / list.length) * 100) : 0
  };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await remediationApi.issue.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
    allUnits.value = [...new Set(rows.value.map(i => i.unit))];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function reload(): void {
  load();
}

// ---------------- 按单位整改率排名 ----------------

const unitRank = computed(() => {
  const map = new Map<string, { unit: string; total: number; closed: number; rate: number }>();
  filtered.value.forEach(i => {
    const cur = map.get(i.unit) || { unit: i.unit, total: 0, closed: 0, rate: 0 };
    cur.total += 1;
    if (i.status === 'CLOSED' || i.status === 'ACCEPTED') cur.closed += 1;
    map.set(i.unit, cur);
  });
  return [...map.values()]
    .map(v => ({ ...v, rate: v.total ? Math.round((v.closed / v.total) * 100) : 0 }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 8);
});

// ---------------- 按类别分布（堆叠条） ----------------

const BUCKETS: Array<{ key: string; label: string; color: string; match: (s: IssueStatus) => boolean }> = [
  { key: 'closed', label: '已销号/验收', color: '#2f9e6e', match: s => s === 'CLOSED' || s === 'ACCEPTED' },
  { key: 'fixing', label: '整改中', color: '#d99a1c', match: s => s === 'FIXING' },
  { key: 'pending', label: '待验收', color: '#5b7bb5', match: s => s === 'PENDING_ACCEPT' },
  { key: 'overdue', label: '已逾期', color: '#c0392b', match: s => s === 'OVERDUE' },
  { key: 'unfixed', label: '未整改', color: '#8a8f99', match: s => s === 'UNFIXED' }
];

const categoryDist = computed(() => {
  const map = new Map<string, Record<string, number>>();
  filtered.value.forEach(i => {
    const cur = map.get(i.category) || {};
    BUCKETS.forEach(b => {
      if (b.match(i.status)) cur[b.key] = (cur[b.key] || 0) + 1;
    });
    map.set(i.category, cur);
  });
  return [...map.entries()]
    .map(([category, counts]) => ({
      category,
      counts,
      total: Object.values(counts).reduce((a, b) => a + b, 0)
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);
});

// ---------------- 按月趋势（近 6 个月） ----------------

const trend = computed(() => {
  const months: string[] = [];
  for (let k = 5; k >= 0; k -= 1) {
    months.push(dayjs().subtract(k, 'month').format('YYYY-MM'));
  }
  const opened = months.map(m => filtered.value.filter(i => i.createdAt.startsWith(m)).length);
  const closed = months.map(
    m =>
      filtered.value.filter(i => (i.status === 'CLOSED' || i.status === 'ACCEPTED') && i.createdAt.startsWith(m)).length
  );
  const labels = months.map(m => dayjs(m).format('MM月'));
  const w = 520;
  const chartH = 160;
  const pad = 28;
  const max = Math.max(5, ...opened, ...closed);
  const stepX = opened.length > 1 ? (w - pad * 2) / (opened.length - 1) : 0;
  const pts = (arr: number[]) =>
    arr.map((v, i) => ({
      x: pad + i * stepX,
      y: chartH - pad - (v / max) * (chartH - pad * 2)
    }));
  return {
    labels,
    opened,
    closed,
    openPts: pts(opened),
    closedPts: pts(closed),
    openPath: pts(opened)
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`)
      .join(' '),
    closedPath: pts(closed)
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`)
      .join(' '),
    w,
    h: chartH,
    max
  };
});

// ---------------- 逾期清单 ----------------

const overdueRows = computed(() => filtered.value.filter(i => i.status === 'OVERDUE'));

// 最新整改任务：AI 写链路审批通过后同步到本台账的 REC 记录也应在此可见（按创建时间倒序）
const recentRows = computed(() =>
  [...filtered.value]
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 8)
);

function goRemediation(id: string): void {
  router.push(`/audit/remediation/${id}`);
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选条件下暂无数据可导出');
    return;
  }
  const header = [
    '问题编号',
    '问题标题',
    '来源',
    '被审计单位',
    '业务类别',
    '严重程度',
    '责任人',
    '责任部门',
    '整改期限',
    '状态',
    '整改进度(%)',
    '整改要求',
    '创建时间'
  ];
  const sourceMap: Record<string, string> = {
    AUDIT: '审计发现',
    EVALUATION: '内控评价',
    COMPLIANCE: '合规检查',
    REGULATOR: '外部监管',
    INSPECTION: '巡察'
  };
  const lines = [header.join(',')];
  list.forEach(i => {
    lines.push(
      [
        i.id,
        i.title,
        sourceMap[i.source] || i.source,
        i.unit,
        i.category,
        i.severity,
        i.owner,
        i.dept,
        i.deadline,
        ISSUE_STATUS_MAP[i.status],
        i.progress,
        i.requirement,
        i.createdAt
      ]
        .map(csvCell)
        .join(',')
    );
  });
  // 前缀 \uFEFF 为 BOM 字符，保证 Excel 打开中文不乱码
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `整改看板清单-${dayjs().format('YYYYMMDD-HHmm')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 条整改问题（CSV）`);
}

const overdueColumns = [
  { title: '问题编号', key: 'id', width: 120, render: (item: Issue) => h('span', { class: 'mono' }, item.id) },
  {
    title: '问题标题',
    key: 'title',
    minWidth: 200,
    render: (item: Issue) => h('div', { class: 'ellipsis' }, item.title)
  },
  {
    title: '被审计单位',
    key: 'unit',
    minWidth: 160,
    render: (item: Issue) => h('div', { class: 'ellipsis' }, item.unit)
  },
  { title: '责任人', key: 'owner', width: 90 },
  {
    title: '整改期限',
    key: 'deadline',
    width: 110,
    render: (item: Issue) => h('span', { class: 'mono' }, item.deadline)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: Issue) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: issueStatusTagType(item.status) },
        () => ISSUE_STATUS_MAP[item.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    fixed: 'right' as const,
    render: (item: Issue) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goRemediation(item.id) }, () => '整改跟踪')
  }
];

function overdueRowProps(item: Issue): Record<string, unknown> {
  return { style: 'cursor: pointer', onClick: () => goRemediation(item.id) };
}
</script>

<template>
  <AuditPage title="整改总览看板" desc="问题整改进度、单位排名、类别分布、最新整改任务与逾期跟踪的综合概览">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="remediation/dashboard" />
    <!-- 20261227 L2-A：整改总览看板只读标注，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读看板"
      reason="本页为整改总览看板，仅提供 KPI 展示、排名/分布/趋势分析、最新整改任务与逾期清单下钻、年度与单位筛选及 CSV 导出；整改单的新增、编辑、删除以及验收、销号等状态流转均在整改跟踪页面办理，本看板不提供维护表单，也无提交类危险操作，故无二次确认场景。"
    />
    <template #actions>
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          :options="yearOptions"
          style="width: 120px"
          @update:value="reload"
        />
        <NSelect
          v-model:value="query.unit"
          size="small"
          placeholder="单位"
          clearable
          :options="unitOptions"
          style="width: 180px"
          @update:value="reload"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="reload">刷新</NButton>
      <NButton size="small" :disabled="!filtered.length" @click="exportCsv">导出 CSV</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" text @click="load">重试</NButton>
      </div>

      <div class="kpis">
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.total }}</span>
          <span class="kpi-label">问题总数</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.fixing }}</span>
          <span class="kpi-label">整改中</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.pendingAccept }}</span>
          <span class="kpi-label">待验收</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.closed }}</span>
          <span class="kpi-label">已销号 / 已验收</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.overdue }}</span>
          <span class="kpi-label">已逾期</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.completionRate }}%</span>
          <span class="kpi-label">整改完成率</span>
        </div>
      </div>

      <div class="grid-2">
        <PanelCard title="按单位整改率排名" extra="整改完成率（已销号 / 总数）">
          <div v-if="unitRank.length" class="rank-list">
            <div v-for="u in unitRank" :key="u.unit" class="rank-row">
              <span class="rank-label" :title="u.unit">{{ u.unit }}</span>
              <span class="rank-track"><span class="rank-fill" :style="{ width: `${u.rate}%` }" /></span>
              <span class="rank-val">{{ u.rate }}%</span>
              <span class="rank-count">{{ u.closed }}/{{ u.total }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无单位数据" size="small" />
        </PanelCard>

        <PanelCard title="按问题类别分布" :extra="`共 ${categoryDist.length} 类`">
          <div v-if="categoryDist.length" class="stack-list">
            <div v-for="c in categoryDist" :key="c.category" class="stack-row">
              <span class="stack-label" :title="c.category">{{ c.category }}</span>
              <span class="stack-bar">
                <span
                  v-for="b in BUCKETS"
                  :key="b.key"
                  class="stack-seg"
                  :style="{ width: `${c.total ? ((c.counts[b.key] || 0) / c.total) * 100 : 0}%`, background: b.color }"
                />
              </span>
              <span class="stack-val">{{ c.total }}</span>
            </div>
            <div class="legend">
              <span v-for="b in BUCKETS" :key="b.key" class="legend-item">
                <span class="legend-dot" :style="{ background: b.color }" />
                {{ b.label }}
              </span>
            </div>
          </div>
          <NEmpty v-else description="暂无类别数据" size="small" />
        </PanelCard>
      </div>

      <PanelCard title="按月整改趋势" extra="近 6 个月新立问题与已销号问题">
        <svg :viewBox="`0 0 ${trend.w} ${trend.h}`" class="trend-svg">
          <line
            v-for="g in [0, 0.25, 0.5, 0.75, 1]"
            :key="g"
            :x1="28"
            :y1="trend.h - 28 - g * (trend.h - 56)"
            :x2="trend.w - 28"
            :y2="trend.h - 28 - g * (trend.h - 56)"
            class="grid-line"
          />
          <path :d="trend.openPath" class="line-open" />
          <path :d="trend.closedPath" class="line-closed" />
          <circle v-for="(p, i) in trend.openPts" :key="'o' + i" :cx="p.x" :cy="p.y" r="3.5" class="dot-open" />
          <circle v-for="(p, i) in trend.closedPts" :key="'c' + i" :cx="p.x" :cy="p.y" r="3.5" class="dot-closed" />
          <text
            v-for="(l, i) in trend.labels"
            :key="'l' + i"
            :x="trend.openPts[i].x"
            :y="trend.h - 8"
            class="axis-text"
            text-anchor="middle"
          >
            {{ l }}
          </text>
        </svg>
        <div class="trend-legend">
          <span class="legend-item">
            <span class="legend-dot" style="background: #5b7bb5" />
            新立问题
          </span>
          <span class="legend-item">
            <span class="legend-dot" style="background: #2f9e6e" />
            已销号问题
          </span>
        </div>
      </PanelCard>

      <PanelCard title="最新整改任务" :extra="`共 ${recentRows.length} 项（按创建时间倒序，最多展示 8 项）`">
        <NDataTable
          class="dt"
          :columns="overdueColumns"
          :data="recentRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(item: Issue) => item.id"
          :row-props="overdueRowProps"
        >
          <template #empty>
            <NEmpty description="暂无整改任务" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="逾期问题清单" :extra="`共 ${overdueRows.length} 项`">
        <NDataTable
          class="dt"
          :columns="overdueColumns"
          :data="overdueRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(item: Issue) => item.id"
          :row-props="overdueRowProps"
        >
          <template #empty>
            <NEmpty description="暂无逾期问题" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rank-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.rank-label {
  flex: 0 0 130px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--pv-text-2);
}
.rank-track {
  flex: 1 1 auto;
  min-width: 80px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rank-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.rank-val {
  flex: 0 0 48px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.rank-count {
  flex: 0 0 56px;
  text-align: right;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.stack-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stack-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.stack-label {
  flex: 0 0 130px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--pv-text-2);
}
.stack-bar {
  flex: 1 1 auto;
  min-width: 80px;
  display: flex;
  height: 10px;
  border-radius: var(--pv-radius-sm);
  overflow: hidden;
  background: rgb(var(--base-text-color) / 0.08);
}
.stack-seg {
  display: block;
  height: 100%;
}
.stack-val {
  flex: 0 0 36px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
  font-size: 11px;
  color: var(--pv-muted);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
}
.trend-svg {
  width: 100%;
  max-width: 560px;
  height: auto;
  display: block;
  margin: 0 auto;
}
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.08);
  stroke-width: 1;
}
.line-open {
  fill: none;
  stroke: #5b7bb5;
  stroke-width: 2;
}
.line-closed {
  fill: none;
  stroke: #2f9e6e;
  stroke-width: 2;
}
.dot-open {
  fill: #5b7bb5;
}
.dot-closed {
  fill: #2f9e6e;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.trend-legend {
  display: flex;
  gap: 16px;
  margin-top: 10px;
  font-size: 11px;
  color: var(--pv-muted);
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
