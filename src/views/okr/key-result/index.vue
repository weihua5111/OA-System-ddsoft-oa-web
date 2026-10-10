<script setup lang="ts">
/**
 * OKR 关键结果管理（O5）
 * 20261010-chenweihua:KR 的信心度不在 KR 表里，而在打卡记录里，
 * 故这里由 fetchCheckins 现算「每个 KR 最近一次打卡的信心度」，不额外造字段。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchCheckins, fetchKeyResults } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import KrTable from '@/views/okr/components/KrTable.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcAchievement, calcProgress } from '@/views/okr/utils/score';
import { isRiskConfidence } from '@/views/okr/utils/confidence';
import { formatRatio } from '@/views/okr/utils/format';
import { KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import type { Confidence, KrType, MetricType, OkrCheckin, OkrKeyResult } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs, loading } = useOkrPage(fetchKeyResults);
const { data: checkins } = useOkrPage(fetchCheckins);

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

function confidenceOf(kr: OkrKeyResult): Confidence {
  return latestCheckin.value[kr.id]?.confidence ?? 'MEDIUM';
}

function percent(kr: OkrKeyResult): number {
  return (
    calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    }) * 100
  );
}

const total = computed(() => krs.value?.length ?? 0);
const committedCount = computed(() => (krs.value ?? []).filter(k => k.krType === 'COMMITTED').length);
const exceededCount = computed(
  () => (krs.value ?? []).filter(k => calcAchievement(percent(k) / 100) === 'EXCEEDED').length
);
const riskCount = computed(() => (krs.value ?? []).filter(k => isRiskConfidence(confidenceOf(k))).length);

/** 🔴 任务全完成但 KR 未达标：只看打卡与 KR 本身即可判定（任务维度在 KR 详情页展示） */
const weightSum = computed(() => (krs.value ?? []).reduce((sum, k) => sum + k.weight, 0));

/** 指标类型筛选：走本地 ref，不污染跨页共享的 keyword */
const metricType = ref<MetricType | null>(null);

const visibleKrs = computed(() => {
  const list = krs.value ?? [];
  if (!metricType.value) return list;
  return list.filter(kr => kr.metricType === metricType.value);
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
        <p class="okr-page__desc">共 {{ total }} 个 KR · 承诺型 {{ committedCount }} 个 · 权重合计 {{ weightSum }}%</p>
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
          :options="
            (Object.keys(METRIC_TYPE_LABEL) as MetricType[]).map(k => ({ label: METRIC_TYPE_LABEL[k], value: k }))
          "
          @update:value="(v: MetricType | null) => (metricType = v)"
        />
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="KR 总数" :value="String(total)" />
      <StatCard label="承诺型 KR" :value="String(committedCount)" hint="必须达成，未达成需解释" />
      <StatCard label="已超越 KR" :value="String(exceededCount)" hint="达成度 ≥ 100%" />
      <StatCard label="需关注 KR" :value="String(riskCount)" accent="var(--okr-warning)" hint="信心度低或有风险" />
    </section>

    <SectionCard title="KR 列表" subtitle="信心度取自最近一次打卡，仅用于风险识别，不参与评分" :loading="loading">
      <KrTable :rows="visibleKrs" :on-row-click="goDetail" :show-confidence="true" :confidence-of="confidenceOf" />
    </SectionCard>

    <SectionCard title="信心度分布" subtitle="🔴 信心度不参与评分，仅用于风险识别与干预触发">
      <div class="okr-page__confidences">
        <ConfidenceTag
          v-for="level in ['HIGH', 'MEDIUM', 'LOW', 'AT_RISK'] as Confidence[]"
          :key="level"
          :confidence="level"
          :show-hint="false"
        />
        <span class="okr-page__confidences-text">低信心与有风险共{{ riskCount }} 个，已同步到风险看板</span>
      </div>
      <template #footer>
        <span>
          承诺型 {{ committedCount }} 个 · 挑战型 {{ total - committedCount }} 个（挑战型允许不达成，不惩罚）。
        </span>
      </template>
    </SectionCard>

    <SectionCard title="权重校验" subtitle="同一目标下 KR 权重之和应为 100%">
      <p class="okr-page__weight">
        当前周期 {{ total }} 个 KR 权重合计
        <strong>{{ formatRatio(weightSum, 100) }}</strong>
        （跨目标累加，仅作参考；单目标内的权重和由目标详情页校验）
      </p>
      <p class="okr-page__weight-type">
        类型分布：
        <span v-for="t in ['COMMITTED', 'ASPIRATIONAL'] as KrType[]" :key="t">
          {{ KR_TYPE_LABEL[t] }}
          {{ t === 'COMMITTED' ? committedCount : total - committedCount }} 个 ·
        </span>
      </p>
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
  background: var(--okr-bg);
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

.okr-page__confidences-text {
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__weight {
  margin: 0;
  font-size: 14px;
  color: var(--okr-text-secondary);
}

.okr-page__weight-type {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
