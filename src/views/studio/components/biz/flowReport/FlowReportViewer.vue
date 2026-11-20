<!--
  20261006-chenweihua
  FlowReportViewer — 流程统计
  概览统计卡 + 类型分布条形图 + 部门分布
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 流程统计：统计卡 + 条形图 + 部门分布
 */
import { computed, ref } from 'vue';
import { resolveBizList } from '../../../core/data/bizData';

interface StatItem {
  label: string;
  value: number;
  icon: string;
  bgColor: string;
  trend: number;
}
interface FlowReportConfig {
  title?: string;
  stats?: StatItem[];
  barData?: { name: string; value: number; percent: number; color: string }[];
  pieData?: { name: string; value: number }[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: FlowReportConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const defaultStats: StatItem[] = [
  { label: '发起总数', value: 1256, icon: '文', bgColor: '#1890ff', trend: 12 },
  { label: '待审批', value: 48, icon: '审', bgColor: '#faad14', trend: -5 },
  { label: '已完成', value: 1189, icon: '完', bgColor: '#52c41a', trend: 8 },
  { label: '已驳回', value: 19, icon: '驳', bgColor: '#f5222d', trend: -2 }
];
const defaultBar = [
  { name: '请假申请', value: 356, percent: 85, color: '#1890ff' },
  { name: '费用报销', value: 289, percent: 69, color: '#52c41a' },
  { name: '采购审批', value: 198, percent: 47, color: '#faad14' },
  { name: '公文审批', value: 156, percent: 37, color: '#722ed1' },
  { name: '出差申请', value: 98, percent: 23, color: '#13c2c2' },
  { name: '其他', value: 159, percent: 38, color: '#8c8c8c' }
];
const defaultPie = [
  { name: '产品研发部', value: 35 },
  { name: '市场营销部', value: 25 },
  { name: '财务部', value: 18 },
  { name: '人力资源部', value: 12 },
  { name: '其他', value: 10 }
];

const timeRange = ref('month');
const stats = computed(() => resolveBizList<StatItem>(props.config, 'stats', { mock: defaultStats }));
const barData = computed(() => resolveBizList(props.config, 'barData', { mock: defaultBar }));
const pieData = computed(() => resolveBizList(props.config, 'pieData', { mock: defaultPie }));
const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2'];
const title = computed(() => props.config?.title || '流程统计');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));
</script>

<template>
  <div class="fr" :style="rootStyle">
    <div class="fr__header">
      <h4 class="fr__title">{{ title }}</h4>
      <select v-model="timeRange" class="fr__select">
        <option value="week">本周</option>
        <option value="month">本月</option>
        <option value="quarter">本季度</option>
        <option value="year">本年</option>
      </select>
    </div>
    <div class="fr__body">
      <div class="fr__stats">
        <div v-for="stat in stats" :key="stat.label" class="fr__stat">
          <div class="fr__stat-icon" :style="{ background: stat.bgColor }">
            <span>{{ stat.icon }}</span>
          </div>
          <div class="fr__stat-info">
            <div class="fr__stat-value">{{ stat.value }}</div>
            <div class="fr__stat-label">{{ stat.label }}</div>
          </div>
          <div class="fr__stat-trend" :class="stat.trend > 0 ? 'fr__stat-trend--up' : 'fr__stat-trend--down'">
            {{ stat.trend > 0 ? '▲' : '▼' }}{{ Math.abs(stat.trend) }}%
          </div>
        </div>
      </div>
      <div class="fr__charts">
        <div class="fr__chart">
          <div class="fr__chart-title">流程类型分布</div>
          <div class="fr__bars">
            <div v-for="item in barData" :key="item.name" class="fr__bar-row">
              <span class="fr__bar-label">{{ item.name }}</span>
              <div class="fr__bar-track">
                <div class="fr__bar-fill" :style="{ width: `${item.percent}%`, background: item.color }" />
              </div>
              <span class="fr__bar-value">{{ item.value }}</span>
            </div>
          </div>
        </div>
        <div class="fr__chart">
          <div class="fr__chart-title">部门分布</div>
          <div class="fr__pie">
            <div v-for="(item, index) in pieData" :key="item.name" class="fr__pie-row">
              <span class="fr__pie-color" :style="{ background: colors[index % colors.length] }" />
              <span class="fr__pie-label">{{ item.name }}</span>
              <span class="fr__pie-value">{{ item.value }}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fr {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.fr__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.fr__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.fr__select {
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #374151;
  outline: none;
}
.fr__body {
  flex: 1;
  padding: 14px;
  overflow-y: auto;
}
.fr__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 14px;
}
.fr__stat {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  background: #f9fafb;
  border-radius: 8px;
}
.fr__stat-icon {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
}
.fr__stat-info {
  flex: 1;
  min-width: 0;
}
.fr__stat-value {
  font-size: 18px;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
}
.fr__stat-label {
  font-size: 11px;
  color: #6b7280;
}
.fr__stat-trend {
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.fr__stat-trend--up {
  color: #52c41a;
}
.fr__stat-trend--down {
  color: #f5222d;
}
.fr__charts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.fr__chart {
  padding: 12px;
  background: #f9fafb;
  border-radius: 8px;
}
.fr__chart-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 10px;
}
.fr__bars {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.fr__bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.fr__bar-label {
  width: 62px;
  font-size: 11px;
  color: #6b7280;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fr__bar-track {
  flex: 1;
  height: 12px;
  background: #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}
.fr__bar-fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.3s;
}
.fr__bar-value {
  width: 26px;
  font-size: 11px;
  color: #6b7280;
  text-align: right;
}
.fr__pie {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.fr__pie-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
}
.fr__pie-color {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  flex-shrink: 0;
}
.fr__pie-label {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fr__pie-value {
  font-size: 11px;
  font-weight: 600;
  color: #111827;
}
</style>
