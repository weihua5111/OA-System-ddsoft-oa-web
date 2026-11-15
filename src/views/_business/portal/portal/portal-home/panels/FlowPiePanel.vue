<script setup lang="ts">
/**
 * 流程统计饼图面板组件
 * 显示流程统计的饼图和柱状图
 */
import { computed, onMounted, ref } from 'vue';
import { NCard, NEmpty, NGi, NGrid, NIcon, useMessage } from 'naive-ui';
import PanelContainer from '../../components/PanelContainer.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

// 状态
const loading = ref(false);

// 饼图数据
interface PieData {
  name: string;
  num: number;
}

const pieData = ref<PieData[]>([
  { name: '审批中', num: 12 },
  { name: '已完成', num: 45 },
  { name: '已驳回', num: 8 },
  { name: '已撤回', num: 5 }
]);

// 柱状图数据
interface HistogramData {
  name: string;
  month: string;
  count: number;
}

const histogramData = ref<HistogramData[]>([
  { name: '我申请', month: '1月', count: 18 },
  { name: '我申请', month: '2月', count: 28 },
  { name: '我申请', month: '3月', count: 39 },
  { name: '我申请', month: '4月', count: 81 },
  { name: '我申请', month: '5月', count: 47 },
  { name: '我申请', month: '6月', count: 20 },
  { name: '我申请', month: '7月', count: 24 },
  { name: '我申请', month: '8月', count: 35 },
  { name: '我申请', month: '9月', count: 32 },
  { name: '我申请', month: '10月', count: 42 },
  { name: '我申请', month: '11月', count: 28 },
  { name: '我申请', month: '12月', count: 15 },
  { name: '我办理', month: '1月', count: 12 },
  { name: '我办理', month: '2月', count: 23 },
  { name: '我办理', month: '3月', count: 34 },
  { name: '我办理', month: '4月', count: 99 },
  { name: '我办理', month: '5月', count: 52 },
  { name: '我办理', month: '6月', count: 35 },
  { name: '我办理', month: '7月', count: 37 },
  { name: '我办理', month: '8月', count: 42 },
  { name: '我办理', month: '9月', count: 38 },
  { name: '我办理', month: '10月', count: 55 },
  { name: '我办理', month: '11月', count: 32 },
  { name: '我办理', month: '12月', count: 22 }
]);

// 颜色配置
const colorMap: Record<string, string> = {
  我申请: '#0088fe',
  我办理: '#18a058',
  审批中: '#f0a020',
  已完成: '#18a058',
  已驳回: '#d03050',
  已撤回: '#909399'
};

const pieColors = ['#0088fe', '#18a058', '#f0a020', '#d03050', '#909399'];

// 计算饼图总数据
const pieTotal = computed(() => pieData.value.reduce((sum, item) => sum + item.num, 0));

// 计算饼图百分比
const piePercentage = (num: number) => {
  if (pieTotal.value === 0) return 0;
  return Math.round((num / pieTotal.value) * 100);
};

// 获取柱状图最大值
const maxValue = computed(() => {
  if (histogramData.value.length === 0) return 100;
  return Math.max(...histogramData.value.map(d => d.count));
});

// 获取唯一月份
const months = computed(() => {
  const monthSet = new Set(histogramData.value.map(d => d.month));
  return Array.from(monthSet);
});

// 获取唯一名称
const legendNames = computed(() => {
  const nameSet = new Set(histogramData.value.map(d => d.name));
  return Array.from(nameSet);
});

