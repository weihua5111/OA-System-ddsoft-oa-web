<script setup lang="ts">
// 20261115-chenweihua：伙伴 360 深度分析页（规格书 ERM-D1：RFM 分层/贡献毛利/风险关系强度/关系历程/同类对标；含 M8.7 集中度预警）。
// 依赖：demo/analytics（判定口径与派生数据）。被依赖：侧边栏入口 /partner/analytics。
// 约束：比率由数据层返回 0–1，页面 ×100；阈值不在页面硬编码。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NProgress, NTag } from 'naive-ui';
import {
  CONCENTRATION_ALERT,
  CONCENTRATION_CRITICAL,
  type PartnerAnalytics,
  type RfmSegment,
  analyticsList,
  analyticsMetrics,
  concentrationGroups,
  concentrationLevelLabel,
  concentrationLevelTagType,
  partnerNameOf,
  rfmSegmentLabel,
  rfmSegmentTagType,
  strengthLevelLabel,
  strengthLevelTagType
} from './demo/analytics';
import PvAnalyticsDetail from './components/PvAnalyticsDetail.vue';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PartnerAnalytics' });

/** 弹窗宽度写在脚本里，模板不写内联样式（vue/no-static-inline-styles） */
const MODAL_STYLE = { width: '860px' };

const keyword = ref('');
const segmentFilter = ref<RfmSegment | null>(null);

const list = computed(() => analyticsList());
const metrics = computed(() => analyticsMetrics());
const groups = computed(() => concentrationGroups());

const segmentOptions = (Object.keys(rfmSegmentLabel) as RfmSegment[]).map(k => ({
  label: rfmSegmentLabel[k],
  value: k
}));
const filterDefs = [{ key: 'segment', label: 'RFM 分层', options: segmentOptions }];
const filterValues = computed(() => ({ segment: segmentFilter.value }));
function onFilterChange(key: string, value: string | null): void {
  if (key === 'segment') segmentFilter.value = value as RfmSegment | null;
}
function resetAll(): void {
  keyword.value = '';
  segmentFilter.value = null;
}

const rows = computed(() =>
  list.value.filter(
    a =>
      (!segmentFilter.value || a.segment === segmentFilter.value) &&
      (!keyword.value || `${a.partnerName}${a.partnerId}`.includes(keyword.value))
  )
);
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const statCards = computed(() => [
  {
    key: 'all',
    label: '分析伙伴',
    value: metrics.value.partnerCount,
    icon: 'mdi:chart-box-outline',
    tone: 'primary' as const
  },
  {
    key: 'champion',
    label: '核心贡献',
    value: metrics.value.championCount,
    icon: 'mdi:trophy-outline',
    tone: 'success' as const
  },
  {
    key: 'risk',
    label: '流失预警',
    value: metrics.value.atRiskCount,
    icon: 'mdi:account-alert-outline',
    tone: 'danger' as const
  },
  {
    key: 'conc',
    label: '集中度预警',
    value: metrics.value.concentrationAlerts,
    icon: 'mdi:source-branch',
    tone: 'warning' as const
  },
  {
    key: 'margin',
    label: '综合毛利率',
    value: `${(metrics.value.grossMargin * 100).toFixed(1)}%`,
    icon: 'mdi:percent-outline',
    tone: 'success' as const
  },
  {
    key: 'strength',
    label: '平均关系强度',
    value: metrics.value.avgStrength,
    icon: 'mdi:heart-pulse',
    tone: 'default' as const
  }
]);

/** 详情抽屉 */
const target = ref<PartnerAnalytics | null>(null);
function openDetail(a: PartnerAnalytics): void {
  target.value = a;
}
function rfmTag(segment: RfmSegment) {
  return h(NTag, { size: 'small', type: rfmSegmentTagType[segment], bordered: false }, () => rfmSegmentLabel[segment]);
}

const columns: DataTableColumns<PartnerAnalytics> = [
  {
    title: '伙伴',
    key: 'partnerName',
    minWidth: 130,
    render: a => h('span', { class: 'cell-name' }, a.partnerName)
  },
  { title: 'RFM 分层', key: 'segment', width: 110, render: a => rfmTag(a.segment) },
  {
    title: '贡献额（万元）',
    key: 'contribution',
    width: 120,
    sorter: (a, b) => a.contribution - b.contribution,
    render: a => h('span', { class: 'cell-num' }, a.contribution.toFixed(0))
  },
  {
    title: '贡献占比',
    key: 'share',
    width: 100,
    render: a => h('span', { class: 'cell-num' }, `${(a.contributionShare * 100).toFixed(1)}%`)
  },
  {
    title: '毛利（万元）',
    key: 'grossProfit',
    width: 110,
    sorter: (a, b) => a.grossProfit - b.grossProfit,
    render: a => h('span', { class: a.grossProfit < 0 ? 'cell-neg' : 'cell-num' }, a.grossProfit.toFixed(0))
  },
  {
    title: '毛利率',
    key: 'grossMargin',
    width: 100,
    render: a => h('span', { class: 'cell-num' }, `${(a.grossMargin * 100).toFixed(1)}%`)
  },
  {
    title: '关系强度',
    key: 'strength',
    width: 130,
    sorter: (a, b) => a.strength - b.strength,
    render: a =>
      h(
        NTag,
        { size: 'small', type: strengthLevelTagType[a.strengthLevel], bordered: false },
        () => `${a.strength} · ${strengthLevelLabel[a.strengthLevel]}`
      )
  },
  {
    title: '风险分',
    key: 'risk',
    width: 100,
    sorter: (a, b) => a.risk - b.risk,
    render: a => h('span', { class: a.risk >= 70 ? 'cell-neg' : 'cell-num' }, String(a.risk))
  },
  {
    title: '绩效分',
    key: 'performanceScore',
    width: 90,
    render: a => h('span', { class: 'cell-num' }, a.performanceScore === null ? '—' : String(a.performanceScore))
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: a => h(NButton, { size: 'tiny', type: 'primary', onClick: () => openDetail(a) }, () => '360 视图')
  }
];
</script>

