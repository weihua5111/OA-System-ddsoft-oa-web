<script setup lang="ts">
/**
 * OKR 总览看板（O1）
 *
 * 20261106-chenweihua：整页重写接真实接口，旧版逐条对着后端源码核过，删掉六处 mock 时代的发明：
 * 1. 🔴 `fetchDashboardSummary` / `fetchAchievementDistribution` / `fetchAllTaskLinks` 三个函数
 *    后端没有。真实端点是 `/okr/stat/summary`、`/okr/stat/distribution`，而**全局任务关联列表**
 *    压根不存在（只有按 KR 取任务的 `/okr/task/link?keyResultId=`）。
 * 2. 🔴 汇总字段换成后端 `SummaryData` 的 6 个真字段（objectiveCount / krCount / onTrackCount /
 *    atRiskCount / offTrackCount / avgScore）。旧代码的 `avgAchievement`/`avgConfidence`/
 *    `blockerCount`/`checkinRate` 四个都不存在；`avgScore` 是 0-1 且**一条评分都没有时返回 null**，
 *    显示 `--`，不能渲染成 0。
 * 3. 🔴 雷达旧代码读 `radar.series[].points[].target/actual` 双系列，还写了「外圈为目标值参考位」。
 *    后端 `RadarData` 只给一组 0-1 比率，没有目标值系列，那条参考位是句假话 ⇒ 与算法一起删。
 * 4. 🔴「任务完成 ≠ KR 达成」红线卡要遍历所有 KR 的关联任务，等于在总览发 N+1 次请求；
 *    判定留在 KR 详情页的关联任务面板，本页只在页脚指路，不再假装统计过。
 * 5. 周期字段是 `cycleName` / `weekCount` / `status`；旧代码写的 `c.name`、`c.currentWeek`
 *    后端都没有（`cycleWeek` 是干预接口的**入参**，不是周期表列）⇒ 页头不再显示「第 N 周」。
 * 6. 🔴 口径一致性：`/okr/stat/*` 与 `/okr/goal/page` 都收 deptId，`/okr/keyResult/page` 不收。
 *    所以本页不摆 KR 列表，否则上面卡片是「本部门」、下面是「全公司」，两处数字天然对不上。
 *    「第 6 周为中期干预检查点」这类写死的阈值文案同步删掉——阈值只在后端 `HealthChecker` 里。
 *
 * 20261110-chenweihua：加「跨周期趋势」卡（`GET /okr/stat/trend`，与统计分析页同一组件同一口径）。
 * 它按周期成线，🔴 不随本页的周期下拉变化，副标题与页脚都写明了这一点。
 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  fetchCycleTrend,
  fetchCycles,
  fetchDistribution,
  fetchObjectives,
  fetchRadarData,
  fetchSummary,
  fetchTeams
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import AchievementBar from '@/views/okr/components/AchievementBar.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrCycleTrendChart from '@/views/okr/components/OkrCycleTrendChart.vue';
import OkrRadarChart from '@/views/okr/components/OkrRadarChart.vue';
import OkrScopeSelect from '@/views/okr/components/OkrScopeSelect.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import PageHeader from '@/views/okr/components/PageHeader.vue';
import PageToolbar from '@/views/okr/components/PageToolbar.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { PLACEHOLDER, formatDate, formatPercent, formatScore, formatWeight } from '@/views/okr/utils/format';
import { TOP_PARENT_ID } from '@/views/okr/utils/tree';
import { CYCLE_STATUS_LABEL, RADAR_DIMENSIONS, RADAR_DIMENSION_LABEL } from '@/types/api/okr';
import type { OkrSummary, RadarDimension } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: summary, error: summaryError } = useOkrPage(() => fetchSummary(store.cycleId, store.deptId || undefined));
const {
  data: radar,
  loading: radarLoading,
  error: radarError
} = useOkrPage(() => fetchRadarData(store.cycleId, store.deptId || undefined));
const {
  data: distribution,
  loading: distLoading,
  error: distError
} = useOkrPage(() => fetchDistribution(store.cycleId, store.deptId || undefined));
const { data: objectives, loading: objectivesLoading, error: objectivesError } = useOkrPage(fetchObjectives);
const { data: cycles } = useOkrPage(() => fetchCycles());
const { data: teams } = useOkrPage(() => fetchTeams());
/**
 * 跨周期趋势（`GET /okr/stat/trend`）：只吃 deptId，🔴 不吃上面那个周期下拉——
 * 这条线就是把每个周期各算一遍再连起来，随周期切换反而看不懂。
 */
