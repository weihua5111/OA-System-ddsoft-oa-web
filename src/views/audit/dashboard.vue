<script setup lang="ts">
// 20261225-chenweihua：内控驾驶舱（W1 核心页，数据源 GET /audit/v1/dashboard/overview）。
// 口径：风险类 KPI 排除「已取消」风险；控制类 KPI 排除「已失效」控制；
//       覆盖率取最新年度「已发布」RCM 的覆盖结果（无已发布矩阵时为 0）。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import HeatmapMatrix from './components/HeatmapMatrix.vue';
import { auditApi } from './api';
import { errText } from './feedback';
import {
  CONTROL_MODE_MAP,
  DIMENSION_MAP,
  EFFECTIVENESS_MAP,
  LOG_MODULE_MAP,
  RISK_LEVEL_MAP,
  fmtTime,
  levelTagType
} from './constants';
import type { DashboardOverview, NameValue } from './types';
import PageAiAdvice from './components/PageAiAdvice.vue';

const router = useRouter();
const loading = ref(true);
const err = ref('');
const data = ref<DashboardOverview | null>(null);
const activeCell = ref<{ likelihood: number; impact: number } | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    data.value = await auditApi.dashboard.overview();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const levelTotal = computed(() => (data.value?.riskLevelDist || []).reduce((s, x) => s + x.value, 0));

/** 风险等级分布（按 重大→较大→一般→低 固定顺序） */
const levelBars = computed<NameValue[]>(() => {
  const map = new Map((data.value?.riskLevelDist || []).map(x => [x.code, x]));
  return ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(
    code => map.get(code) || { code, label: RISK_LEVEL_MAP[code], value: 0 }
  );
});

const dimBars = computed<Array<{ code: string; label: string; value: number; pct: number }>>(() => {
  const raw = data.value?.dimensionDist || [];
  const map = new Map(raw.map(x => [x.code, x.value]));
  const max = Math.max(1, ...raw.map(x => x.value));
  return Object.keys(DIMENSION_MAP).map(code => {
    const value = map.get(code) || 0;
    return { code, label: DIMENSION_MAP[code], value, pct: Math.round((value / max) * 100) };
  });
});

const modeBars = computed(() => {
  const map = new Map((data.value?.controlModeDist || []).map(x => [x.code, x.value]));
  const total = Math.max(1, data.value?.controlTotal || 0);
  return Object.keys(CONTROL_MODE_MAP).map(code => {
    const value = map.get(code) || 0;
    return { code, label: CONTROL_MODE_MAP[code], value, pct: Math.round((value / total) * 100) };
  });
});

const effBars = computed(() => {
  const map = new Map((data.value?.controlEffectivenessDist || []).map(x => [x.code, x.value]));
  const total = Math.max(1, data.value?.controlTotal || 0);
  return Object.keys(EFFECTIVENESS_MAP).map(code => {
    const value = map.get(code) || 0;
    return { code, label: EFFECTIVENESS_MAP[code], value, pct: Math.round((value / total) * 100) };
  });
});

function goRisk(level?: string): void {
  router.push({ path: '/audit/risk/list', query: level ? { riskLevel: level } : {} });
}

function onCell(l: number, i: number): void {
  activeCell.value =
    activeCell.value && activeCell.value.likelihood === l && activeCell.value.impact === i
      ? null
      : { likelihood: l, impact: i };
}

const topRisks = computed(() => data.value?.topRisks || []);

const topRiskColumns = [
  {
    title: '排名',
    key: 'rank',
    width: 64,
    render: (_r: unknown, idx: number) => h('span', { class: 'num' }, String(idx + 1))
  },
  {
    title: '风险',
    key: 'name',
    minWidth: 200,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h('div', [h('div', { class: 'cell-main' }, r.name), h('div', { class: 'cell-sub' }, `${r.code} · ${r.ownerName || '-'}`)])
  },
  {
    title: '维度',
    key: 'dimension',
    width: 84,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) => DIMENSION_MAP[r.dimension] || r.dimension
  },
  {
    title: '固有 → 剩余',
    key: 'score',
    width: 120,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h('span', { class: 'num' }, [String(r.inherentScore), ' → ', h('b', String(r.residualScore))])
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 72,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '关键',
    key: 'isKey',
    width: 64,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) => (r.isKey ? '是' : '否')
  }
];
</script>

