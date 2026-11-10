<script setup lang="ts">
/**
 * OKR 统计分析（O13）
 *
 * 20261106-chenweihua：整页重建，只消费后端真实存在的 5 个统计端点，逐条删掉旧版的虚构：
 * 1. 🔴 `fetchAchievementDistribution`、`fetchOrgDrill`、`OkrOrgDrillNode` 在后端都不存在。
 *    旧「组织下钻」是前端按 `kr.teamId` 分组现算的，而 KR 上根本没有 `teamId` 这一列
 *    （真实列名 `deptId`），分组结果恒为空 ⇒ 下钻百分比全是 NaN。改成 `GET /okr/stat/alignmentTree`。
 * 2. 🔴 删「维度差距」卡：`dimensionGaps` 是前端用 `目标值 - 实际值` 造出来的，
 *    后端雷达只有 5 个比率、没有 target 序列，这个差值没有任何字段能对应。
 * 3. 🔴 删雷达的「外圈为目标值参考位」开关（`showTarget`）：界面上承诺了一个数据层不存在的概念。
 * 4. null 与 0 分开：雷达维度、`summary.avgScore`、对齐树的 `progress/avgProgress`
 *    在后端都是包装类型，无数据返回 null。旧代码一律当 0 画，读起来就是「达成率 0%」。
 * 5. 团队下拉写 `store.setDeptId`——这是全模块唯一的部门维度开关。
 *    🔴 `/stat/alignmentTree` 只收 cycleId，所以对齐树卡明确标注「不随团队切换」。
 * 6. `/okr/stat/export` 后端返回明细行、不生成文件，前端没有对应入口，本次不做假导出按钮。
 *
 * 20261110-chenweihua：加「跨周期趋势」卡（`GET /okr/stat/trend`）。它刻意<b>不吃 cycleId</b>——
 * 这条线本身就是「把每个周期各看一遍再连起来」，再受右上角周期切换影响就没有意义；
 * 因此卡片副标题明确写了它只随团队范围变，避免用户在切周期时以为趋势图坏掉了。
 */
