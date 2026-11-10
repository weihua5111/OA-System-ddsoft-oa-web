<script setup lang="ts">
/**
 * OKR 关键结果管理（O5）
 *
 * 20261106-chenweihua：接线真实契约，四处纠正
 * 1. 🔴 枚举全部换成后端小写码：`metricType` 是 `numeric|percent|milestone|boolean`
 *    （旧表单默认值 `'NUMBER'` 后端不认，保存后读回来是 null，界面就变成空白指标类型）；
 *    `krType` 是 `committed|aspirational`，`direction` 是 `increase|decrease|maintain`。
 * 2. 负责人改成 `/admin/userselector/list` 的真实 userId：`KeyResultCmd.ownerId` 是 Long，
 *    填姓名会直接 400；旧代码还把同一个姓名同时塞进 ownerId 和 ownerName。
 * 3. 入参类型换成 `OkrKeyResultCmd`（与后端 `KeyResultCmd` 逐字段对齐），
 *    旧的 `dimensionKey` 后端没有这一列，传过去会被整体忽略。
 * 4. 「已超越 KR」换成后端真实存在的档位口径：分布接口只有
 *    `excellent/good/poor/unscored` 四桶，评分时分数被夹在 0-1，
 *    达成度永远看不到 >100%，原来那张卡片统计的是一条不可能出现的状态。
 *
 * 信心度不在 KR 表里而在打卡记录里，故由 `fetchCheckins` 现算「每个 KR 最近一次打卡」，
 * 不额外造字段；没打过卡的 KR 显示「未打卡」而不是猜一个中间档。
 * 编辑与删除放在 KR 详情页（单条记录的动作跟着记录走），本页只做列表与新建。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  createKeyResult,
  createKeyResultWithPlan,
  fetchCheckins,
  fetchKeyResults,
  fetchObjectives
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import KrTable from '@/views/okr/components/KrTable.vue';
import KrFormDrawer from '@/views/okr/components/KrFormDrawer.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcScore, scoreLevelOf } from '@/views/okr/utils/score';
import { CONFIDENCE_OPTIONS, confidenceColor, confidenceLabel, isRiskConfidence } from '@/views/okr/utils/confidence';
import { formatWeight } from '@/views/okr/utils/format';
import { notifyError } from '@/views/okr/utils/notify';
import { KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import type { Confidence, KrType, MetricType, OkrCheckin, OkrKeyResult, OkrKeyResultCmd } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs, loading, error } = useOkrPage(fetchKeyResults);
const { data: checkins } = useOkrPage(fetchCheckins);
const { data: objectives } = useOkrPage(fetchObjectives);
/* ---------- 新建 KR ---------- */

const showCreate = ref(false);
const submitting = ref(false);

/** 只有草稿与执行中的目标能挂新 KR：completed/abandoned 已定格，再加指标没有意义 */
const attachableObjectives = computed(() =>
  (objectives.value ?? []).filter(o => o.status === 'draft' || o.status === 'active')
);

const metricOptions = (Object.keys(METRIC_TYPE_LABEL) as MetricType[]).map(t => ({
  label: METRIC_TYPE_LABEL[t],
  value: t
}));

const krTypeOptions = (Object.keys(KR_TYPE_LABEL) as KrType[]).map(t => ({ label: KR_TYPE_LABEL[t], value: t }));

async function submitCreate(payload: OkrKeyResultCmd): Promise<void> {
  submitting.value = true;
  try {
    // 20261110-chenweihua：表单已强制「新建 KR 必带 ≥1 计划 + 每计划 ≥1 支撑任务」，
    // 所以正常路径走 createWithPlans（后端同一事务建 KR → 计划 → 任务 → 关联，失败整体回滚）。
    // 不带 plans 的载荷只可能来自别的入口，退回旧端点，不让老链路因为这次改造而 404。
    if (payload.plans?.length) await createKeyResultWithPlan(payload);
    else await createKeyResult(payload);
    showCreate.value = false;
    store.notifyWritten('KR 已创建');
  } catch (err) {
    notifyError(err);
  } finally {
    submitting.value = false;
  }
}

