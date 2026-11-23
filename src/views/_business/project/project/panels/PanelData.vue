<script setup lang="ts">
/**
 * 面板数据组件
 * j前端参考: PanelData.vue
 *
 * 功能说明：
 * 1. 面板数据展示组件
 * 2. 支持标题、数值、趋势展示
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NProgress, NTag, useMessage } from 'naive-ui';
import { TrendingDownOutline, TrendingUpOutline } from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

const props = withDefaults(defineProps<Props>(), {
  dataItems: () => [],
  title: '数据统计'
});

const emit = defineEmits<{
  (e: 'itemClick', item: DataItem): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();

const loading = ref(false);

interface DataItem {
  title: string;
  value: number | string;
  unit?: string;
  trend?: 'up' | 'down' | 'none';
  trendValue?: number | string;
  color?: string;
  bgColor?: string;
}

interface Props {
  dataItems?: DataItem[];
  title?: string;
}

/**
 * 获取趋势图标
 */
function getTrendIcon(trend: 'up' | 'down' | 'none' | undefined) {
  if (trend === 'up') return TrendingUpOutline;
  if (trend === 'down') return TrendingDownOutline;
  return null;
}

/**
 * 获取趋势颜色
 */
function getTrendColor(trend: 'up' | 'down' | 'none' | undefined): string {
  if (trend === 'up') return '#67c23a';
  if (trend === 'down') return '#f56c6c';
  return '#909399';
}

/**
 * 点击数据项
 */
function handleItemClick(item: DataItem) {
  emit('itemClick', item);
}

/**
 * 刷新
 */
function handleRefresh() {
  emit('refresh');
}

onMounted(() => {
  // 加载数据
});
</script>

<template>
  <div class="panel-data">
    <NCard :bordered="false" :body-style="{ padding: '16px' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">{{ title }}</span>
        </div>
      </template>

      <div class="data-grid">
        <div
          v-for="(item, index) in dataItems"
          :key="index"
          class="data-item"
          :style="{ borderLeftColor: item.color || '#0088fe' }"
          role="button"
          tabindex="0"
          @click="handleItemClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="data-title">{{ item.title }}</div>
          <div class="data-value">
            <span class="value-number">{{ item.value }}</span>
            <span v-if="item.unit" class="value-unit">{{ item.unit }}</span>
          </div>
          <div v-if="item.trend && item.trendValue" class="data-trend">
            <NIcon
              v-if="getTrendIcon(item.trend)"
              :component="getTrendIcon(item.trend)!"
              :size="14"
              :style="{ color: getTrendColor(item.trend) }"
              aria-hidden="true"
            />
            <span :style="{ color: getTrendColor(item.trend) }">
              {{ item.trend === 'up' ? '+' : '' }}{{ item.trendValue
              }}{{ item.trend === 'up' || item.trend === 'down' ? '%' : '' }}
            </span>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.panel-data {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.data-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 16px;
}

.data-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border-left: 3px solid;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.data-item:hover {
  background: var(--fill-3);
  transform: translateX(4px);
}

.data-title {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.data-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.value-number {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.value-unit {
  font-size: 12px;
  color: var(--text-3);
}

.data-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  font-size: 12px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