const {
  data: trend,
  loading: trendLoading,
  error: trendError
} = useOkrPage(() => fetchCycleTrend(undefined, store.deptId || undefined));

/** 各区块独立取数、独立失败，提示要逐条列出来，不能合并成一句「加载失败」 */
const errorTexts = computed(() =>
  [summaryError.value, radarError.value, distError.value, objectivesError.value, trendError.value].filter(Boolean)
);

/** 趋势点为空时不画空图，交给 EmptyState 说明原因 */
const trendRows = computed(() => trend.value ?? []);

/* ---------- 周期与团队范围 ---------- */

const cycleOptions = computed(() =>
  (cycles.value ?? []).map(cycle => ({
    label: `${cycle.cycleName}（${CYCLE_STATUS_LABEL[cycle.status]}）`,
    value: cycle.id
  }))
);

const currentCycle = computed(() => (cycles.value ?? []).find(cycle => cycle.id === store.cycleId) ?? null);

/** NSelect 抛出的 value 比 string 宽，收回来再交给 store */
function setCycle(value: string | number): void {
  store.setCycleId(String(value));
}

const scopeLabel = computed(() => {
  if (!store.deptId) return '全公司';
  const hit = (teams.value ?? []).find(team => team.id === store.deptId);
  return hit ? hit.name : store.deptId;
});

/** 只报后端有的列：名称、起止日期、周数、状态；周次是运行期概念，界面不自算 */
const headerDesc = computed(() => {
  const cycle = currentCycle.value;
  if (!cycle) return '当前周期未解析出来，下列区块都不取数（不用假周期占位）';
  return (
    `${cycle.cycleName} · ${formatDate(cycle.startDate)} ~ ${formatDate(cycle.endDate)} · 共 ${cycle.weekCount} 周` +
    ` · 状态 ${CYCLE_STATUS_LABEL[cycle.status]} · 范围 ${scopeLabel.value}`
  );
});

/* ---------- 雷达（后端单系列，0-1 比率） ---------- */

/** 样本量为 0 时五维全 null，画出来只是中心点——不如直接说明「无从计算」 */
const radarEmpty = computed(() => (radar.value?.keyResultCount ?? 0) === 0);

const radarAxes = computed(() => RADAR_DIMENSIONS.map(key => ({ key, label: RADAR_DIMENSION_LABEL[key] })));

const radarSeries = computed(() => [
  {
    name: scopeLabel.value,
    values: RADAR_DIMENSIONS.map(key => {
      const ratio = radar.value?.dimensions[key];
      return ratio === undefined || ratio === null ? null : ratio * 100;
    })
  }
]);

function ratioOf(key: RadarDimension): number | null {
  const ratio = radar.value?.dimensions[key];
  return ratio === undefined || ratio === null ? null : ratio;
}

function ratioText(ratio: number | null): string {
  return ratio === null ? PLACEHOLDER : formatPercent(ratio, 1);
}

const dimensionRows = computed(() =>
  RADAR_DIMENSIONS.map(key => ({ key, label: RADAR_DIMENSION_LABEL[key], ratio: ratioOf(key) }))
);

/* ---------- 达成 / 阻塞 ---------- */

/** 未闭环阻塞：后端只在 RadarData 里带这个计数（QualityData 是同一个口径，本页不重复请求） */
const openBlockerCount = computed(() => radar.value?.openBlockerCount ?? 0);

