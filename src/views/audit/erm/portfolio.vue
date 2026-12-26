<script setup lang="ts">
// 20261225-chenweihua：FE-ERM-05 风险组合视图。
// 按板块 / 业务线 / 风险类别汇总风险敞口、限额占用与风险等级分布；
// 支持下钻筛选（板块 / 类别 / 年度）、占用率条与等级堆叠分布，联动限额与限额监测模块。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastOk } from '../feedback';
import type { PortfolioRow } from '../demo/ext/erm';

defineOptions({ name: 'ErmPortfolio' });

const router = useRouter();

const LEVEL_COLORS = { critical: '#c0392b', high: '#d9622b', medium: '#d99a1c', low: '#2f9e6e' };

const loading = ref(false);
const err = ref('');
const rows = ref<PortfolioRow[]>([]);
const dimensions = ref<Array<{ label: string; value: string }>>([]);

const query = reactive({ dimType: null as string | null, keyword: '', year: '2026' });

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
  query.year = '2026';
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

function exportMock(): void {
  toastOk('组合视图数据已导出（演示）');
}
</script>

<template>
  <AuditPage title="风险组合视图" desc="板块 / 业务线 / 风险类别维度的敞口、限额占用与等级分布汇总">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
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
          :options="[{ label: '2026 年', value: '2026' }]"
          style="width: 130px"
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
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportMock">导出模拟</NButton>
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
