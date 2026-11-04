<script setup lang="ts">
/**
 * OKR 统计可视化（O13）
 *
 * 20261010-chenweihua:
 * - 「公开墙」本期不做（团队决策 #7），所有团队同时可见，故本页不做可见范围过滤；
 * - 组织下钻树由 fetchOrgDrill 现算，不落库：它是达成度的聚合，
 *   落库必然与 KR 实时值失配；
 * - 图表全部手写 SVG（雷达图复用 OkrRadarChart，柱图用 buildMiniBars 算坐标）。
 */
import { computed, ref } from 'vue';
import {
  fetchAchievementDistribution,
  fetchKeyResults,
  fetchOrgDrill,
  fetchRadarData,
  fetchTeams
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import OkrRadarChart from '@/views/okr/components/OkrRadarChart.vue';
import AchievementBar from '@/views/okr/components/AchievementBar.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcAvgAchievement, calcObjectiveScore, calcProgress } from '@/views/okr/utils/score';
import { buildMiniBars } from '@/views/okr/utils/geometry';
import { OKR_PALETTE } from '@/views/okr/tokens';
import type { OkrKeyResult, OkrOrgDrillNode, OkrTeam } from '@/types/api/okr';

const store = useOkrStore();

const { data: radar, loading: radarLoading } = useOkrPage(fetchRadarData);
const { data: distribution, loading: distLoading } = useOkrPage(fetchAchievementDistribution);
const { data: krs, loading: krLoading } = useOkrPage(fetchKeyResults);
const { data: teams } = useOkrPage(() => fetchTeams());
const { data: drill, loading: drillLoading } = useOkrPage(fetchOrgDrill);

/** 团队切换（单选；'ALL' 为全公司） */
const teamId = ref<string>('ALL');

/** 是否叠加「目标值」参考圈 —— 雷达图 max 固定 100，目标值由 series.target 表达 */
const showTarget = ref(true);

const teamOptions = computed(() => [
  { label: '全公司', value: 'ALL' },
  ...(teams.value ?? []).map((team: OkrTeam) => ({ label: team.name, value: team.id }))
]);

/** 当前选中的系列（'ALL' 时取第一个系列，即产品团队） */
const activeSeries = computed(() => {
  const series = radar.value?.series ?? [];
  if (teamId.value === 'ALL') return series[0] ?? null;
  return series.find(item => item.teamId === teamId.value) ?? null;
});

const activeSeriesName = computed(() => {
  if (teamId.value === 'ALL') return '全部团队';
  return (teams.value ?? []).find((t: OkrTeam) => t.id === teamId.value)?.name ?? '全部团队';
});

/* ---------- 维度对比 ---------- */

/** 各维度目标值与实际值的差值，用于「差距」卡 */
const dimensionGaps = computed(() => {
  const series = activeSeries.value;
  if (!series) return [];
  return series.points
    .map(point => ({
      label: point.label,
      target: point.target,
      actual: point.actual,
      gap: point.actual - point.target
    }))
    .sort((a, b) => a.gap - b.gap);
});

/* ---------- 目标维度排行 ---------- */

const objectiveRanking = computed(() => {
  const grouped = new Map<string, OkrKeyResult[]>();
  (krs.value ?? []).forEach(kr => {
    const list = grouped.get(kr.objectiveId) ?? [];
    list.push(kr);
    grouped.set(kr.objectiveId, list);
  });
  return Array.from(grouped.entries())
    .map(([objectiveId, list]) => ({
      objectiveId,
      score: calcObjectiveScore(list) * 100,
      krCount: list.length
    }))
    .sort((a, b) => b.score - a.score);
});

const topRanking = computed(() => objectiveRanking.value.slice(0, 6));

/** 排行条形图坐标（手写 SVG 矩形，条长按分数） */
const rankingBars = computed(() =>
  buildMiniBars({ data: topRanking.value.map(i => i.score), width: 240, height: 120, gap: 8 })
);

/* ---------- 组织下钻 ---------- */

/** 下钻路径：点团队后把树收缩到该团队，避免一次性铺开三层 */
const drillTeamId = ref<string>('');

const visibleDrill = computed<OkrOrgDrillNode | null>(() => {
  if (!drill.value) return null;
  if (!drillTeamId.value) return drill.value;
  const child = drill.value.children.find(item => item.id === drillTeamId.value);
  return child ?? drill.value;
});

/* ---------- 总览 ---------- */

const cycleKrs = computed(() => (krs.value ?? []).filter(kr => kr.cycleId === store.cycleId));
const avgAchievement = computed(() => calcAvgAchievement(cycleKrs.value));

const exceededCount = computed(
  () =>
    cycleKrs.value.filter(
      kr =>
        calcProgress({
          start: kr.startValue,
          target: kr.targetValue,
          current: kr.currentValue,
          direction: kr.direction
        }) >= 1
    ).length
);

const bestKr = computed(() =>
  cycleKrs.value.length
    ? cycleKrs.value.slice().sort(
        (a, b) =>
          calcProgress({
            start: b.startValue,
            target: b.targetValue,
            current: b.currentValue,
            direction: b.direction
          }) -
          calcProgress({
            start: a.startValue,
            target: a.targetValue,
            current: a.currentValue,
            direction: a.direction
          })
      )[0]
    : null
);

/** 各团队 KR 数（迷你柱图） */
const teamKrBars = computed(() =>
  buildMiniBars({
    data: (teams.value ?? []).map(team => (krs.value ?? []).filter(kr => kr.teamId === team.id).length),
    width: 160,
    height: 40,
    gap: 8
  })
);
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">OKR 统计可视化</h1>
        <p class="okr-page__desc">6 维度 · 目标值 vs 实际值 · 全团队可见（本期不做公开墙）</p>
      </div>
      <NSpace align="center">
        <NRadioGroup v-model:value="teamId" size="small">
          <NRadioButton v-for="option in teamOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </NRadioButton>
        </NRadioGroup>
        <NSwitch v-model:value="showTarget">
          <template #checked>显示目标值</template>
          <template #unchecked>显示目标值</template>
        </NSwitch>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="KR 总数" :value="String(krs?.length ?? 0)" />
      <StatCard label="平均达成度" :value="`${avgAchievement.toFixed(1)}%`" />
      <StatCard label="已超越 KR" :value="String(exceededCount)" accent="var(--okr-success)" />
      <div class="okr-page__best">
        <p class="okr-page__best-label">最佳 KR</p>
        <p class="okr-page__best-title">{{ bestKr ? bestKr.title : '暂无数据' }}</p>
      </div>
    </section>

    <!--
      20261104-chenweihua 布局重排：
      雷达卡由「与达成分布同处一行」改为跨两行，右列依次堆叠「达成分布」+「目标达成排行」。
      卡片边缘靠网格拉伸对齐，雷达卡高度自然等于右列两卡之和 + 行间距，无需写死 height；
      原来雷达下方那一整块留白（达成分布比雷达矮很多）随之消失。
    -->
    <div class="okr-page__grid okr-page__grid--radar">
      <SectionCard
        :title="`六维达成雷达 · ${activeSeriesName}`"
        subtitle="外圈为目标值参考位"
        :loading="radarLoading"
        class="okr-page__radar"
      >
        <OkrRadarChart
          v-if="radar && activeSeries"
          :dimensions="radar.dimensions"
          :series="showTarget ? radar.series : [activeSeries]"
          :size="360"
          :colors="OKR_PALETTE"
        />
        <NEmpty v-else-if="!radarLoading" description="暂无维度数据" size="small" />
      </SectionCard>

      <SectionCard title="达成分布" subtitle="三档达成占比" :loading="distLoading">
        <AchievementBar v-if="distribution" :items="distribution" />
        <div class="okr-page__ring">
          <ProgressRing :value="avgAchievement" :size="120" label="平均达成" />
        </div>
      </SectionCard>

      <SectionCard title="目标达成排行" subtitle="按目标级加权得分（前端算，不落库）" :loading="krLoading">
        <svg class="okr-page__rank-chart" viewBox="0 0 240 120" preserveAspectRatio="none">
          <rect
            v-for="(bar, index) in rankingBars"
            :key="index"
            :x="bar.x"
            :y="bar.y"
            :width="bar.width"
            :height="bar.height"
            :fill="index === 0 ? 'var(--okr-primary)' : 'var(--okr-border-strong)'"
          />
        </svg>
        <ol class="okr-page__rank-list">
          <li v-for="(item, index) in topRanking" :key="item.objectiveId" class="okr-page__rank">
            <span class="okr-page__rank-index">{{ index + 1 }}</span>
            <span class="okr-page__rank-name">{{ item.objectiveId }}（{{ item.krCount }} KR）</span>
            <span class="okr-page__rank-score">{{ item.score.toFixed(1) }}</span>
          </li>
        </ol>
      </SectionCard>
    </div>

    <SectionCard title="组织下钻" subtitle="全公司 → 团队，达成度由 KR 现算">
      <template #extra>
        <NSelect
          v-model:value="drillTeamId"
          size="small"
          class="okr-page__select"
          :options="[{ label: '全部团队', value: '' }, ...(teams ?? []).map(t => ({ label: t.name, value: t.id }))]"
        />
      </template>
      <div v-if="visibleDrill" class="okr-page__drill">
        <div class="okr-page__drill-node">
          <p class="okr-page__drill-label">{{ visibleDrill.label }}</p>
          <p class="okr-page__drill-value">{{ visibleDrill.avgAchievement.toFixed(1) }}%</p>
          <KrWeightBar :weight="visibleDrill.avgAchievement" :achievement="visibleDrill.avgAchievement" compact />
        </div>
        <div
          v-for="child in visibleDrill.children"
          :key="child.id"
          class="okr-page__drill-node okr-page__drill-node--child"
        >
          <p class="okr-page__drill-label">{{ child.label }}</p>
          <p class="okr-page__drill-value">{{ child.avgAchievement.toFixed(1) }}%</p>
          <KrWeightBar :weight="child.avgAchievement" :achievement="child.avgAchievement" compact />
        </div>
      </div>
      <NEmpty v-else-if="!drillLoading" description="暂无下钻数据" size="small" />
    </SectionCard>

    <SectionCard title="维度差距" subtitle="实际值 - 目标值，升序排列（最需改进在前）">
      <ul class="okr-page__gaps">
        <li v-for="item in dimensionGaps" :key="item.label" class="okr-page__gap">
          <span class="okr-page__gap-label">{{ item.label }}</span>
          <div class="okr-page__gap-track">
            <div
              class="okr-page__gap-fill"
              :style="{
                width: `${Math.min(Math.abs(item.gap), 100)}%`,
                background: item.gap >= 0 ? 'var(--okr-success)' : 'var(--okr-danger)'
              }"
            />
          </div>
          <span class="okr-page__gap-value" :class="item.gap >= 0 ? 'okr-page__up' : 'okr-page__down'">
            {{ item.gap > 0 ? '+' : '' }}{{ item.gap }}
          </span>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="各团队 KR 数量" subtitle="迷你柱图（手写 SVG）">
      <svg class="okr-page__team-chart" viewBox="0 0 160 40" preserveAspectRatio="none">
        <rect
          v-for="(bar, index) in teamKrBars"
          :key="index"
          :x="bar.x"
          :y="bar.y"
          :width="bar.width"
          :height="bar.height"
          fill="var(--okr-chart-3)"
        />
      </svg>
      <ul class="okr-page__team-legend">
        <li v-for="(team, index) in teams ?? []" :key="team.id">
          {{ team.name }} · {{ (krs ?? []).filter(kr => kr.teamId === team.id).length }} 个 KR
          <span v-if="index === 0">（第 1 根柱）</span>
        </li>
      </ul>
    </SectionCard>
  </div>