/* ---------- 展示派生 ---------- */

/** KR ID → 最近一次打卡（按 createTime 倒序取首条） */
const latestCheckin = computed<Record<string, OkrCheckin>>(() => {
  const map: Record<string, OkrCheckin> = {};
  (checkins.value ?? [])
    .slice()
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
    .forEach(item => {
      if (!map[item.keyResultId]) map[item.keyResultId] = item;
    });
  return map;
});

/** 未打卡返回 undefined：表格列显示「未打卡」，而不是替用户猜一个中间档 */
function confidenceOf(kr: OkrKeyResult): Confidence | undefined {
  return latestCheckin.value[kr.id]?.confidence;
}

/** 建议分优先取后端 `score` 列，没有才按三值现算（与评分页同一口径） */
function scoreOf(kr: OkrKeyResult): number | null {
  if (kr.score !== null) return kr.score;
  return calcScore({
    start: kr.startValue,
    target: kr.targetValue,
    current: kr.currentValue,
    direction: kr.direction
  });
}

const rows = computed(() => krs.value ?? []);

const total = computed(() => rows.value.length);
const committedCount = computed(() => rows.value.filter(k => k.krType === 'committed').length);
/** 后端 `excellent` 档（建议分 ≥0.7）：与统计页 distribution 的第一桶同源 */
const excellentCount = computed(() => rows.value.filter(k => scoreLevelOf(scoreOf(k)) === 'excellent').length);
const riskCount = computed(() => rows.value.filter(k => isRiskConfidence(confidenceOf(k) ?? '')).length);

const confidenceCounts = computed(() =>
  CONFIDENCE_OPTIONS.map(level => ({
    level,
    count: rows.value.filter(kr => confidenceOf(kr) === level).length
  }))
);

/**
 * 单目标内的 KR 权重合计。
 * 后端评分时按权重和归一化，所以「不等于 100」不会报错也不会算错总分，
 * 但它会让单条 KR 的实际占比偏离填写值 —— 因此逐目标列出合计供人核对，不写成错误。
 */
const weightByObjective = computed(() => {
  const sums: Record<string, number> = {};
  rows.value.forEach(kr => {
    sums[kr.objectiveId] = (sums[kr.objectiveId] ?? 0) + (Number(kr.weight) || 0);
  });
  return Object.entries(sums)
    .map(([objectiveId, weight]) => ({
      objectiveId,
      title: objectives.value?.find(o => o.id === objectiveId)?.title ?? objectiveId,
      weight
    }))
    .sort((a, b) => b.weight - a.weight);
});

/** 指标类型筛选：走本地 ref，不污染跨页共享的 keyword */
const metricType = ref<MetricType | null>(null);

function setMetricTypeFilter(value: MetricType | null): void {
  metricType.value = value;
}

const visibleKrs = computed(() => {
  if (!metricType.value) return rows.value;
  return rows.value.filter(kr => kr.metricType === metricType.value);
});

function goDetail(kr: OkrKeyResult): void {
  router.push({ path: '/okr/key-result/detail', query: { id: kr.id } });
}

