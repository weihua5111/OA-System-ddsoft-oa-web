<script setup lang="ts">
/**
 * OKR 总览看板（O1）
 *
 * 20261010-chenweihua:页面只做「编排 + 布局」，图表与卡片全部下沉到 components/，
 * 这样文件才能守住 500 行上限（规范 §4.2）。
 * 6 张 StatCard 的数值与 fetchDashboardSummary 逐项一致，验收时可直接对表。
 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  fetchAchievementDistribution,
  fetchAllTaskLinks,
  fetchCycles,
  fetchDashboardSummary,
  fetchKeyResults,
  fetchObjectiveTree,
  fetchRadarData
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import OkrRadarChart from '@/views/okr/components/OkrRadarChart.vue';
import AchievementBar from '@/views/okr/components/AchievementBar.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcProgress } from '@/views/okr/utils/score';
import { formatMetricValue } from '@/views/okr/utils/format';
import { CYCLE_STATUS_LABEL } from '@/types/api/okr';
import { OKR_ACCENT, OKR_SEMANTIC } from '@/views/okr/tokens';
import type { OkrKeyResult, OkrObjectiveNode, OkrTaskLink, RadarSeries } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: summary } = useOkrPage(fetchDashboardSummary);
const { data: radar, loading: radarLoading } = useOkrPage(fetchRadarData);
const { data: distribution, loading: distLoading } = useOkrPage(fetchAchievementDistribution);
const { data: krs } = useOkrPage(fetchKeyResults);
const { data: tree } = useOkrPage(fetchObjectiveTree);
const { data: cycles } = useOkrPage(() => fetchCycles());

/** 「今天」只算一次，避免模板里每次渲染都新建Date（也会让快照测试不稳定） */
const today = new Date().toISOString().slice(0, 10);

/** 维度卡：取雷达图当前系列的前 4 个维度，按达成率排序 */
const dimensionCards = computed(() => {
  const series: RadarSeries[] = radar.value?.series ?? [];
  const first = series[0];
  if (!first) return [];
  return first.points
    .map(point => ({
      ...point,
      percent: first.points.length ? (point.actual / point.target) * 100 : 0
    }))
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 4);
});

/** 最强 / 最弱维度：同一份dimensionCards 反向取，用于左右对照卡 */
const strongest = computed(() => dimensionCards.value[0]);
const weakest = computed(() => dimensionCards.value[dimensionCards.value.length - 1]);

/** 目标树：递归取节点，供「目标级汇总分」展示（前端算分，不落库） */
const rootObjectives = computed<OkrObjectiveNode[]>(() => tree.value ?? []);

function krPercent(kr: OkrKeyResult): number {
  return (
    calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    }) * 100
  );
}

/**
 * 🔴 红线统计：任务全完成但 KR 未达标的条目数
 * 20261010-chenweihua:这里只统计与提示，绝不回写 KR.currentValue（v3.1 §2）。
 */
const { data: allLinks } = useOkrPage(() => fetchAllTaskLinks());
const redLineItems = computed(() => {
  const links: OkrTaskLink[] = allLinks.value ?? [];
  const list: OkrKeyResult[] = krs.value ?? [];
  return links
    .filter(link => link.taskProgress >= 100)
    .map(link => {
      const kr = list.find(item => item.id === link.keyResultId);
      return kr && krPercent(kr) < 100 ? { kr, link } : null;
    })
    .filter((item): item is { kr: OkrKeyResult; link: OkrTaskLink } => item !== null);
});

function goKr(): void {
  router.push('/okr/key-result/detail');
}

/** 20261104-chenweihua:周期下拉选项由 fetchCycles() 接口数据现算，不写死在下拉里 */
const cycleOptions = computed(() =>
  (cycles.value ?? []).map(c => ({ label: `${c.name}（${CYCLE_STATUS_LABEL[c.status]}）`, value: c.id }))
);

