<script setup lang="ts">
/**
 * 数据中心首页面板组件
 * j前端参考: dcHome.vue (panel version)
 *
 * 功能说明：
 * 1. 数据中心仪表盘面板
 * 2. 封装为 PanelContainer 样式
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NProgress, NSpin, NStatistic, useMessage } from 'naive-ui';
import { TrendingDownOutline, TrendingUpOutline } from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();
const loading = ref(false);

interface DashboardItem {
  label: string;
  value: number;
  unit?: string;
  trend?: number;
  color?: string;
}

const stats = ref<DashboardItem[]>([
  { label: '总数据量', value: 1024, unit: 'GB', trend: 15, color: '#0088fe' },
  { label: '今日新增', value: 2.5, unit: 'GB', trend: 8, color: '#18a058' },
  { label: '数据表', value: 128, trend: -3, color: '#f0a020' },
  { label: 'API调用', value: 15420, trend: 25, color: '#7c3aed' }
]);

function getTrendIcon(trend: number | undefined): object {
  return trend !== undefined && trend >= 0 ? TrendingUpOutline : TrendingDownOutline;
}

function getTrendColor(trend: number | undefined): string {
  return trend !== undefined && trend >= 0 ? '#18a058' : '#d03050';
}

function handleRefresh() {
  message.success('刷新成功');
}

onMounted(() => {
  // 加载数据
});

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="dc-home-panel">
    <PanelContainer title="数据中心" icon="i-carbon:data-structured" @refresh="handleRefresh">
      <NSpin :show="loading">
        <NGrid :cols="2" :x-gap="12" :y-gap="12">
          <NGi v-for="(item, index) in stats" :key="index">
            <div class="stat-card">
              <div class="stat-label">{{ item.label }}</div>
              <div class="stat-value" :style="{ color: item.color }">
                {{ item.value }}
                <span v-if="item.unit" class="stat-unit">{{ item.unit }}</span>
              </div>
              <div v-if="item.trend !== undefined" class="stat-trend" :style="{ color: getTrendColor(item.trend) }">
                <NIcon :component="getTrendIcon(item.trend)" :size="14" aria-hidden="true" />
                {{ formatAbs(item.trend) }}%
              </div>
            </div>
          </NGi>
        </NGrid>
      </NSpin>
    </PanelContainer>
  </div>
</template>

<style scoped>
.dc-home-panel {
  height: 100%;
}

.stat-card {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 6px;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
}

.stat-unit {
  font-size: 12px;
  font-weight: 400;
  margin-left: 4px;
}

.stat-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 12px;
}
</style>
