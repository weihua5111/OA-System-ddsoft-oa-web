<script setup lang="ts">
/**
 * 工作台销售漏斗
 *
 * 20261026-chenweihua：用 CSS 横条而不是引图表库 —— 工作台要画的只是几条带标签的横条，
 * 为它装一套图表运行时不划算，CSS 条还能跟着 Naive UI 的暗色主题走。
 */
import { computed } from 'vue';
import { formatCrmAmount, formatCrmNumber, formatCrmPercent } from '@/views/cmrs/utils/format';
import type { CrmFunnelVO } from '@/types/api/cmrs';

interface Props {
  /** 漏斗各阶段 */
  stages: CrmFunnelVO[];
}

const props = defineProps<Props>();

/** 条长基准：各阶段商机数的最大值 */
const maxCount = computed(() => {
  const max = props.stages.reduce((acc, stage) => Math.max(acc, stage.count), 0);
  return max > 0 ? max : 1;
});

function widthOf(count: number): string {
  const ratio = Math.max(0, Math.min(1, count / maxCount.value));
  return `${ratio * 100}%`;
}
</script>

<template>
  <ul class="dashboard-funnel">
    <li v-for="stage in stages" :key="stage.stage" class="dashboard-funnel__item">
      <div class="dashboard-funnel__head">
        <span class="dashboard-funnel__label">{{ stage.label }}</span>
        <span class="dashboard-funnel__value">
          {{ formatCrmNumber(stage.count) }} 个 · {{ formatCrmAmount(stage.amount) }}
        </span>
      </div>
      <div class="dashboard-funnel__track">
        <div class="dashboard-funnel__fill" :style="{ width: widthOf(stage.count) }" />
      </div>
      <p class="dashboard-funnel__sub">转化率 {{ formatCrmPercent(stage.conversionRate) }}</p>
    </li>
  </ul>
</template>

<style scoped>
.dashboard-funnel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dashboard-funnel__head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.dashboard-funnel__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dashboard-funnel__value {
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
}

.dashboard-funnel__track {
  height: 8px;
  margin-top: 4px;
  border-radius: 999px;
  background: rgba(128, 128, 128, 0.16);
  overflow: hidden;
}

.dashboard-funnel__fill {
  height: 100%;
  border-radius: 999px;
  background: #2080f0;
}

.dashboard-funnel__sub {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.55;
}
</style>