/** 当前周期的名称与周次，供页头描述用 */
const currentCycle = computed(() => (cycles.value ?? []).find(c => c.id === store.cycleId));
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">OKR 总览看板</h1>
        <p class="okr-page__desc">
          {{ currentCycle?.name ?? '当前周期' }} · 数据截至 {{ today }}，本周为第
          {{ currentCycle?.currentWeek ?? 0 }} 周， 第 6 周为中期干预检查点。
        </p>
      </div>
      <NSpace>
        <NSelect
          class="okr-page__cycle-select"
          :value="store.cycleId"
          :options="cycleOptions"
          @update:value="store.setCycleId"
        />
        <NButton type="primary" @click="router.push('/okr/checkin')">去打卡</NButton>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="目标总数" :value="String(summary?.objectiveTotal ?? 0)" hint="当前周期内的目标数量" />
      <StatCard label="KR 总数" :value="String(summary?.krTotal ?? 0)" hint="全部关键结果数量" />
      <StatCard
        label="整体达成度"
        :value="`${(summary?.avgAchievement ?? 0).toFixed(1)}%`"
        :accent="OKR_ACCENT.primary"
        hint="按 KR 权重加权"
      />
      <StatCard
        label="平均信心度"
        :value="(summary?.avgConfidence ?? 0).toFixed(2)"
        hint="不参与评分，仅用于风险识别"
        :accent="OKR_ACCENT.chart2"
      />
      <StatCard
        label="待处理阻塞"
        :value="String(summary?.blockerCount ?? 0)"
        :accent="OKR_SEMANTIC.warning"
        hint="未升级 + 已升级"
      />
      <StatCard
        label="本周打卡完成率"
        :value="`${(summary?.checkinRate ?? 0).toFixed(1)}%`"
        :accent="OKR_SEMANTIC.success"
        hint="已打卡 KR / 应打卡 KR"
      />
    </section>

    <!--
      20261010-chenweihua 布局重排：
      左列雷达卡跨 2 行，右侧「达成分布」+「最强/最弱维度」上下堆叠，
      网格按行对齐后雷达卡高度自然等于右侧两卡之和，无需写死高度。
    -->
    <div class="okr-page__grid okr-page__grid--radar">
      <SectionCard
        title="六维达成雷达"
        subtitle="3 个团队 × 6 个维度，目标值 vs 实际值"
        :loading="radarLoading"
        class="okr-page__radar"
      >
        <div v-if="radar" class="okr-page__radar-figure">
          <OkrRadarChart :dimensions="radar.dimensions" :series="radar.series" :size="320" />
        </div>
        <NEmpty v-else-if="!radarLoading" description="当前周期暂无维度数据" size="small" />
      </SectionCard>

      <SectionCard title="达成分布" subtitle="三档达成占比" :loading="distLoading">
        <div class="okr-page__distribution">
          <AchievementBar v-if="distribution" :items="distribution" />
          <NEmpty v-else-if="!distLoading" description="暂无 KR 数据" size="small" />
          <div class="okr-page__rings">
            <ProgressRing
              :value="summary?.avgAchievement ?? 0"
              :size="104"
              label="整体达成"
              :color="OKR_ACCENT.primary"
            />
            <ProgressRing
              :value="(summary?.avgConfidence ?? 0) * 100"
              :size="104"
              label="平均信心"
              :color="OKR_ACCENT.chart2"
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="最强 / 最弱维度" subtitle="同一份维度数据的两端对照" class="okr-page__compare-card">
        <div v-if="strongest" class="okr-page__compare">
          <div class="okr-page__compare-item">
            <p class="okr-page__compare-tag okr-page__compare-tag--best">最强维度</p>
            <p class="okr-page__compare-name">{{ strongest.label }}</p>
            <p class="okr-page__compare-value">{{ strongest.actual }} / {{ strongest.target }}</p>
          </div>
          <div v-if="weakest" class="okr-page__compare-item">
            <p class="okr-page__compare-tag okr-page__compare-tag--worst">最弱维度</p>
            <p class="okr-page__compare-name">{{ weakest.label }}</p>
            <p class="okr-page__compare-value">{{ weakest.actual }} / {{ weakest.target }}</p>
            <NButton text type="primary" size="small" @click="router.push('/okr/risk')">查看风险</NButton>
          </div>
        </div>
        <NEmpty v-else description="暂无维度数据" size="small" />
      </SectionCard>
    </div>

    <div class="okr-page__grid okr-page__grid--even">
      <SectionCard title="维度达成率" subtitle="按达成率排序取前 4 个维度">
        <div class="okr-page__dimension-list">
          <div v-for="item in dimensionCards" :key="item.dimensionKey" class="okr-page__dimension">
            <div class="okr-page__dimension-head">
              <span>{{ item.label }}</span>
              <span class="okr-page__dimension-numbers">{{ item.actual }} / {{ item.target }}</span>
            </div>
            <KrWeightBar :weight="item.percent" :achievement="item.percent" compact width="100%" />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="🔴 任务完成 ≠ KR 达成" subtitle="关联任务全部完成但指标未达标，需人工确认后走打卡更新">
        <NAlert v-if="!redLineItems.length" type="success" :bordered="false">当前没有需要补充指标值的 KR。</NAlert>
        <ul v-else class="okr-page__redline">
          <li v-for="item in redLineItems" :key="item.kr.id" class="okr-page__redline-item">
            <div class="okr-page__redline-main">
              <OkrTitleLink :id="item.kr.id" :label="item.kr.title" type="kr" link-class="okr-page__redline-title" />
              <span class="okr-page__redline-desc">
                关联任务「{{ item.link.taskTitle }}」进度 100%，但指标
                {{ formatMetricValue(item.kr.currentValue, item.kr.metricType) }} /
                {{ formatMetricValue(item.kr.targetValue, item.kr.metricType) }}（达成
                {{ krPercent(item.kr).toFixed(1) }}%）
              </span>
            </div>
            <NSpace align="center">
              <StatusBadge :status="item.kr.status" size="tiny" />
              <NButton size="small" @click="goKr">去更新指标值</NButton>
            </NSpace>
          </li>
        </ul>
      </SectionCard>
    </div>

    <SectionCard title="组织对齐概览" subtitle="公司 → 部门 → 团队 自上而下层层分解">
      <div class="okr-page__roots">
        <div v-for="root in rootObjectives" :key="root.id" class="okr-page__root">
          <OkrTitleLink :id="root.id" :label="root.title" link-class="okr-page__root-title" />
          <p class="okr-page__root-meta">负责人 {{ root.ownerName }} · 下级目标 {{ root.children.length }} 个</p>
        </div>
        <NEmpty v-if="!rootObjectives.length" description="暂无对齐数据" size="small" />
      </div>
      <template #footer>
        <span>目标级汇总分由 calcObjectiveScore(krs) 前端加权计算，不落库。</span>
      </template>
    </SectionCard>
  </div>