// 方法
async function loadData() {
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 500));

    pieData.value = [
      { name: '审批中', num: 15 },
      { name: '已完成', num: 58 },
      { name: '已驳回', num: 12 },
      { name: '已撤回', num: 8 }
    ];

    histogramData.value = [
      { name: '我申请', month: '1月', count: 22 },
      { name: '我申请', month: '2月', count: 35 },
      { name: '我申请', month: '3月', count: 45 },
      { name: '我申请', month: '4月', count: 88 },
      { name: '我申请', month: '5月', count: 52 },
      { name: '我申请', month: '6月', count: 28 },
      { name: '我申请', month: '7月', count: 32 },
      { name: '我申请', month: '8月', count: 42 },
      { name: '我申请', month: '9月', count: 38 },
      { name: '我申请', month: '10月', count: 55 },
      { name: '我申请', month: '11月', count: 35 },
      { name: '我申请', month: '12月', count: 22 },
      { name: '我办理', month: '1月', count: 18 },
      { name: '我办理', month: '2月', count: 28 },
      { name: '我办理', month: '3月', count: 42 },
      { name: '我办理', month: '4月', count: 105 },
      { name: '我办理', month: '5月', count: 65 },
      { name: '我办理', month: '6月', count: 42 },
      { name: '我办理', month: '7月', count: 48 },
      { name: '我办理', month: '8月', count: 55 },
      { name: '我办理', month: '9月', count: 45 },
      { name: '我办理', month: '10月', count: 68 },
      { name: '我办理', month: '11月', count: 42 },
      { name: '我办理', month: '12月', count: 28 }
    ];
  } catch (error) {
    console.error('Failed to load data:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

function handleRefresh() {
  loading.value = true;
  loadData().finally(() => {
    loading.value = false;
    emit('refresh');
  });
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <PanelContainer title="流程统计" icon="i-carbon:chart-pie" :loading="loading" @refresh="handleRefresh">
    <div class="flow-pie-panel">
      <NGrid :cols="2" :x-gap="16" class="chart-grid">
        <!-- 饼图 -->
        <NGi>
          <div class="chart-container pie-container">
            <div class="chart-title">流程状态分布</div>
            <div class="pie-wrapper">
              <svg viewBox="0 0 100 100" class="pie-chart">
                <g v-for="(item, index) in pieData" :key="item.name">
                  <circle
                    cx="50"
                    cy="50"
                    r="30"
                    fill="transparent"
                    :stroke="pieColors[index % pieColors.length]"
                    stroke-width="20"
                    :stroke-dasharray="`${(item.num / pieTotal) * 188.5} 188.5`"
                    :stroke-dashoffset="`-${pieData.slice(0, index).reduce((sum, d) => sum + (d.num / pieTotal) * 188.5, 0)}`"
                    class="pie-segment"
                  />
                </g>
              </svg>
              <div class="pie-center">
                <span class="pie-total">{{ pieTotal }}</span>
                <span class="pie-label">总计</span>
              </div>
            </div>
            <div class="pie-legend">
              <div v-for="(item, index) in pieData" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: pieColors[index % pieColors.length] }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.num }}</span>
                <span class="legend-percent">({{ piePercentage(item.num) }}%)</span>
              </div>
            </div>
          </div>
        </NGi>

        <!-- 柱状图 -->
        <NGi>
          <div class="chart-container histogram-container">
            <div class="chart-title">月度流程统计</div>
            <div class="histogram-wrapper">
              <div class="histogram-bars">
                <div v-for="month in months" :key="month" class="bar-group">
                  <div class="bar-subgroup">
                    <div
                      v-for="name in legendNames"
                      :key="name"
                      class="bar-item"
                      :style="{
                        height: `${((histogramData.find(d => d.name === name && d.month === month)?.count || 0) / maxValue) * 100}%`,
                        backgroundColor: colorMap[name] || '#0088fe'
                      }"
                      :title="`${name} - ${month}: ${histogramData.find(d => d.name === name && d.month === month)?.count || 0}`"
                    ></div>
                  </div>
                  <span class="bar-label">{{ month }}</span>
                </div>
              </div>
            </div>
            <div class="histogram-legend">
              <div v-for="name in legendNames" :key="name" class="legend-item">
                <span class="legend-dot" :style="{ background: colorMap[name] }"></span>
                <span>{{ name }}</span>
              </div>
            </div>
          </div>
        </NGi>
      </NGrid>

      <!-- 空状态 -->
      <NEmpty v-if="pieData.length === 0 && !loading" description="暂无流程统计数据" />
    </div>
  </PanelContainer>
</template>

<style scoped>
.flow-pie-panel {
  padding: 8px 0;
}

.chart-grid {
  width: 100%;
}

.chart-container {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  min-height: 340px;
  display: flex;
  flex-direction: column;
}

.chart-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 16px;
  text-align: center;
}

/* 饼图样式 */
.pie-container {
  align-items: center;
}

.pie-wrapper {
  position: relative;
  width: 160px;
  height: 160px;
  margin-bottom: 20px;
}

.pie-chart {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.pie-segment {
  transition: stroke-dasharray 0.5s ease;
}

.pie-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  display: flex;
  flex-direction: column;
}

.pie-total {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1;
}

.pie-label {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-name {
  flex: 1;
  color: var(--text-2);
}

.legend-value {
  font-weight: 600;
  color: var(--text-1);
}

.legend-percent {
  color: var(--text-3);
  font-size: 12px;
}

/* 柱状图样式 */
.histogram-container {
  justify-content: space-between;
}

.histogram-wrapper {
  flex: 1;
  display: flex;
  align-items: flex-end;
  padding: 0 8px;
  min-height: 200px;
}

.histogram-bars {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  width: 100%;
  height: 200px;
  gap: 4px;
}

.bar-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  height: 100%;
}

.bar-subgroup {
  display: flex;
  gap: 2px;
  align-items: flex-end;
  height: calc(100% - 20px);
}

.bar-item {
  width: 12px;
  min-height: 4px;
  border-radius: 2px 2px 0 0;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.bar-item:hover {
  opacity: 0.8;
  transform: scaleY(1.05);
}

.bar-label {
  font-size: 10px;
  color: var(--text-3);
  margin-top: 8px;
  height: 20px;
}

.histogram-legend {
  display: flex;
  justify-content: center;
  gap: 20px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
  margin-top: 12px;
}
</style>
