<script setup lang="ts">
/**
 * 健康度指标组件
 * @author chenweihua
 */
import { computed } from 'vue';
import type { ContractHealthIndicator } from '@/service/api/contract-types';

defineOptions({ name: 'HealthIndicators' });

interface Props {
  indicators: ContractHealthIndicator[];
  year?: string;
}

const props = withDefaults(defineProps<Props>(), {
  year: new Date().getFullYear().toString(),
  indicators: () => []
});

const indicatorColors = [
  '#52c41a',
  '#1890ff',
  '#faad14',
  '#eb2f96',
  '#722ed1',
  '#13c2c2'
];

function getIndicatorColor(index: number): string {
  return indicatorColors[index % indicatorColors.length];
}
</script>

<template>
  <div class="health-indicators">
    <div class="indicators-header">
      <span class="title">合同健康度指标</span>
      <n-dropdown trigger="click" :options="[2024, 2025, 2026].map(y => ({ label: y + '年', key: y }))" @select="(y) => $emit('year-change', y)">
        <n-button text size="small">
          {{ year }}年
          <template #icon>
            <icon-park-outline-down />
          </template>
        </n-button>
      </n-dropdown>
    </div>

    <div class="indicators-grid">
      <div
        v-for="(item, index) in indicators"
        :key="item.id"
        class="indicator-item"
      >
        <n-progress
          type="circle"
          :percentage="item.num"
          :color="getIndicatorColor(index)"
          :stroke-width="10"
          :size="90"
        >
          <div class="indicator-value">
            <span class="value">{{ item.num }}</span>
            <span class="unit">%</span>
          </div>
        </n-progress>
        <div class="indicator-name">{{ item.name }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.health-indicators {
  height: 100%;
}

.indicators-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.title {
  font-size: 16px;
  font-weight: 600;
}

.indicators-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  padding: 8px 0;
}

.indicator-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.indicator-value {
  display: flex;
  align-items: baseline;
  justify-content: center;
}

.indicator-value .value {
  font-size: 22px;
  font-weight: 700;
}

.indicator-value .unit {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.indicator-name {
  margin-top: 8px;
  font-size: 13px;
  color: var(--n-text-color-2);
}
</style>