</template>

<style scoped>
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
  align-items: flex-start;
  justify-content: space-between;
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
  line-height: 20px;
  color: var(--okr-text-tertiary);
}

.okr-page__cycle-select {
  width: 200px;
}

.okr-page__stats {
  display: grid;
  /* 20261010-chenweihua：minmax 下限代替 1fr，窄屏时 6 张卡会挤成一条；
     auto-fit + minmax 让卡片在空间不足时自动降列，而不是把内容压扁。 */
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--okr-space-gap);
}

/*
 * 20261010-chenweihua 布局调整（雷达卡过大、与邻卡不协调）：
 * - okr-radar 的 svg 是 width:100%，:size 只定义 viewBox 坐标系，
 *   卡片一宽图就被拉得巨大 ⇒ 改为 5fr/3fr，雷达卡收窄；
 * - okr-radar__figure 给 svg 一个 max-width 上限，viewBox 等比缩放后自然居中，
 *   高度随之收敛，避免"一张巨图 + 右侧大片留白"；
 * - 第二行两张卡内容量相当，用 1fr 1fr，不再沿用第一行的非等比。
 */
.okr-page__grid {
  display: grid;
  grid-template-columns: 5fr 3fr;
  gap: var(--okr-space-gap);
  align-items: start;
}

.okr-page__grid--even {
  grid-template-columns: 1fr 1fr;
}