<template>
  <AuditPage title="内控驾驶舱" desc="风险、控制、RCM 矩阵一屏总览：口径排除已取消风险与已失效控制">
    <PageAiAdvice page-key="dashboard" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="panel err-panel">加载失败：{{ err }}</div>

    <NSpin :show="loading && !data">
      <div v-if="data" class="dash">
        <!-- KPI 行 -->
        <section class="kpi-row">
          <div class="kpi kpi-link" @click="goRisk()">
            <div class="kpi-label">风险总数</div>
            <div class="kpi-value">{{ data.riskTotal }}</div>
            <div class="kpi-sub">
              关键风险 {{ data.keyRiskTotal }} · 重大
              <b class="c-critical">{{ data.criticalRiskCount }}</b>
              · 较大
              <b class="c-high">{{ data.highRiskCount }}</b>
            </div>
          </div>
          <div class="kpi">
            <div class="kpi-label">风险评估</div>
            <div class="kpi-value">{{ data.assessCount }}</div>
            <div class="kpi-sub">生效 {{ data.activeRiskCount }} · 草稿 {{ data.draftRiskCount }}</div>
          </div>
          <div class="kpi kpi-link" @click="router.push('/audit/control/list')">
            <div class="kpi-label">控制总数</div>
            <div class="kpi-value">{{ data.controlTotal }}</div>
            <div class="kpi-sub">关键控制 {{ data.keyControlTotal }} · 已测试 {{ data.controlTested }}</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">控制测试率</div>
            <div class="kpi-value">
              {{ data.controlTestRate }}
              <small>%</small>
            </div>
            <div class="kpi-sub">已测试 / 生效控制</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">控制有效率</div>
            <div class="kpi-value">
              {{ data.controlEffectiveRate }}
              <small>%</small>
            </div>
            <div class="kpi-sub">运行有效 {{ data.controlEffective }} 项</div>
          </div>
          <div class="kpi kpi-link" @click="data.latestRcmId && router.push(`/audit/rcm/${data.latestRcmId}`)">
            <div class="kpi-label">RCM 风险覆盖率</div>
            <div class="kpi-value">
              {{ data.coverageRate }}
              <small>%</small>
            </div>
            <div class="kpi-sub">
              关键风险覆盖 {{ data.keyCoverageRate }}%
              <template v-if="data.latestRcmName">· {{ data.latestRcmYear }} V{{ data.latestRcmVersion }}</template>
            </div>
          </div>
        </section>

        <!-- 分布 + 热力图 -->
        <section class="grid-3">
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">风险等级分布</span>
              <span class="panel-hint">按剩余风险分值：≥20 重大 / ≥12 较大 / ≥6 一般</span>
            </div>
            <div v-if="levelTotal > 0" class="stack-bar">
              <div
                v-for="b in levelBars"
                :key="b.code"
                class="stack-seg"
                :class="'seg-' + b.code.toLowerCase()"
                :style="{ width: (b.value / levelTotal) * 100 + '%' }"
                :title="`${b.label}：${b.value} 项`"
              />
            </div>
            <div class="legend">
              <button v-for="b in levelBars" :key="b.code" class="legend-item" @click="goRisk(b.code)">
                <i class="dot" :class="'seg-' + b.code.toLowerCase()" />
                <span>{{ b.label }}</span>
                <b>{{ b.value }}</b>
              </button>
            </div>

            <div class="panel-head mt">
              <span class="panel-title">风险维度分布</span>
              <span class="panel-hint">七大类风险域</span>
            </div>
            <div class="hbar-list">
              <div v-for="b in dimBars" :key="b.code" class="hbar-row">
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                <span class="hbar-val">{{ b.value }}</span>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">风险热力图（可能性 × 影响）</span>
              <span class="panel-hint">按剩余风险落格，点格查看</span>
            </div>
            <HeatmapMatrix :cells="data.heatmap" :active="activeCell" @cell="onCell" />
            <div class="hm-tip">
              <template v-if="activeCell">
                已选：可能性 {{ activeCell.likelihood }} × 影响 {{ activeCell.impact }} =
                {{ activeCell.likelihood * activeCell.impact }} 分
                <NButton
                  text
                  type="primary"
                  size="tiny"
                  @click="
                    router.push({
                      path: '/audit/risk/heatmap',
                      query: { l: activeCell.likelihood, i: activeCell.impact }
                    })
                  "
                >
                  查看落格明细 →
                </NButton>
              </template>
              <template v-else>共 {{ data.riskTotal }} 项风险参与落格（不含已取消）</template>
            </div>

            <div class="panel-head mt">
              <span class="panel-title">RCM 矩阵状态</span>
              <span class="panel-hint">共 {{ data.rcmTotal }} 套 · 已发布 {{ data.publishedRcmCount }} 套</span>
            </div>
            <div class="legend">
              <div v-for="s in data.rcmStatusDist" :key="s.code" class="legend-item static">
                <span>{{ s.label }}</span>
                <b>{{ s.value }}</b>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">控制执行方式</span>
              <span class="panel-hint">人工 / 自动 / 混合</span>
            </div>
            <div class="hbar-list">
              <div v-for="b in modeBars" :key="b.code" class="hbar-row">
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                <span class="hbar-val">{{ b.value }}</span>
              </div>
            </div>

            <div class="panel-head mt">
              <span class="panel-title">控制运行有效性</span>
              <span class="panel-hint">最近一次测试结论</span>
            </div>
            <div class="hbar-list">
              <div v-for="b in effBars" :key="b.code" class="hbar-row">
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track">
                  <div class="hbar-fill" :class="'eff-' + b.code.toLowerCase()" :style="{ width: b.pct + '%' }" />
                </div>
                <span class="hbar-val">{{ b.value }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 高风险 TOP + 动态 -->
        <section class="grid-2">
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">高风险 TOP 8（按剩余风险分值）</span>
              <NButton text type="primary" size="tiny" @click="goRisk()">进入风险库 →</NButton>
            </div>
            <NDataTable
              class="dt"
              :columns="topRiskColumns"
              :data="topRisks"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: NonNullable<DashboardOverview['topRisks']>[number]) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无风险" size="small" />
              </template>
            </NDataTable>
          </div>

          <div class="panel feed-panel">
            <div class="panel-head">
              <span class="panel-title">最近评估动态</span>
              <NButton text type="primary" size="tiny" @click="router.push('/audit/risk/list')">查看全部 →</NButton>
            </div>
            <ul class="feed">
              <li v-for="log in data.recentLogs || []" :key="log.id">
                <span class="feed-mod" :class="'m-' + String(log.module || '').toLowerCase()">
                  {{ LOG_MODULE_MAP[log.module] || log.module }}
                </span>
                <div class="feed-body">
                  <div class="feed-text">{{ log.summary }}</div>
                  <div class="feed-meta">{{ log.operatorName || log.operator }} · {{ fmtTime(log.createdAt) }}</div>
                </div>
              </li>
              <li v-if="!(data.recentLogs || []).length" class="feed-empty">
                <NEmpty description="暂无动态" size="small" />
              </li>
            </ul>
          </div>
        </section>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition: border-color 0.15s ease;
}
.kpi-link {
  cursor: pointer;
}
.kpi-link:hover {
  border-color: var(--pv-primary);
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-muted);
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.c-critical {
  color: #c0392b;
}
.c-high {
  color: #d9622b;
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.err-panel {
  color: var(--pv-error);
  border-color: var(--pv-error);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head.mt {
  margin-top: 16px;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stack-bar {
  display: flex;
  height: 12px;
  border-radius: var(--pv-radius-sm);
  overflow: hidden;
  background: var(--pv-fill);
}
.stack-seg {
  height: 100%;
}
.seg-critical {
  background: #c0392b;
}
.seg-high {
  background: #d9622b;
}
.seg-medium {
  background: #d99a1c;
}
.seg-low {
  background: #2f9e6e;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 12px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 12px;
  color: var(--pv-text-2);
  cursor: pointer;
}
.legend-item.static {
  cursor: default;
}
.legend-item b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  flex: 0 0 auto;
}
.hbar-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hbar-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr) 32px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.hbar-label {
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hbar-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: var(--pv-radius-sm);
  transition: width 0.3s ease;
}
.eff-effective {
  background: #2f9e6e;
}
.eff-partial {
  background: #d99a1c;
}
.eff-ineffective {
  background: #c0392b;
}
.eff-none {
  background: var(--pv-fill);
}
.hbar-val {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.hm-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.feed-empty {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
/* 20261227-chenweihua：动态列表撑满所在卡片高度，超出时卡片内滚动，不再被 330px 截断留白 */
.feed-panel {
  display: flex;
  flex-direction: column;
}
.feed {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  /* 尺寸隔离：列表不参与卡片固有高度计算（行高由左侧表格决定），再拉伸填满剩余高度 */
  contain: size;
}
.feed li {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.feed-mod {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  color: #fff;
  background: #5b7bb5;
}
.m-risk {
  background: #c0392b;
}
.m-control {
  background: #2f9e6e;
}
.m-rcm {
  background: #5b7bb5;
}
.m-category {
  background: #8a6d3b;
}
.feed-body {
  min-width: 0;
}
.feed-text {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.45;
  word-break: break-all;
}
.feed-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
