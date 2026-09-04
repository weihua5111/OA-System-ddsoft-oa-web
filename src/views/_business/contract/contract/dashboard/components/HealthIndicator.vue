<script setup lang="ts">
/**
 * 健康度指标组件
 *
 * 显示合同健康度环形进度
 */
import { computed } from 'vue';
import { NGrid, NGi, NProgress } from 'naive-ui';

import type { HealthIndicator } from '../../types';

interface Props {
  /** 健康度指标列表 */
  indicators?: HealthIndicator[];
}

const props = withDefaults(defineProps<Props>(), {
  indicators: () => []
});

/** 指标颜色映射 */
const colorMap: Record<string, string> = {
  '收款合同履约率': '#67c23a',
  '收款合同回款率': '#0088fe',
  '收款合同逾期占比': '#f56c6c',
  '付款合同履约率': '#67c23a',
  '采购合同健康度': '#e6a23c',
  '付款合同逾期占比': '#f56c6c'
};

function getIndicatorColor(name: string): string {
  return colorMap[name] || '#0088fe';
}

const displayIndicators = computed(() => {
  if (props.indicators.length === 0) {
    return [
      { id: '1', name: '收款合同履约率', num: 0 },
      { id: '2', name: '收款合同回款率', num: 0 },
      { id: '3', name: '收款合同逾期占比', num: 0 },
      { id: '4', name: '付款合同履约率', num: 0 },
      { id: '5', name: '采购合同健康度', num: 0 },
      { id: '6', name: '付款合同逾期占比', num: 0 }
    ];
  }
  return props.indicators;
});
</script>

<template>
  <div class="health-indicator">
    <NGrid :cols="3" :x-gap="16" :y-gap="16">
      <NGi v-for="item in displayIndicators" :key="item.id">
        <div class="indicator-item">
          <NProgress
            type="circle"
            :percentage="item.num"
            :color="getIndicatorColor(item.name)"
            :rail-color="'#f0f0f0'"
            :stroke-width="8"
            :size="80"
          >
            <span class="indicator-value">{{ item.num }}%</span>
          </NProgress>
          <div class="indicator-label">{{ item.name }}</div>
        </div>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.health-indicator {
  padding: 8px 0;
}

.indicator-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.indicator-value {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.indicator-label {
  font-size: 13px;
  color: #666;
  text-align: center;
  max-width: 100px;
}
</style>
