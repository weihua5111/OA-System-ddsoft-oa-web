<script setup lang="ts">
// 20261226：需求追溯 FE-W14-05（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-ERM-05 风险组合视图。
// 按板块 / 业务线 / 风险类别汇总风险敞口、限额占用与风险等级分布；
// 支持下钻筛选（板块 / 类别 / 年度）、占用率条与等级堆叠分布，联动限额与限额监测模块。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { PortfolioRow } from '../demo/ext/erm';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ErmPortfolio' });

const router = useRouter();

const LEVEL_COLORS = { critical: '#c0392b', high: '#d9622b', medium: '#d99a1c', low: '#2f9e6e' };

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

const currentYear = dayjs().year();
const yearOptions = Array.from({ length: 5 }, (_, i) => {
  const y = currentYear - 2 + i;
  return { label: `${y} 年`, value: String(y) };
});

const loading = ref(false);
const err = ref('');
const rows = ref<PortfolioRow[]>([]);
const dimensions = ref<Array<{ label: string; value: string }>>([]);

const query = reactive({ dimType: null as string | null, keyword: '', year: String(currentYear) });

const stats = computed(() => {
  const exposure = rows.value.reduce((acc, r) => acc + r.exposure, 0);
  const cap = rows.value.reduce((acc, r) => acc + r.limitCap, 0);
  const used = rows.value.reduce((acc, r) => acc + r.limitUsed, 0);
  const risks = rows.value.reduce((acc, r) => acc + r.critical + r.high + r.medium + r.low, 0);
  const occupancy = cap > 0 ? Math.round((used / cap) * 1000) / 10 : 0;
  return { exposure, cap, used, occupancy, risks };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await ermApi.portfolio.list({
      dimType: query.dimType || undefined,
      keyword: query.keyword.trim() || undefined,
      year: query.year
    });
    rows.value = list || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadDimensions(): Promise<void> {
  try {
    dimensions.value = await ermApi.portfolio.dimensions();
  } catch {
    dimensions.value = [];
  }
}

onMounted(async () => {
  await loadDimensions();
  await load();
});

function search(): void {
  load();
}

function reset(): void {
  query.dimType = null;
  query.keyword = '';
  query.year = String(currentYear);
  load();
}

function occupancyOf(r: PortfolioRow): number {
  return r.limitCap > 0 ? Math.round((r.limitUsed / r.limitCap) * 1000) / 10 : 0;
}

function occupancyColor(ratio: number): string {
  if (ratio >= 90) return 'var(--pv-error)';
  if (ratio >= 75) return 'var(--pv-warning)';
  return 'rgb(var(--primary-color))';
}

function trendHeights(trend: number[]): number[] {
  if (!trend.length) return [];
  const min = Math.min(...trend);
  const max = Math.max(...trend);
  const span = max - min || 1;
  return trend.map(v => 20 + ((v - min) / span) * 60);
}

function jumpTo(path: string): void {
  router.push(path);
}

/** 导出当前组合维度台账 CSV */
function exportCsv(): void {
  if (!rows.value.length) {
    toastError('当前筛选条件下暂无组合数据可导出');
    return;
  }
  const header = [
    '维度类型',
    '维度名称',
    '风险敞口(万元)',
    '限额(万元)',
    '已用(万元)',
    '占用率(%)',
    '重大',
    '较大',
    '一般',
    '低',
    '趋势'
  ];
  const lines = rows.value.map(r =>
    [
      r.dimType,
      r.name,
      r.exposure,
      r.limitCap,
      r.limitUsed,
      occupancyOf(r),
      r.critical,
      r.high,
      r.medium,
      r.low,
      (r.trend || []).join('→')
    ]
      .map(csvCell)
      .join(',')
  );
  downloadBlob(
    `风险组合视图-${query.year}-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
    'text/csv;charset=utf-8'
  );
  toastOk(`已导出 ${rows.value.length} 个维度（CSV）`);
}

/** 导出风险组合分析报告 Word（汇总指标 + 维度明细表） */
function exportReportWord(): void {
  if (!rows.value.length) {
    toastError('当前筛选条件下暂无组合数据可导出');
    return;
  }
  const s = stats.value;
  const detailRows = rows.value
    .map(
      r => `<tr>
<td>${escapeHtml(r.dimType)}</td><td>${escapeHtml(r.name)}</td>
<td style="text-align:right">${r.exposure}</td>
<td style="text-align:right">${r.limitUsed} / ${r.limitCap}</td>
<td style="text-align:right">${occupancyOf(r)}%</td>
<td style="text-align:right">${r.critical} / ${r.high} / ${r.medium} / ${r.low}</td>
</tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>风险组合分析报告 ${query.year}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}h2{font-size:13pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>风险组合分析报告（${escapeHtml(query.year)} 年度）</h1>
<h2>一、组合总体情况</h2>
<table>
<tr><th>风险敞口合计（万元）</th><td style="text-align:right">${s.exposure}</td><th>组合限额（万元）</th><td style="text-align:right">${s.cap}</td></tr>
<tr><th>限额已用（万元）</th><td style="text-align:right">${s.used}</td><th>综合占用率</th><td style="text-align:right">${s.occupancy}%</td></tr>
<tr><th>风险事项总数</th><td style="text-align:right" colspan="3">${s.risks}</td></tr>
</table>
<h2>二、分维度明细（重大 / 较大 / 一般 / 低）</h2>
<table><thead><tr><th>维度类型</th><th>维度名称</th><th>敞口(万元)</th><th>已用/限额</th><th>占用率</th><th>风险等级分布</th></tr></thead>
<tbody>${detailRows}</tbody></table>
<p style="margin-top:24px;">编制人：____________&emsp;风险管理部负责人：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `风险组合分析报告-${query.year}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('风险组合分析报告 Word 已开始下载');
}
</script>

<template>
  <AuditPage title="风险组合视图" desc="板块 / 业务线 / 风险类别维度的敞口、限额占用与等级分布汇总">
    <PageAiAdvice page-key="erm/portfolio" />
    <!-- 20261227 L2-A：只读分析视图标注，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读报表"
      reason="本页为风险组合只读分析视图，按板块 / 业务线 / 风险类别汇总敞口、限额占用与等级分布，仅支持筛选、下钻与导出，不提供新增、编辑、删除等维护入口；页面无提交、关闭、作废等状态流转操作，故不存在二次确认场景。"
    />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.dimType"
          size="small"
          placeholder="维度类型"
          clearable
          :options="dimensions"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="板块 / 业务线 / 类别名称"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">组合台账（CSV）</NButton>
      <NButton size="small" type="primary" ghost @click="exportReportWord">导出分析报告（Word）</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.exposure }}</span>
        <span class="stat-label">风险敞口（万元）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.cap }}</span>
        <span class="stat-label">组合限额（万元）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.occupancy }}%</span>
        <span class="stat-label">综合占用率</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.risks }}</span>
        <span class="stat-label">风险事项总数</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="links-bar">
      <NButton text type="primary" size="small" @click="jumpTo('/audit/quant/limit')">限额管理</NButton>
      <NButton text type="primary" size="small" @click="jumpTo('/audit/erm/limit-monitor')">限额监测</NButton>
    </div>

    <NSpin :show="loading">
      <div v-if="rows.length" class="grid">
        <div v-for="r in rows" :key="r.id" class="card">
          <div class="card-head">
            <div>
              <div class="card-title">{{ r.name }}</div>
              <div class="sub-text">{{ r.dimType }}</div>
            </div>
            <NTag size="tiny" :bordered="false" type="info">{{ r.dimType }}</NTag>
          </div>

          <div class="row-stats">
            <div>
              <div class="num-lg">{{ r.exposure }}</div>
              <div class="sub-text">敞口（万元）</div>
            </div>
            <div>
              <div class="num-lg">{{ r.limitUsed }} / {{ r.limitCap }}</div>
              <div class="sub-text">已用 / 限额（万元）</div>
            </div>
          </div>

          <div class="bar-row">
            <div class="bar-track">
              <div
                class="bar-fill"
                :style="{ width: `${Math.min(100, occupancyOf(r))}%`, background: occupancyColor(occupancyOf(r)) }"
              />
            </div>
            <span class="bar-num">{{ occupancyOf(r) }}%</span>
          </div>

          <div class="level-row">
            <span>
              <i class="dot" :style="{ background: LEVEL_COLORS.critical }" />
              重大 {{ r.critical }}
            </span>
            <span>
              <i class="dot" :style="{ background: LEVEL_COLORS.high }" />
              较大 {{ r.high }}
            </span>
            <span>
              <i class="dot" :style="{ background: LEVEL_COLORS.medium }" />
              一般 {{ r.medium }}
            </span>
            <span>
              <i class="dot" :style="{ background: LEVEL_COLORS.low }" />
              低 {{ r.low }}
            </span>
          </div>

          <div class="trend-bars">
            <div v-for="(h, i) in trendHeights(r.trend)" :key="i" class="trend-bar" :style="{ height: `${h}%` }" />
          </div>

          <div class="card-foot">
            <NButton size="tiny" text type="primary" @click="jumpTo('/audit/erm/limit-monitor')">
              查看限额监测与预警 →
            </NButton>
            <NButton size="tiny" text type="primary" @click="jumpTo('/audit/erm/kri')">查看 KRI 指标 →</NButton>
          </div>
        </div>
      </div>
      <div v-else-if="!loading"><NEmpty description="暂无组合维度数据" size="small" /></div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.links-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.row-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.num-lg {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bar-track {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.bar-num {
  flex: 0 0 48px;
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.level-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.level-row span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  display: inline-block;
}
.trend-bars {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 56px;
}
.trend-bar {
  flex: 1;
  min-width: 4px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.35);
}
.card-foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  border-top: 1px solid var(--pv-border-soft);
  padding-top: 8px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
