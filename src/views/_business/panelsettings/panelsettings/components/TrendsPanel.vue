<script setup lang="ts">
/**
 * 动态面板组件
 * j前端参考: 旧tr/src/views/panelSettings/trendsPanel.vue
 */
import { ref } from 'vue';
import { NCard, NEmpty, NIcon, NStatistic, useMessage } from 'naive-ui';
import { TrendItem } from '@/service/api/panelSettings';

export interface TrendsData {
  name: string;
  value: number | string;
  fontSize?: number;
  color?: string;
  valueFontSize?: number;
  valueColor?: string;
  icon?: string;
  tip?: string;
  backgroundColor?: string;
  radius?: number;
}

defineProps<{
  trendsData?: TrendsData[];
  loading?: boolean;
}>();

const message = useMessage();

function handleClick(data: TrendsData) {
  message.info(`查看详情: ${data.name}`);
}
</script>

<template>
  <div class="trends-panel">
    <NCard :bordered="false" class="trends-card">
      <template #header>
        <span class="card-title">数据统计</span>
      </template>

      <div v-if="loading" class="loading-state">
        <NEmpty description="加载中..." />
      </div>
      <div v-else-if="!trendsData || trendsData.length === 0" class="empty-state">
        <NEmpty description="暂无数据" />
      </div>
      <div v-else class="trends-grid">
        <div
          v-for="(item, index) in trendsData"
          :key="index"
          class="trend-item"
          :style="{
            backgroundColor: item.backgroundColor || '#f5f5f5',
            borderRadius: `${item.radius || 8}px`
          }"
          role="button"
          tabindex="0"
          @click="handleClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="trend-header">
            <span
              class="trend-name"
              :style="{
                fontSize: `${item.fontSize || 14}px`,
                color: item.color || '#666'
              }"
            >
              {{ item.name }}
            </span>
          </div>
          <div class="trend-value">
            <NStatistic
              :value="item.value"
              :value-style="{
                fontSize: `${item.valueFontSize || 24}px`,
                color: item.valueColor || '#1890ff'
              }"
            />
          </div>
          <div v-if="item.tip" class="trend-tip">
            {{ item.tip }}
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.trends-panel {
  width: 100%;
}

.trends-card {
  border-radius: 12px;
  min-height: 200px;
}

.card-title {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.loading-state,
.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 150px;
}

.trends-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
  padding: 8px 0;
}

.trend-item {
  padding: 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    box-shadow 0.3s;
  text-align: center;
}

.trend-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.trend-header {
  margin-bottom: 8px;
}

.trend-name {
  font-weight: 500;
}

.trend-value {
  margin: 8px 0;
}

.trend-tip {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 8px;
}
</style>