import { computed } from 'vue';
import {
  fetchAlignmentTree,
  fetchCycleTrend,
  fetchDistribution,
  fetchQualityData,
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
import PageHeader from '@/views/okr/components/PageHeader.vue';
import PageToolbar from '@/views/okr/components/PageToolbar.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { PLACEHOLDER, formatPercent, formatRatio, formatScore, formatWeight } from '@/views/okr/utils/format';
import { CONFIDENCE_LABEL, RADAR_DIMENSIONS, RADAR_DIMENSION_LABEL } from '@/types/api/okr';
import type { Confidence, OkrAlignmentNode, RadarDimension } from '@/types/api/okr';

const store = useOkrStore();

/**
 * 五个统计端点分别取数（同一份 cycleId/deptId 口径）。
 * 显式取 `store.cycleId` 而不是形参 `query.cycleId`：后者的类型是 `string | undefined`，
 * 传进 `fetch*(cycleId: string)` 要么报错要么被迫写 `?? ''`，而空串会打到
 * 后端「周期不能为空」的分支，报错文案反而更难懂。
 */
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
const {
  data: quality,
  loading: qualityLoading,
  error: qualityError
} = useOkrPage(() => fetchQualityData(store.cycleId, store.deptId || undefined));
const { data: alignment, loading: treeLoading, error: treeError } = useOkrPage(() => fetchAlignmentTree(store.cycleId));
const { data: teams } = useOkrPage(() => fetchTeams());
/**
 * 跨周期趋势：入参只有 deptId，🔴 不吃 cycleId——它是「把每个周期各看一遍再连线」，
 * 受右上角周期切换影响就没有意义了。limit 不传，取后端默认的最近 8 个周期。
 */
const {
  data: trend,
  loading: trendLoading,
  error: trendError
} = useOkrPage(() => fetchCycleTrend(undefined, store.deptId || undefined));

const errorTexts = computed(() =>
  [summaryError.value, radarError.value, distError.value, qualityError.value, treeError.value, trendError.value].filter(
    Boolean
  )
);

/* ---------- 跨周期趋势 ---------- */

/** 后端无数据 / 无权限时返回空数组；这里统一成 `[]` 交给图表，父级只按长度决定画不画 */
const trendRows = computed(() => trend.value ?? []);

/* ---------- 团队（部门）维度开关 ---------- */

/** 部门名只用于系列图例；取不到名称时原样显示 id，不编一个「部门 N」出来 */
const scopeLabel = computed(() => {
  if (!store.deptId) return '全公司';
  const hit = (teams.value ?? []).find(team => team.id === store.deptId);
  return hit ? hit.name : store.deptId;
});

const scopeHint = computed(() => `${scopeLabel.value} · 当前周期`);

/* ---------- 雷达 ---------- */

/** 样本量为 0 时后端五维全 null，画出来只是一个中心点——不如直接说明「无从计算」 */
const radarEmpty = computed(() => (radar.value?.keyResultCount ?? 0) === 0);

const radarAxes = computed(() => RADAR_DIMENSIONS.map(key => ({ key, label: RADAR_DIMENSION_LABEL[key] })));

/** 后端比率是 0-1，组件坐标系是 0-max(100)，这里统一 ×100；null 原样交给组件画到中心并标「无数据」 */
const radarSeries = computed(() => [
  {
    name: scopeLabel.value,
    values: RADAR_DIMENSIONS.map(key => {
      const ratio = radar.value?.dimensions[key];
      return ratio === undefined || ratio === null ? null : ratio * 100;
    })
  }
]);

const radarRows = computed(() =>
  RADAR_DIMENSIONS.map((key: RadarDimension) => ({
    key,
    label: RADAR_DIMENSION_LABEL[key],
    value: radar.value?.dimensions[key] ?? null
  }))
);

/* ---------- 达成分布 / 信心度 ---------- */

const distributionTotal = computed(() =>
  Object.values(distribution.value ?? {}).reduce((sum, count) => sum + count, 0)
);

/** `ConfidenceEnum` 三档 + 后端补的 `unknown` 桶（没打过卡的 KR） */
const CONFIDENCE_KEYS: Confidence[] = ['on_track', 'at_risk', 'off_track'];
/** 后端 `StatAggregator.BUCKET_UNKNOWN` */
const UNKNOWN_BUCKET = 'unknown';

const qualityRows = computed(() => {
  const buckets = quality.value?.confidenceDistribution ?? {};
  const total = quality.value?.keyResultCount ?? 0;
  const labels = [
    ...CONFIDENCE_KEYS.map(key => ({ key, label: CONFIDENCE_LABEL[key] })),
    { key: UNKNOWN_BUCKET, label: '未打卡（信心度未知）' }
  ];
  return labels.map(item => ({
    ...item,
    count: buckets[item.key] ?? 0,
    share: formatRatio(buckets[item.key] ?? 0, total)
  }));
});

/* ---------- 对齐树 ---------- */

interface TreeRow {
  node: OkrAlignmentNode;
  depth: number;
}

function collectRows(nodes: OkrAlignmentNode[], depth: number, out: TreeRow[]): void {
  nodes.forEach(node => {
    out.push({ node, depth });
    if (node.children.length) collectRows(node.children, depth + 1, out);
  });
}

const treeRows = computed<TreeRow[]>(() => {
  const out: TreeRow[] = [];
  collectRows(alignment.value ?? [], 0, out);
  return out;
});

/** 0-100 的目标进度列：后端是 `Integer`，未填为 null */
function progressText(value: number | null): string {
  return value === null ? PLACEHOLDER : `${value}%`;
}

/** 0-1 的 KR 加权平均：后端是 `BigDecimal`，该目标下没有 KR 时为 null */
function avgProgressText(value: number | null): string {
  return value === null ? PLACEHOLDER : formatPercent(value, 1);
}
</script>

<template>
  <div class="okr-page">
    <PageHeader title="统计分析" description="六个统计口径全部由后端现算，本页不做任何前端推算">
      <PageToolbar>
        <OkrScopeSelect :teams="teams ?? []" />
      </PageToolbar>
    </PageHeader>

    <NAlert v-if="errorTexts.length" type="error" title="统计口径加载失败">
      <p v-for="text in errorTexts" :key="text" class="okr-page__error-line">{{ text }}</p>
    </NAlert>

    <section class="okr-page__stats">
      <StatCard label="目标数" :value="String(summary?.objectiveCount ?? 0)" :hint="scopeHint" />
      <StatCard label="KR 数" :value="String(summary?.krCount ?? 0)" hint="已放弃的目标不参与统计" />
      <StatCard
        label="KR 平均得分"
        :value="formatScore(summary?.avgScore)"
        hint="引擎分 0-1；一条都没评分时是 -- 而不是 0"
      />
      <StatCard
        label="未了结阻塞"
        :value="String(radar?.openBlockerCount ?? 0)"
        hint="状态非「已解决」的阻塞数"
        accent="var(--okr-danger)"
      />
    </section>

    <SectionCard
      title="跨周期趋势"
      subtitle="最近 8 个周期（含已归档）各算一次口径再连成线；不随上方周期切换，只随右上角团队范围"
      :loading="trendLoading"
    >
      <OkrCycleTrendChart v-if="trendRows.length" :rows="trendRows" height="320px" />
      <EmptyState
        v-else-if="!trendLoading"
        size="small"
        description="不足两个周期还连不成趋势——等第二个周期建档后这里会自动出图"
      />
      <p v-if="trendRows.length" class="okr-page__note">
        每个点的口径与该周期的单周期视角完全一致（后端逐周期复用 /stat/summary 与 /stat/radar，不是另算一套 SQL）。
        某周期范围内没有 KR 时比率后端返回 null，曲线在该点
        <b>断开</b>
        而不是落到 0——「无从计算」和「一分没拿到」是两件事。
      </p>
    </SectionCard>

    <div class="okr-page__grid okr-page__grid--radar">
      <SectionCard
        class="okr-page__radar"
        title="五维健康雷达"
        subtitle="达成率 / 进度率 / 健康率 / 打卡率 / 无阻塞率，全部 0-1 比率"
        :loading="radarLoading"
      >
        <EmptyState v-if="radarEmpty" size="small" description="当前范围内没有任何 KR，五维比率无从计算" />
        <div v-else class="okr-page__radar-body">
          <OkrRadarChart :axes="radarAxes" :series="radarSeries" :size="360" :max="100" />
          <ul class="okr-page__dims">
            <li v-for="row in radarRows" :key="row.key" class="okr-page__dim">
              <span class="okr-page__dim-label">{{ row.label }}</span>
              <span class="okr-page__dim-value">
                {{ row.value === null ? PLACEHOLDER : formatPercent(row.value, 1) }}
              </span>
            </li>
          </ul>
          <p class="okr-page__note">
            基于 {{ radar?.keyResultCount ?? 0 }} 条 KR 计算；后端对无数据的维度返回 null（不是 0）， 明细里显示
            {{ PLACEHOLDER }}，图上该顶点落在中心。
          </p>
        </div>
      </SectionCard>

      <SectionCard title="达成分布" subtitle="按引擎评分档位分桶，未评分单列" :loading="distLoading">
        <!-- AchievementBar 的图例已含「档位 + 数量 + 占比」四桶齐全，这里不再重复列一遍 -->
        <AchievementBar :distribution="distribution" />
        <p class="okr-page__note">共 {{ distributionTotal }} 条 KR；「未评分」是还没有评分，不是评了且很差。</p>
      </SectionCard>

      <SectionCard title="信心度分布" subtitle="取每条 KR 最近一次打卡的自报信心度" :loading="qualityLoading">
        <ul class="okr-page__quality">
          <li v-for="row in qualityRows" :key="row.key" class="okr-page__quality-row">
            <span class="okr-page__quality-label">{{ row.label }}</span>
            <span class="okr-page__quality-count">{{ row.count }}</span>
            <span class="okr-page__quality-share">{{ row.share }}</span>
          </li>
        </ul>
        <p class="okr-page__note">
          样本 {{ quality?.keyResultCount ?? 0 }} 条 KR；没打过卡落在「未打卡」桶，不等于信心正常。
        </p>
      </SectionCard>
    </div>

    <SectionCard
      title="目标对齐树"
      subtitle="全公司口径：/stat/alignmentTree 只按周期取数，不随右上角团队切换"
      :loading="treeLoading"
    >
      <ul v-if="treeRows.length" class="okr-page__tree">
        <li
          v-for="row in treeRows"
          :key="row.node.objectiveId"
          class="okr-page__tree-row"
          :style="{ paddingLeft: `${row.depth * 20}px` }"
        >
          <span class="okr-page__tree-title">{{ row.node.title }}</span>
          <span class="okr-page__tree-meta">
            L{{ row.node.level }} · 权重 {{ formatWeight(row.node.weight) }} · {{ row.node.keyResultCount }} KR
          </span>
          <span class="okr-page__tree-value">目标进度 {{ progressText(row.node.progress) }}</span>
          <span class="okr-page__tree-value">KR 加权 {{ avgProgressText(row.node.avgProgress) }}</span>
        </li>
      </ul>
      <EmptyState v-else size="small" description="当前周期没有目标，对齐树为空" />
    </SectionCard>
  </div>
</template>

<style scoped src="./styles/index.css"></style>