</template>

<style scoped>
/*
 * 20261104-chenweihua 页面底色交给系统：
 * 原先这里写死 background: var(--okr-bg)（#f7f8fa），会盖住框架给页面根的
 * bg-layout（--layout-bg-color）——浅色下只是色差极小的两档灰，暗色主题下
 * 整页仍是亮灰，属于实色底漏色。删掉这一行后页面根自身不再有底色，
 * 浅色/暗色/用户自定义背景全部由系统统一提供，卡片层次靠 --okr-surface 白底维持。
 */
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--okr-space-gap);
}

.okr-page__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-page__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__best {
  padding: var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  background: var(--okr-surface);
}

.okr-page__best-label {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__best-title {
  margin: 4px 0 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-page__grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: var(--okr-space-gap);
  align-items: start;
}

/*
 * 20261104-chenweihua 雷达卡与右列两卡等高：
 * - 网格改成两行，雷达卡占据左列两行（grid-row: span 2），右列由「达成分布」+「目标达成排行」顺排；
 * - align-items: stretch 让雷达卡被拉伸到两行之和，高度完全由右列内容决定，这里不写死 height；
 * - SectionCard 根节点转为纵向 flex，body 才能吃掉拉伸出来的多余高度，图垂直居中后
 *   余量均匀分在上下，卡片底边与右列第二张卡齐平。
 */
.okr-page__grid--radar {
  grid-template-rows: auto auto;
  align-items: stretch;
}

.okr-page__grid--radar > .okr-page__radar {
  grid-row: 1 / span 2;
  display: flex;
  flex-direction: column;
}

.okr-page__radar :deep(.okr-section-card__body) {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 雷达 svg 是 width:100%，:size 只定义 viewBox 坐标系 —— 左列一宽图就被等比拉高，
   这正是原卡过高的根因。给图一个宽度上限，高度随 viewBox 同步收敛：
   520 是让「图 + 标题栏 + 内边距 + 图例」≈ 右列两卡之和的取值，
   两侧都不再被对方撑出多余空白。 */
.okr-page__radar :deep(.okr-radar) {
  width: 100%;
  max-width: 520px;
}

.okr-page__ring {
  display: flex;
  justify-content: center;
  margin-top: var(--okr-space-section);
}

.okr-page__gaps {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-page__gap {
  display: grid;
  grid-template-columns: 80px 1fr 56px;
  align-items: center;
  gap: var(--okr-space-gap);
}

.okr-page__gap-label {
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__gap-track {
  height: 8px;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-surface-muted);
  overflow: hidden;
}

.okr-page__gap-fill {
  height: 100%;
  border-radius: var(--okr-radius-pill);
}

.okr-page__gap-value {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.okr-page__up {
  color: var(--okr-success);
}

.okr-page__down {
  color: var(--okr-danger);
}

.okr-page__rank-chart {
  width: 100%;
  height: 120px;
}

.okr-page__rank-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: var(--okr-space-field) 0 0;
  padding: 0;
  list-style: none;
}

.okr-page__rank {
  display: grid;
  grid-template-columns: 20px 1fr 56px;
  gap: var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-page__rank-index {
  color: var(--okr-text-tertiary);
}

.okr-page__rank-score {
  text-align: right;
  font-weight: 600;
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
}

.okr-page__select {
  width: 160px;
}

.okr-page__drill {
  display: flex;
  flex-wrap: wrap;
  gap: var(--okr-space-gap);
}

.okr-page__drill-node {
  flex: 1;
  min-width: 180px;
  padding: var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  background: var(--okr-surface);
}

.okr-page__drill-node--child {
  background: var(--okr-surface-muted);
}

.okr-page__drill-label {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__drill-value {
  margin: 4px 0 8px;
  font-size: 22px;
  font-weight: 600;
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
}

.okr-page__team-chart {
  width: 160px;
  height: 40px;
}

.okr-page__team-legend {
  margin: var(--okr-space-field) 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}
</style>
