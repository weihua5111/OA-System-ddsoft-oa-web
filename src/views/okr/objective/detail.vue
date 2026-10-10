<script setup lang="ts">
/**
 * OKR 目标详情（O4）
 *
 * 20261010-chenweihua:
 * - 目标级汇总分用 calcObjectiveScore(krs) 前端加权，不落库（v3.1 §M6）；
 * - 无 ?id= 直达时兜底到「第一个有 KR 的目标」并 router.replace 补齐 URL，
 *   保证首屏不空、刷新与分享链接可复现（对接后端后应改为「查不到就跳列表 + toast」）。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchKeyResults, fetchKeyResultsByObjective, fetchObjectives } from '@/service/api/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import KrTable from '@/views/okr/components/KrTable.vue';
import { calcObjectiveScore } from '@/views/okr/utils/score';
import { formatDate, formatWeight } from '@/views/okr/utils/format';
import { KR_TYPE_LABEL, METRIC_TYPE_LABEL, OBJECTIVE_LEVEL_LABEL } from '@/types/api/okr';
import type { KrType, MetricType, OkrKeyResult, OkrObjective } from '@/types/api/okr';

const route = useRoute();
const router = useRouter();

const objectives = ref<OkrObjective[]>([]);
/** 全量 KR：仅用于判断「哪个目标值得作为无参兜底」，渲染仍走 krs（按目标取的那份） */
const allKrs = ref<OkrKeyResult[]>([]);
const krs = ref<OkrKeyResult[]>([]);
const loading = ref(true);
const krLoading = ref(true);

/** objectiveId → KR 列表 */
const krsByObjective = computed<Record<string, OkrKeyResult[]>>(() => {
  const map: Record<string, OkrKeyResult[]> = {};
  allKrs.value.forEach(kr => {
    if (!map[kr.objectiveId]) map[kr.objectiveId] = [];
    map[kr.objectiveId].push(kr);
  });
  return map;
});

/** URL 上的 id（未带参数时为空串，表示「尚未决定」） */
const queryId = computed(() => {
  const raw = route.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  return typeof id === 'string' ? id : '';
});

/** 第一个有 KR 的目标 ID；一条 KR 都没有时回落到首个目标（至少不空路由） */
const firstKrObjectiveId = computed(() => {
  const list = objectives.value;
  if (!list.length) return '';
  const withKr = list.find(o => (krsByObjective.value[o.id] ?? []).length > 0);
  return (withKr ?? list[0]).id;
});

/**
 * 实际生效的目标 ID：URL 优先，否则兜底到「第一个有 KR 的目标」。
 *
 * 20261010-chenweihua:🔴 兜底**不能**是「列表第一条」——
 * 目标列表里 o1/o2/o3 是尚未拆解 KR 的顶层目标（列表页照样要展示它们），
 * 取第一条必然落到一个 0 个 KR 的目标上，详情页首屏就是空的。
 */
const currentId = computed(() => queryId.value || firstKrObjectiveId.value);

/** 当前展示的目标对象：URL id 优先，兜底同currentId；找不到时用列表首条避免空白页头 */
const current = computed(() => objectives.value.find(o => o.id === currentId.value) ?? objectives.value[0] ?? null);

async function loadKrs(): Promise<void> {
  const id = currentId.value;
  if (!id) return;
  krLoading.value = true;
  krs.value = (await fetchKeyResultsByObjective(id)).data;
  krLoading.value = false;
}

/**
 * 初始化：目标与全量 KR 一起取，缺一不可——
 * 没有全量 KR 就判断不出哪个目标「有 KR」，无参兜底会退回第一条（空）。
 * 用 catch 显式吞掉异常而不是 void 消警告。
 */
async function bootstrap(): Promise<void> {
  loading.value = true;
  objectives.value = (await fetchObjectives()).data;
  allKrs.value = (await fetchKeyResults()).data;
  loading.value = false;

  await loadKrs();
  syncUrl();
}

bootstrap().catch(() => undefined);

/**
 * 把兜底选中的 id 写回 URL，让刷新与分享都能落到同一个目标。
 *
 * 20261010-chenweihua:用 replace 而非 push —— 直达链接进详情页不该在历史栈里
 * 留一条「无参 → 有参」的假记录，用户按返回会回到同一个页面，看着像 bug。
 */
