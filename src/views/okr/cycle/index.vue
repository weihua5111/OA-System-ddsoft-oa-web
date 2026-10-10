<script setup lang="ts">
/**
 * OKR 周期管理（O2）
 * 20261010-chenweihua:周期是全模块的筛选基准，故这里除展示状态外还提供
 * 「设为当前周期」—— 一次写入store 即可让其余 12 个页面同步切换。
 */
import { computed } from 'vue';
import { fetchCycles, fetchKeyResults, fetchObjectives } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcAvgAchievement } from '@/views/okr/utils/score';
import { formatDate } from '@/views/okr/utils/format';
import { CYCLE_STATUS_LABEL } from '@/types/api/okr';
import type { OkrCycle } from '@/types/api/okr';

const store = useOkrStore();
const { data: cycles, loading } = useOkrPage(() => fetchCycles());
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);

/** 时间进度（0-100）：当前周 / 总周数 */
function timeProgress(cycle: OkrCycle): number {
  if (cycle.weekCount === 0) return 0;
  return Math.min((cycle.currentWeek / cycle.weekCount) * 100, 100);
}

/** 每个周期的目标数 / KR 数 / 达成度：数据按 cycleId 现算 */
const cycleStats = computed(() =>
  (cycles.value ?? []).map(cycle => {
    const os = (objectives.value ?? []).filter(o => o.cycleId === cycle.id);
    const ks = (krs.value ?? []).filter(k => k.cycleId === cycle.id);
    return {
      cycle,
      objectiveCount: os.length,
      krCount: ks.length,
      achievement: calcAvgAchievement(ks),
      timeProgress: timeProgress(cycle),
      isCurrent: cycle.id === store.cycleId,
      readOnly: cycle.status === 'ARCHIVED'
    };
  })
);

const activeCount = computed(() => cycleStats.value.filter(i => i.cycle.status === 'ACTIVE').length);
const archivedCount = computed(() => cycleStats.value.filter(i => i.cycle.status === 'ARCHIVED').length);
const avgAchievement = computed(() => {
  const list = cycleStats.value.filter(i => i.cycle.status === 'ACTIVE');
  if (!list.length) return 0;
  return list.reduce((sum, i) => sum + i.achievement, 0) / list.length;
});
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">周期管理</h1>
        <p class="okr-page__desc">周期决定全模块的数据口径；切换后其余 12 个页面会同步刷新。</p>
      </div>
    </header>

    <section class="okr-page__stats">
      <StatCard label="周期总数" :value="String(cycles?.length ?? 0)" />
      <StatCard label="进行中" :value="String(activeCount)" hint="当前可打卡的周期" />
      <StatCard label="已归档" :value="String(archivedCount)" hint="归档后只读，不可编辑" />
      <StatCard label="进行中平均达成" :value="`${avgAchievement.toFixed(1)}%`" hint="按 KR 权重加权" />
    </section>

    <SectionCard title="周期列表" subtitle="时间进度与完成进度并排对比，差距过大即中期干预信号" :loading="loading">
      <div class="okr-page__list">
        <article
          v-for="item in cycleStats"
          :key="item.cycle.id"
          class="okr-cycle"
          :class="{ 'okr-cycle--current': item.isCurrent }"
        >
          <div class="okr-cycle__head">
            <div>
              <h3 class="okr-cycle__name">
                {{ item.cycle.name }}
                <StatusBadge :status="item.cycle.status" size="tiny" />
              </h3>
              <p class="okr-cycle__desc">{{ item.cycle.description }}</p>
              <p class="okr-cycle__meta">
                {{ formatDate(item.cycle.startDate) }} ~ {{ formatDate(item.cycle.endDate) }} · 第
                {{ item.cycle.currentWeek }} / {{ item.cycle.weekCount }} 周
              </p>
            </div>
            <ProgressRing
              :value="item.achievement"
              :size="80"
              :stroke-width="8"
              label="完成进度"
              :color="item.isCurrent ? 'var(--okr-primary)' : 'var(--okr-info)'"
            />
          </div>

          <div class="okr-cycle__bars">
            <div class="okr-cycle__bar">
              <span class="okr-cycle__bar-label">时间进度</span>
              <div class="okr-cycle__bar-track">
                <div
                  class="okr-cycle__bar-fill okr-cycle__bar-fill--time"
                  :style="{ width: `${item.timeProgress}%` }"
                />
              </div>
              <span class="okr-cycle__bar-value">{{ item.timeProgress.toFixed(0) }}%</span>
            </div>
            <div class="okr-cycle__bar">
              <span class="okr-cycle__bar-label">完成进度</span>
              <div class="okr-cycle__bar-track">
                <div class="okr-cycle__bar-fill okr-cycle__bar-fill--done" :style="{ width: `${item.achievement}%` }" />
              </div>
              <span class="okr-cycle__bar-value">{{ item.achievement.toFixed(0) }}%</span>
            </div>
          </div>

          <p class="okr-cycle__footer">
            目标 {{ item.objectiveCount }} 个 · KR {{ item.krCount }} 个 ·状态
            {{ CYCLE_STATUS_LABEL[item.cycle.status] }}
            <em v-if="item.isCurrent" class="okr-cycle__current-flag">当前周期</em>
            <em v-if="item.readOnly" class="okr-cycle__readonly-flag">已归档，只读</em>
          </p>

          <NSpace v-if="!item.readOnly && !item.isCurrent">
            <NButton size="small" type="primary" ghost @click="store.setCycleId(item.cycle.id)">设为当前周期</NButton>
          </NSpace>
        </article>
        <NEmpty v-if="!cycleStats.length && !loading" description="暂无周期数据" size="small" />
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

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-cycle {
  padding: var(--okr-space-card);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  transition: border-color 0.2s ease;
}

.okr-cycle:hover {
  border-color: var(--okr-border-strong);
}

.okr-cycle--current {
  border-color: var(--okr-primary);
  background: var(--okr-primary-subtle);
}

.okr-cycle__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-gap);
}

.okr-cycle__name {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  margin: 0;
  font-size: var(--okr-font-section-title-size);
  line-height: var(--okr-font-section-title-line);
  font-weight: var(--okr-font-section-title-weight);
  color: var(--okr-text);
}

.okr-cycle__desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-cycle__meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-cycle__bars {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin-top: var(--okr-space-gap);
}

.okr-cycle__bar {
  display: grid;
  grid-template-columns: 72px 1fr 48px;
  align-items: center;
  gap: var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-cycle__bar-track {
  height: 8px;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-surface-muted);
}

.okr-cycle__bar-fill {
  height: 100%;
  border-radius: var(--okr-radius-pill);
}

/* 20261010-chenweihua:进度条配色从内联 style 提到类名 ——
   ESLint no-static-inline-styles 不允许静态 style，色值仍统一走 token 变量。 */
.okr-cycle__bar-fill--time {
  background: var(--okr-info);
}

.okr-cycle__bar-fill--done {
  background: var(--okr-primary);
}

.okr-cycle__bar-value {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.okr-cycle__footer {
  margin: var(--okr-space-gap) 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-cycle__current-flag,
.okr-cycle__readonly-flag {
  margin-left: var(--okr-space-field);
  font-style: normal;
  color: var(--okr-primary);
}

.okr-cycle__readonly-flag {
  color: var(--okr-text-tertiary);
}
</style>