<template>
  <PvPage
    title="伙伴 360 深度分析"
    desc="RFM 分层 · 贡献与毛利 · 风险与关系强度 · 关系历程时间线 · 同类伙伴对标 · 单一来源集中度预警（M8.7）。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      >
        <template #actions>
          <span class="hint">
            贡献总额 {{ metrics.totalContribution.toFixed(0) }} 万元 · 毛利
            {{ metrics.totalGrossProfit.toFixed(0) }} 万元
          </span>
        </template>
      </PvSearchBar>
    </template>
    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <section class="panel conc-panel">
      <!-- 20261226-chenweihua：集中度口径由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">单一来源集中度预警（M8.7）</h3>
        <PvHelpTip>
          按角色口径统计采购额占比；单一伙伴超过 {{ (CONCENTRATION_ALERT * 100).toFixed(0) }}% 预警，超过
          {{ (CONCENTRATION_CRITICAL * 100).toFixed(0) }}% 严重。用于防「低价供应商爆雷」与渠道窜货源头治理。
        </PvHelpTip>
      </div>
      <div class="conc-grid">
        <div v-for="g in groups" :key="g.role" class="conc-card" :class="`lv-${g.level}`">
          <div class="conc-head">
            <span class="conc-role">{{ g.roleLabel }}</span>
            <NTag size="small" :type="concentrationLevelTagType[g.level]" :bordered="false">
              {{ concentrationLevelLabel[g.level] }}
            </NTag>
          </div>
          <p class="conc-top">
            最高占比：
            <b>{{ partnerNameOf(g.topPartnerId) }}</b>
            {{ (g.topShare * 100).toFixed(1) }}%
          </p>
          <NProgress
            type="line"
            :percentage="Math.min(100, g.topShare * 100)"
            :height="6"
            :show-indicator="false"
            :color="
              g.level === 'critical'
                ? 'var(--pv-error)'
                : g.level === 'alert'
                  ? 'var(--pv-warning)'
                  : 'var(--pv-success)'
            "
            rail-color="var(--pv-fill)"
          />
          <ul class="conc-list">
            <li v-for="i in g.items.slice(0, 4)" :key="i.partnerId">
              <span>{{ i.partnerName }}</span>
              <b>{{ (i.share * 100).toFixed(1) }}%</b>
              <NTag
                v-if="i.level !== 'normal'"
                size="tiny"
                :type="concentrationLevelTagType[i.level]"
                :bordered="false"
              >
                {{ concentrationLevelLabel[i.level] }}
              </NTag>
            </li>
          </ul>
          <p class="conc-total">口径合计 {{ g.totalAmount.toFixed(0) }} 万元 · {{ g.partnerCount }} 家伙伴</p>
        </div>
      </div>
    </section>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="rows"
      :row-key="(r: PartnerAnalytics) => r.partnerId"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1400"
    />

    <NModal
      :show="!!target"
      preset="card"
      :title="target ? `${target.partnerName} · 360 深度分析` : ''"
      :style="MODAL_STYLE"
      @update:show="
        (v: boolean) => {
          if (!v) target = null;
        }
      "
    >
      <div v-if="target" class="an-wrap">
        <PvAnalyticsDetail :partner="target" />
      </div>
    </NModal>
  </PvPage>
</template>

<style scoped>
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.hint {
  overflow: hidden;
  max-width: 460px;
  font-size: 12px;
  color: var(--pv-faint);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.conc-panel {
  margin-bottom: 12px;
}
.conc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
}
.conc-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
  border-left: 3px solid var(--pv-success);
}
.conc-card.lv-alert {
  border-left-color: var(--pv-warning);
}
.conc-card.lv-critical {
  border-left-color: var(--pv-error);
}
.conc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.conc-role {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.conc-top {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
}
.conc-top b {
  color: var(--pv-text);
}
.conc-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.conc-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.conc-list b {
  margin-left: auto;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.conc-total {
  margin: 0;
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.cell-name) {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.cell-num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.cell-neg) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-error);
  font-weight: 600;
}
</style>