/**
 * 🔴 summary 没取到就是「不知道」，显示 `--` 而不是 0：
 * 统计卡上的 0 会被读成「这个范围内没有目标」，而真实情况是接口失败——那是编出来的数据。
 */
function summaryCount(pick: (data: OkrSummary) => number): string {
  return summary.value ? String(pick(summary.value)) : PLACEHOLDER;
}

/* ---------- 目标对齐概览 ---------- */

const objectiveById = computed(() => new Map((objectives.value ?? []).map(item => [item.id, item])));

const childCountById = computed(() => {
  const map = new Map<string, number>();
  (objectives.value ?? []).forEach(item => {
    map.set(item.parentId, (map.get(item.parentId) ?? 0) + 1);
  });
  return map;
});

/**
 * 顶层目标 = `parentId='0'`（后端约定），另外还要带上「父目标不在当前范围」的孤儿：
 * 切到某个部门时父目标常被过滤掉，只按 '0' 筛会把这些目标整条消失，看起来像少数据。
 */
const rootObjectives = computed(() =>
  (objectives.value ?? []).filter(item => item.parentId === TOP_PARENT_ID || !objectiveById.value.has(item.parentId))
);
</script>

<template>
  <div class="okr-page">
    <PageHeader title="OKR 总览看板" :description="headerDesc" inline>
      <PageToolbar class="okr-page__toolbar">
        <NSelect
          class="okr-page__cycle"
          size="small"
          :value="store.cycleId"
          :options="cycleOptions"
          @update:value="setCycle"
        />
        <OkrScopeSelect class="okr-page__scope" :teams="teams ?? []" />
        <NButton size="small" type="primary" @click="router.push('/okr/checkin')">去打卡</NButton>
      </PageToolbar>
    </PageHeader>

    <NAlert v-if="errorTexts.length" type="error" title="部分区块取数失败" :bordered="false">
      <p v-for="(text, index) in errorTexts" :key="index" class="okr-page__error-line">{{ text }}</p>
    </NAlert>

    <section class="okr-page__stats">
      <StatCard label="目标数" :value="summaryCount(d => d.objectiveCount)" hint="当前范围内的目标条数" />
      <StatCard label="KR 数" :value="summaryCount(d => d.krCount)" hint="当前范围内的关键结果条数" />
      <StatCard
        label="正常推进"
        :value="summaryCount(d => d.onTrackCount)"
        :hint="`信心度 on_track，共 ${summaryCount(d => d.krCount)} 条 KR`"
        accent="var(--okr-success)"
      />
      <StatCard
        label="有风险"
        :value="summaryCount(d => d.atRiskCount)"
        hint="信心度 at_risk（负责人自报）"
        accent="var(--okr-warning)"
      />
      <StatCard
        label="已偏航"
        :value="summaryCount(d => d.offTrackCount)"
        hint="信心度 off_track，需进中期干预"
        accent="var(--okr-danger)"
      />
      <StatCard
        label="KR 平均得分"
        :value="formatScore(summary?.avgScore)"
        hint="0-1；本范围还没有评分时显示 --"
        accent="var(--okr-primary)"
      />
    </section>

    <div class="okr-page__grid okr-page__grid--radar">
      <SectionCard
        class="okr-page__radar"
        title="五维健康雷达"
        subtitle="后端 /okr/stat/radar：达成率 / 进度率 / 健康率 / 打卡率 / 无阻塞率"
        :loading="radarLoading"
      >
        <div v-if="radar && !radarEmpty" class="okr-page__radar-body">
          <OkrRadarChart :axes="radarAxes" :series="radarSeries" :size="340" :max="100" />
          <p class="okr-page__note">
            基于 {{ radar.keyResultCount }} 条 KR 计算 · 未闭环阻塞 {{ openBlockerCount }} 个。 无数据的维度后端返回
            null，顶点落圆心并显示 --，不折算成 0。
          </p>
        </div>
        <EmptyState v-else-if="!radarLoading" size="small" description="当前周期与范围内没有 KR 样本，雷达无从计算" />
      </SectionCard>

      <SectionCard title="达成分布" subtitle="评分档位：达标 / 基本达标 / 未达标 / 未评分" :loading="distLoading">
        <div class="okr-page__distribution">
          <AchievementBar v-if="distribution" :distribution="distribution" />
          <EmptyState v-else-if="!distLoading" size="small" description="暂无评分数据" />
          <div class="okr-page__rings">
            <ProgressRing
              :value="(ratioOf('checkinRate') ?? 0) * 100"
              :size="104"
              label="打卡率"
              :value-text="ratioText(ratioOf('checkinRate'))"
              color="var(--okr-success)"
            />
            <ProgressRing
              :value="(ratioOf('blockerFreeRate') ?? 0) * 100"
              :size="104"
              label="无阻塞率"
              :value-text="ratioText(ratioOf('blockerFreeRate'))"
              color="var(--okr-info)"
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="五维明细" subtitle="与雷达同源，数值为后端 0-1 比率换算的百分数">
        <ul v-if="radar && !radarEmpty" class="okr-page__dims">
          <li v-for="row in dimensionRows" :key="row.key" class="okr-page__dim">
            <div class="okr-page__dim-head">
              <span class="okr-page__dim-label">{{ row.label }}</span>
              <span class="okr-page__dim-value">{{ ratioText(row.ratio) }}</span>
            </div>
            <div class="okr-page__dim-track">
              <div class="okr-page__dim-fill" :style="{ width: row.ratio === null ? '0%' : `${row.ratio * 100}%` }" />
            </div>
          </li>
        </ul>
        <EmptyState v-else size="small" description="当前周期与范围内没有 KR 样本" />
      </SectionCard>
    </div>

    <SectionCard
      title="跨周期趋势"
      subtitle="最近 8 个周期（含已归档）的达成率与打卡率；不随上方周期下拉切换"
      :loading="trendLoading"
    >
      <OkrCycleTrendChart v-if="trendRows.length" :rows="trendRows" height="260px" />
      <EmptyState
        v-else-if="!trendLoading"
        size="small"
        description="不足两个周期还连不成趋势——等第二个周期建档后这里会自动出图"
      />
    </SectionCard>

    <SectionCard
      title="目标对齐概览"
      subtitle="顶层目标；父目标不在当前范围的目标也会列出并标注"
      :loading="objectivesLoading"
    >
      <ul v-if="rootObjectives.length" class="okr-page__roots">
        <li v-for="item in rootObjectives" :key="item.id" class="okr-page__root">
          <div class="okr-page__root-main">
            <OkrTitleLink :id="item.id" :label="item.title" link-class="okr-page__root-title" />
            <p class="okr-page__root-meta">
              负责人 {{ item.ownerName || PLACEHOLDER }} · 权重 {{ formatWeight(item.weight) }} · 进度
              {{ item.progress }}% · 下级目标 {{ childCountById.get(item.id) ?? 0 }} 个
              <span v-if="item.parentId !== TOP_PARENT_ID">（上级目标不在当前范围）</span>
            </p>
          </div>
          <StatusBadge :status="item.status" size="tiny" />
        </li>
      </ul>
      <EmptyState v-else-if="!objectivesLoading" size="small" description="当前范围没有目标" />
      <template #footer>
        <span>
          本页数字全部来自 /okr/stat/summary、/okr/stat/radar、/okr/stat/distribution 与
          /okr/goal/page，均随周期与团队切换；只有「跨周期趋势」卡来自 /okr/stat/trend，它按周期成线、
          只随团队切换。未闭环阻塞的处理与「任务完成 ≠ KR 达成」的判定在 KR 详情页的关联任务面板里做——后端只有按 KR
          取关联任务的端点，总览不做逐条轮询。
        </span>
      </template>
    </SectionCard>
  </div>
</template>

<!-- 20261106-chenweihua:页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/index.css"></style>