function handleSearch(value: string): void {
  store.setKeyword(value);
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">关键结果</h1>
        <p class="okr-page__desc">
          共 {{ total }} 个 KR · 承诺型 {{ committedCount }} 个 · 达标 {{ excellentCount }} 个
        </p>
      </div>
      <NSpace>
        <NInput
          class="okr-page__search"
          :value="store.keyword"
          placeholder="搜索 KR 标题"
          clearable
          @update:value="handleSearch"
        />
        <NSelect
          class="okr-page__type"
          :value="metricType"
          clearable
          placeholder="按指标类型筛选"
          :options="metricOptions"
          @update:value="setMetricTypeFilter"
        />
        <NButton type="primary" @click="showCreate = true">+ 新建 KR</NButton>
      </NSpace>
    </header>

    <p v-if="error" class="okr-page__error">{{ error }}</p>

    <section class="okr-page__stats">
      <StatCard label="KR 总数" :value="String(total)" />
      <StatCard label="承诺型 KR" :value="String(committedCount)" hint="必须达成，未达成需解释" />
      <StatCard label="达标 KR" :value="String(excellentCount)" hint="建议分 ≥ 0.7，与统计页档位同源" />
      <StatCard
        label="需关注 KR"
        :value="String(riskCount)"
        accent="var(--okr-warning)"
        hint="最近一次打卡为有风险或已偏航"
      />
    </section>

    <SectionCard title="KR 列表" subtitle="信心度取自最近一次打卡，仅用于风险识别，不参与评分" :loading="loading">
      <KrTable
        v-if="visibleKrs.length"
        :rows="visibleKrs"
        :on-row-click="goDetail"
        :show-confidence="true"
        :confidence-of="confidenceOf"
      />
      <EmptyState v-else description="当前筛选条件下没有 KR" />
    </SectionCard>

    <SectionCard title="信心度分布" subtitle="🔴 信心度不参与评分，仅用于风险识别与干预触发">
      <div class="okr-page__confidences">
        <span v-for="item in confidenceCounts" :key="item.level" class="okr-page__confidence">
          <i :style="{ background: confidenceColor(item.level) }" />
          {{ confidenceLabel(item.level) }} {{ item.count }} 个
        </span>
        <span class="okr-page__confidences-text">需关注共 {{ riskCount }} 个，已同步到风险看板</span>
      </div>
      <template #footer>
        <span>
          承诺型 {{ committedCount }} 个 · 挑战型 {{ total - committedCount }} 个（挑战型允许不达成，不惩罚）。
        </span>
      </template>
    </SectionCard>

    <SectionCard title="权重校验" subtitle="评分按权重和归一化，此处按目标逐条列出合计供核对">
      <ul v-if="weightByObjective.length" class="okr-page__weights">
        <li v-for="item in weightByObjective" :key="item.objectiveId" class="okr-page__weight-row">
          <span class="okr-page__weight-title">{{ item.title }}</span>
          <span class="okr-page__weight-sum" :class="{ 'okr-page__weight-sum--off': item.weight !== 100 }">
            {{ formatWeight(item.weight) }}
          </span>
        </li>
      </ul>
      <EmptyState v-else description="当前周期还没有 KR" />
      <p class="okr-page__weight-type">
        类型分布：
        <span v-for="item in krTypeOptions" :key="item.value">
          {{ item.label }} {{ rows.filter(kr => kr.krType === item.value).length }} 个 ·
        </span>
      </p>
    </SectionCard>

    <KrFormDrawer
      :show="showCreate"
      title="新建 KR"
      :submitting="submitting"
      :attachable-objectives="attachableObjectives"
      @update:show="showCreate = $event"
      @submit="submitCreate"
    />
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  /* 20261107-chenweihua:页面间距由布局层 page-host（p-16px）统一注入，根元素不再叠加 24px */
  padding: 0;
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__header {
  display: flex;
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
  color: var(--okr-text-tertiary);
}

.okr-page__error {
  margin: 0;
  font-size: 12px;
  color: var(--okr-danger);
}

.okr-page__search {
  width: 240px;
}

.okr-page__type {
  width: 180px;
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__confidences {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-gap);
}

.okr-page__confidence {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__confidence i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.okr-page__confidences-text {
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page__weights {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-page__weight-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--okr-space-gap);
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__weight-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.okr-page__weight-sum {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.okr-page__weight-sum--off {
  color: var(--okr-warning);
}

.okr-page__weight-type {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