function syncUrl(): void {
  const id = currentId.value;
  if (!id || queryId.value === id) return;
  router.replace({ path: '/okr/objective/detail', query: { ...route.query, id } });
}

// URL 上的 id 真的变了（从列表点进来 / 手动改地址栏）才重新取 KR，
// 兜底选值不走这里，否则会和 bootstrap 里的 syncUrl 形成回环。
watch(queryId, () => {
  if (queryId.value) loadKrs().catch(() => undefined);
});

/** 加权汇总分（0-100）：Σ(KR 达成度 × KR 权重) */
const score = computed(() => calcObjectiveScore(krs.value) * 100);

function goKr(kr: OkrKeyResult): void {
  router.push({ path: '/okr/key-result/detail', query: { id: kr.id } });
}
</script>

<template>
  <div class="okr-page">
    <SectionCard :loading="loading">
      <div class="okr-detail__head">
        <div class="okr-detail__main">
          <div class="okr-detail__badges">
            <StatusBadge :status="current?.status ?? 'DRAFT'" />
            <span class="okr-detail__tag">{{ OBJECTIVE_LEVEL_LABEL[current?.objectiveLevel ?? 'TEAM'] }}</span>
            <span class="okr-detail__tag">权重 {{ formatWeight(current?.weight ?? 0) }}</span>
            <span v-if="current?.projectNo" class="okr-detail__tag">项目 {{ current.projectNo }}</span>
          </div>
          <h1 class="okr-detail__title">{{ current?.title ?? '目标详情' }}</h1>
          <p class="okr-detail__desc">{{ current?.description }}</p>
          <p class="okr-detail__meta">
            负责人 {{ current?.ownerName }} · 创建 {{ formatDate(current?.createTime) }} · 更新
            {{ formatDate(current?.updateTime) }}
          </p>
          <NAlert v-if="current?.abandonReason" type="warning" :bordered="false">
            暂停 / 放弃原因：{{ current.abandonReason }}
          </NAlert>
        </div>
        <div class="okr-detail__side">
          <ProgressRing :value="score" :size="96" label="加权汇总分" />
          <NSpace>
            <NButton size="small" @click="router.push('/okr/checkin')">去打卡</NButton>
            <NButton size="small" @click="router.back()">返回</NButton>
          </NSpace>
        </div>
      </div>
    </SectionCard>

    <SectionCard title="关键结果（KR）" subtitle="汇总分 = Σ(KR 达成度 × KR 权重)，前端计算不落库" :loading="krLoading">
      <KrTable :rows="krs" :on-row-click="goKr" />
      <template #extra>
        <NButton size="small" @click="router.push('/okr/key-result')">查看全部 KR</NButton>
      </template>
    </SectionCard>

    <SectionCard title="KR 指标口径" subtitle="对照检查指标是否可衡量（承诺型必须达成，挑战型允许不达成）">
      <div class="okr-detail__metrics">
        <div v-for="kr in krs" :key="kr.id" class="okr-detail__metric" @click="goKr(kr)">
          <span class="okr-detail__metric-title">{{ kr.title }}</span>
          <span class="okr-detail__metric-meta">
            {{ METRIC_TYPE_LABEL[kr.metricType as MetricType] }} · {{ KR_TYPE_LABEL[kr.krType as KrType] }} · 权重
            {{ kr.weight }}%
          </span>
        </div>
        <NEmpty v-if="!krs.length && !krLoading" description="该目标下暂无 KR" size="small" />
      </div>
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

.okr-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-section);
}

.okr-detail__main {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  min-width: 0;
}

.okr-detail__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-field);
}

.okr-detail__tag {
  padding: 2px 8px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-surface-muted);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-detail__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-detail__desc {
  margin: 0;
  max-width: 760px;
  font-size: 13px;
  line-height: 22px;
  color: var(--okr-text-secondary);
}

.okr-detail__meta {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--okr-space-field);
  flex-shrink: 0;
}

.okr-detail__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--okr-space-gap);
}

.okr-detail__metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.okr-detail__metric:hover {
  border-color: var(--okr-border-strong);
}

.okr-detail__metric-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-detail__metric-meta {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
