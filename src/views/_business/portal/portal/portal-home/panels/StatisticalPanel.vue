<script setup lang="ts">
/**
 * 统计面板组件
 * 展示统计数据
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, NStatistic } from 'naive-ui';
import { EllipsisHorizontalOutline, TrendingDownOutline, TrendingUpOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);

// 统计数据
const statistics = ref([
  { id: '1', label: '本月销售额', value: 125680, unit: '元', prefix: '¥', trend: 'up', trendValue: 12.5 },
  { id: '2', label: '本月订单数', value: 358, unit: '单', trend: 'up', trendValue: 8.3 },
  { id: '3', label: '客户满意度', value: 96.8, unit: '%', trend: 'up', trendValue: 2.1 },
  { id: '4', label: '待处理任务', value: 28, unit: '个', trend: 'down', trendValue: 15.0 }
]);

// 方法
function goToStatistics() {
  window.open('/statistics', '_blank');
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

function getTrendIcon(trend: string) {
  return trend === 'up' ? TrendingUpOutline : TrendingDownOutline;
}

function getTrendColor(trend: string) {
  return trend === 'up' ? '#18a058' : '#d03050';
}

function formatValue(value: number) {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)}万`;
  }
  return value.toString();
}

onMounted(() => {
  if (props.config?.statistics) {
    statistics.value = props.config.statistics;
  }
});
</script>

<template>
  <PanelContainer title="统计指数" icon="i-carbon-chart-line" :loading="loading" @refresh="handleRefresh">
    <div class="statistical-panel">
      <NGrid :cols="2" :x-gap="12" :y-gap="12" responsive="screen" :item-responsive="true">
        <NGi v-for="stat in statistics" :key="stat.id" :span="2" :md="2">
          <div class="stat-card">
            <div class="stat-label">{{ stat.label }}</div>
            <div class="stat-value">
              <span class="stat-prefix">{{ stat.prefix || '' }}</span>
              <span class="stat-number">{{ formatValue(stat.value) }}</span>
              <span class="stat-unit">{{ stat.unit }}</span>
            </div>
            <div class="stat-trend" :style="{ color: getTrendColor(stat.trend) }">
              <NIcon :component="getTrendIcon(stat.trend)" :size="14" aria-hidden="true" />
              <span>{{ stat.trendValue }}%</span>
              <span class="trend-label">较上月</span>
            </div>
          </div>
        </NGi>
      </NGrid>

      <div class="panel-footer">
        <NButton text type="primary" size="small" @click="goToStatistics">
          查看更多统计
          <template #icon>
            <NIcon :component="EllipsisHorizontalOutline" :size="14" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.statistical-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  background: rgb(var(--primary-color) / 0.06);
  box-shadow: 0 2px 8px rgba(0, 136, 254, 0.1);
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.stat-value {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.stat-prefix {
  font-size: 14px;
  color: var(--text-2);
}

.stat-number {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-unit {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
}

.stat-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  font-size: 12px;
}

.trend-label {
  color: var(--text-3);
  margin-left: 4px;
}

.panel-footer {
  text-align: center;
  padding-top: 8px;
}
</style>
