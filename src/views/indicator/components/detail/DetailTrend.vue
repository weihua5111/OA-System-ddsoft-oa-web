<script setup lang="ts">
/**
 * 指标在线动态监测 — 趋势分析卡（FR-IND-08）
 * 依赖：../../charts、../ImChart.vue
 * 被依赖：../../detail.vue
 */
import { computed } from 'vue';
import type { ECOption } from '@/hooks/common/echarts';
import type { TrendSeries } from '@/types/api/indicator';
import ImChart from '../ImChart.vue';
import { trendOption } from '../../charts';

const props = defineProps<{ series: TrendSeries | null }>();

const option = computed<ECOption>(() => (props.series ? trendOption(props.series) : {}));
</script>

<template>
  <NCard size="small" :bordered="false">
    <!-- 20261115-chenweihua：图例说明移到卡片头部，和「趋势分析」标题同一行 -->
    <template #header>
      <div class="im-trend__head">
        <span class="im-trend__heading">趋势分析</span>
        <p class="im-trend__note">
          月度指标：本年 12 个月对比去年同期 · 灰柱=去年同期 · 蓝柱=本年累计 · 绿阶梯=月计划 ·
          橙线=同比（率指标取同比增量）
        </p>
      </div>
    </template>
    <template #header-extra>
      <span class="im-trend__label">月-年视图</span>
    </template>
    <ImChart :option="option" height="300px" />
  </NCard>
</template>

<style scoped>
.im-trend__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.im-trend__heading {
  flex: none;
}

.im-trend__label {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-trend__note {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
