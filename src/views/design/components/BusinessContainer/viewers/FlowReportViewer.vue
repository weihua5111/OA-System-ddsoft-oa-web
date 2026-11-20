<script setup lang="ts">
import { ref } from 'vue';
import { ArrowDown, ArrowUp, Check, Clock, Close, Document } from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const timeRange = ref('month');

const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2'];

const overviewStats = ref([
  { label: '发起总数', value: 1256, icon: 'Document', bgColor: '#1890ff', trend: 12 },
  { label: '待审批', value: 48, icon: 'Clock', bgColor: '#faad14', trend: -5 },
  { label: '已完成', value: 1189, icon: 'Check', bgColor: '#52c41a', trend: 8 },
  { label: '已驳回', value: 19, icon: 'Close', bgColor: '#f5222d', trend: -2 }
]);

const barData = ref([
  { name: '请假申请', value: 356, percent: 85, color: '#1890ff' },
  { name: '费用报销', value: 289, percent: 69, color: '#52c41a' },
  { name: '采购审批', value: 198, percent: 47, color: '#faad14' },
  { name: '公文审批', value: 156, percent: 37, color: '#722ed1' },
  { name: '出差申请', value: 98, percent: 23, color: '#13c2c2' },
  { name: '其他', value: 159, percent: 38, color: '#8c8c8c' }
]);

const pieData = ref([
  { name: '产品研发部', value: 35 },
  { name: '市场营销部', value: 25 },
  { name: '财务部', value: 18 },
  { name: '人力资源部', value: 12 },
  { name: '其他', value: 10 }
]);

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="flow-report-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '流程统计' }}</span>
      <ElSelect v-model="timeRange" size="small" style="width: 120px">
        <ElOption label="本周" value="week" />
        <ElOption label="本月" value="month" />
        <ElOption label="本季度" value="quarter" />
        <ElOption label="本年" value="year" />
      </ElSelect>
    </div>
    <div class="panel-content">
      <div class="stat-overview">
        <div v-for="stat in overviewStats" :key="stat.label" class="stat-card">
          <div class="stat-icon" :style="{ background: stat.bgColor }">
            <ElIcon :size="20"><component :is="stat.icon" /></ElIcon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stat.value }}</div>
            <div class="stat-label">{{ stat.label }}</div>
          </div>
          <div class="stat-trend" :class="stat.trend > 0 ? 'up' : 'down'">
            <ElIcon><component :is="stat.trend > 0 ? 'ArrowUp' : 'ArrowDown'" /></ElIcon>
            {{ formatAbs(stat.trend) }}%
          </div>
        </div>
      </div>
      <div class="charts-container">
        <div class="chart-section">
          <div class="chart-title">流程类型分布</div>
          <div class="bar-chart">
            <div v-for="item in barData" :key="item.name" class="bar-item">
              <div class="bar-label">{{ item.name }}</div>
              <div class="bar-wrapper">
                <div class="bar-fill" :style="{ width: item.percent + '%', background: item.color }"></div>
              </div>
              <div class="bar-value">{{ item.value }}</div>
            </div>
          </div>
        </div>
        <div class="chart-section">
          <div class="chart-title">部门分布</div>
          <div class="pie-chart">
            <div v-for="(item, index) in pieData" :key="item.name" class="pie-item">
              <div class="pie-color" :style="{ background: colors[index % colors.length] }"></div>
              <div class="pie-label">{{ item.name }}</div>
              <div class="pie-value">{{ item.value }}%</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.flow-report-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.panel-content {
  padding: 16px;
}
.stat-overview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f9fafb;
}
.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: #fff;
}
.stat-info {
  flex: 1;
}
.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}
.stat-label {
  font-size: 12px;
  color: #666;
}
.stat-trend {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  font-weight: 500;
}
.stat-trend.up {
  color: #52c41a;
}
.stat-trend.down {
  color: #f5222d;
}
.charts-container {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.chart-section {
  padding: 12px;
  background: #f9fafb;
}
.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}
.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bar-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bar-label {
  width: 60px;
  font-size: 12px;
  color: #666;
  text-align: right;
}
.bar-wrapper {
  flex: 1;
  height: 16px;
  background: #e6e6e6;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  transition: width 0.3s;
}
.bar-value {
  width: 30px;
  font-size: 12px;
  color: #666;
}
.pie-chart {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.pie-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.pie-color {
  width: 10px;
  height: 10px;
}
.pie-label {
  flex: 1;
  font-size: 12px;
  color: #666;
}
.pie-value {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
</style>