/*
 * 雷达卡跨 2 行：左侧雷达图与右侧「达成分布 + 最强/最弱」两张卡对齐。
 * 网格行高由右侧两张卡的内容决定，雷达卡作为跨行项被拉伸，
 * 高度自然等于两卡之和 + 行间距 —— 不需要写死 height。
 */
.okr-page__grid--radar {
  grid-template-columns: 5fr 3fr;
  grid-template-rows: auto auto;
  align-items: stretch;
}

.okr-page__grid--radar > .okr-page__radar {
  grid-row: 1 / span 2;
  /* 跨行项默认居中，需改为顶部对齐让内容紧贴标题栏 */
  align-self: start;
}

/* 雷达卡跨两行后内部留白会偏大，收紧一下并让图垂直居中。
   SectionCard 的 body 带它自己的 scoped 属性，故用 :deep() 才能命中。 */
.okr-page__radar :deep(.okr-section-card__body) {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100%;
}

/* 红线卡收进半宽列后，条目改为纵向堆叠，避免标题与按钮互相挤压 */
.okr-page__redline-item {
  flex-direction: column;
  align-items: stretch;
  gap: var(--okr-space-field);
}

/* 雷达卡内容：限宽居中，避免 svg 撑满整卡 */
.okr-page__radar-figure {
  display: flex;
  justify-content: center;
  width: 100%;
  max-width: 360px;
  margin: 0 auto;
}

/* 达成分布卡内容列宽收紧，与左侧雷达卡视觉体量匹配 */
.okr-page__distribution {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-section);
}

.okr-page__rings {
  display: flex;
  justify-content: space-around;
  gap: var(--okr-space-gap);
  margin-top: 0;
}

.okr-page__dimension-list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-page__dimension-head {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--okr-text-secondary);
  margin-bottom: 4px;
}

.okr-page__dimension-numbers {
  font-variant-numeric: tabular-nums;
  color: var(--okr-text-tertiary);
}

.okr-page__compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--okr-space-gap);
}

.okr-page__compare-item {
  padding: var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}

.okr-page__compare-tag {
  margin: 0;
  font-size: 12px;
  font-weight: 500;
}

.okr-page__compare-tag--best {
  color: var(--okr-success);
}

.okr-page__compare-tag--worst {
  color: var(--okr-warning);
}

.okr-page__compare-name {
  margin: 4px 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-page__compare-value {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 600;
  color: var(--okr-text-secondary);
  font-variant-numeric: tabular-nums;
}

.okr-page__redline {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-page__redline-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--okr-space-gap);
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-left: 3px solid var(--okr-danger);
  border-radius: var(--okr-radius-control);
  background: var(--okr-danger-subtle);
}

.okr-page__redline-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.okr-page__redline-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-page__redline-desc {
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-page__roots {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-page__root {
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}

.okr-page__root-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-page__root-meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

/* 窄屏：两列网格降为单列，雷达图限宽随之放开到容器宽度 */
@media (max-width: 1100px) {
  .okr-page__grid,
  .okr-page__grid--even,
  .okr-page__grid--radar {
    grid-template-columns: 1fr;
  }

  /* 单列下不再跨行，否则雷达卡会被拉到两倍高 */
  .okr-page__grid--radar > .okr-page__radar {
    grid-row: auto;
  }

  .okr-page__radar :deep(.okr-section-card__body) {
    min-height: 0;
  }

  .okr-page__header {
    flex-direction: column;
  }
}

@media (max-width: 720px) {
  .okr-page__compare {
    grid-template-columns: 1fr;
  }
}
</style>
