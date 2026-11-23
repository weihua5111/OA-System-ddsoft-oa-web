<script setup lang="ts">
/**
 * 项目BI分析页面
 * 展示项目统计数据和图表
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NGi, NGrid, NProgress, NSelect, NStatistic } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';

// 项目选项
const projectOptions = ref([
  { label: '所有项目', value: 'all' },
  { label: '项目A', value: 'project1' },
  { label: '项目B', value: 'project2' },
  { label: '项目C', value: 'project3' }
]);

const currentProject = ref('all');

// 统计数据
const summaryData = ref({
  total: 36,
  uncompleted: 10,
  completed: 26,
  completedDelayed: 18,
  todayNew: 2,
  todayDeadline: 0,
  todayCompleted: 7,
  delayed: 9
});

// 环形图数据
const donutData = ref([
  { name: '待开始', value: 0, percent: 0.0, color: '#C0C4CC' },
  { name: '进行中', value: 1, percent: 2.8, color: '#409EFF' },
  { name: '已完成(延期)', value: 18, percent: 50.0, color: '#67C23A' },
  { name: '已完成(及时)', value: 8, percent: 22.2, color: '#18A058' },
  { name: '延期中', value: 9, percent: 25.0, color: '#E6A23C' }
]);

// 年度数据
const annualData = ref({
  months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  data1: [100, 140, 220, 105, 130, 125, 140, 130, 140, 165, 200, 130],
  data2: [150, 100, 195, 145, 100, 160, 100, 125, 170, 185, 180, 200],
  data3: [105, 165, 140, 190, 145, 135, 165, 145, 110, 215, 130, 90]
});

// 刷新图表数据
function updateCharts() {
  const { uncompleted, todayNew, delayed, completed, completedDelayed } = summaryData.value;
  const pending = Math.max(0, uncompleted - todayNew);
  const inProgress = Math.max(0, uncompleted - delayed);
  const total = Math.max(1, summaryData.value.total);

  donutData.value = [
    { name: '待开始', value: pending, percent: (pending / total) * 100, color: '#C0C4CC' },
    { name: '进行中', value: inProgress, percent: (inProgress / total) * 100, color: '#409EFF' },
    { name: '已完成(延期)', value: completedDelayed, percent: (completedDelayed / total) * 100, color: '#67C23A' },
    {
      name: '已完成(及时)',
      value: Math.max(0, completed - completedDelayed),
      percent: (Math.max(0, completed - completedDelayed) / total) * 100,
      color: '#18A058'
    },
    { name: '延期中', value: delayed, percent: (delayed / total) * 100, color: '#E6A23C' }
  ];
}

// 处理项目选择
function handleProjectSelect(value: string) {
  currentProject.value = value;
  // 刷新图表
  updateCharts();
}

// 刷新数据
function refresh() {
  updateCharts();
}

// 计算环形图扇形
function getDonutSegments() {
  const total = donutData.value.reduce((sum, item) => sum + item.value, 0) || 1;
  let startAngle = -90;
  const segments = donutData.value.map(item => {
    const angle = (item.value / total) * 360;
    const segment = {
      ...item,
      startAngle,
      endAngle: startAngle + angle
    };
    startAngle += angle;
    return segment;
  });
  return segments;
}

// 柱状图数据
const barData = ref([
  { label: '1月', value1: 100, value2: 150, value3: 105 },
  { label: '2月', value1: 140, value2: 100, value3: 165 },
  { label: '3月', value1: 220, value2: 195, value3: 140 },
  { label: '4月', value1: 105, value2: 145, value3: 190 },
  { label: '5月', value1: 130, value2: 100, value3: 145 },
  { label: '6月', value1: 125, value2: 160, value3: 135 }
]);

// 获取柱形高度
function getBarHeight(value: number, maxValue: number) {
  return `${(value / maxValue) * 100}%`;
}

onMounted(() => {
  updateCharts();
});

const formatPercent = (value?: number) => {
  return (value || 0).toFixed(1);
};
</script>

<template>
  <div class="project-bi-page">
    <!-- 事项数据统计 -->
    <NGrid :cols="1" :x-gap="16" :y-gap="16" class="first-row">
      <NGi>
        <NCard title="事项数据">
          <template #header-extra>
            <NSelect
              v-model:value="currentProject"
              :options="projectOptions"
              placeholder="选择项目"
              style="width: 180px"
              @update:value="handleProjectSelect"
            />
          </template>

          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi>
              <div class="summary-item">
                <div class="summary-label">事项量</div>
                <div class="summary-value color-purple">{{ summaryData.total }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">未完成</div>
                <div class="summary-value color-blue">{{ summaryData.uncompleted }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">已完成</div>
                <div class="summary-value color-green">{{ summaryData.completed }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">已完成-延期</div>
                <div class="summary-value color-green">{{ summaryData.completedDelayed }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">今日新增</div>
                <div class="summary-value color-teal">{{ summaryData.todayNew }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">今日截止</div>
                <div class="summary-value color-pink">{{ summaryData.todayDeadline }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">今日完成</div>
                <div class="summary-value color-teal">{{ summaryData.todayCompleted }}</div>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <div class="summary-label">延期中</div>
                <div class="summary-value color-orange">{{ summaryData.delayed }}</div>
              </div>
            </NGi>
          </NGrid>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 第二行：项目统计和项目年报 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="16" class="second-row">
      <!-- 项目统计环形图 -->
      <NGi>
        <NCard title="项目统计">
          <template #header-extra>
            <NButton text @click="refresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          <div class="donut-container">
            <div class="donut-chart">
              <svg viewBox="0 0 200 200" class="donut-svg">
                <circle cx="100" cy="100" r="70" fill="none" stroke="#f0f2f5" stroke-width="30" />
                <template v-for="(segment, index) in getDonutSegments()" :key="index">
                  <circle
                    v-if="segment.value > 0"
                    cx="100"
                    cy="100"
                    r="70"
                    fill="none"
                    :stroke="segment.color"
                    stroke-width="30"
                    :stroke-dasharray="`${(segment.value / (donutData.reduce((sum, item) => sum + item.value, 0) || 1)) * 439.82} 439.82`"
                    :stroke-dashoffset="`-${donutData.slice(0, index).reduce((sum, item) => sum + (item.value / (donutData.reduce((s, i) => s + i.value, 0) || 1)) * 439.82, 0)}`"
                    transform="rotate(-90 100 100)"
                    stroke-linecap="round"
                  />
                </template>
                <text x="100" y="95" text-anchor="middle" font-size="24" font-weight="bold" fill="#303133">
                  {{ summaryData.total }}
                </text>
                <text x="100" y="115" text-anchor="middle" font-size="12" fill="#909399">总事项</text>
              </svg>
            </div>
            <div class="donut-legend">
              <div v-for="item in donutData" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}个</span>
                <span class="legend-percent">{{ formatPercent(item.percent) }}%</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 项目年报柱状图 -->
      <NGi>
        <NCard title="项目年报">
          <div class="bar-chart">
            <div class="bar-chart-header">
              <div class="bar-legend">
                <span class="legend-item">
                  <span class="legend-dot" style="background: #409eff"></span>
                  进行中
                </span>
                <span class="legend-item">
                  <span class="legend-dot" style="background: #67c23a"></span>
                  已完成
                </span>
                <span class="legend-item">
                  <span class="legend-dot" style="background: #e6a23c"></span>
                  已超时
                </span>
              </div>
            </div>
            <div class="bar-chart-content">
              <div class="bar-y-axis">
                <span>250</span>
                <span>200</span>
                <span>150</span>
                <span>100</span>
                <span>50</span>
                <span>0</span>
              </div>
              <div class="bar-groups">
                <div v-for="(month, index) in barData" :key="index" class="bar-group">
                  <div class="bars">
                    <div class="bar bar-1" :style="{ height: getBarHeight(month.value1, 250) }"></div>
                    <div class="bar bar-2" :style="{ height: getBarHeight(month.value2, 250) }"></div>
                    <div class="bar bar-3" :style="{ height: getBarHeight(month.value3, 250) }"></div>
                  </div>
                  <span class="bar-label">{{ month.label }}</span>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.project-bi-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.first-row,
.second-row {
  margin-bottom: 16px;
}

.summary-item {
  background: #f7f9fc;
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  height: 100px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.summary-label {
  font-size: 14px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.summary-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
}

.color-purple {
  color: #9c27b0;
}

.color-blue {
  color: #409eff;
}

.color-green {
  color: #67c23a;
}

.color-teal {
  color: #26a69a;
}

.color-pink {
  color: #ec407a;
}

.color-orange {
  color: #e6a23c;
}

.donut-container {
  display: flex;
  align-items: center;
  gap: 32px;
  padding: 16px 0;
}

.donut-chart {
  flex-shrink: 0;
}

.donut-svg {
  width: 200px;
  height: 200px;
}

.donut-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-name {
  flex: 1;
  color: var(--text-2);
}

.legend-value {
  color: var(--text-1);
  font-weight: 500;
}

.legend-percent {
  color: var(--text-3);
  width: 50px;
  text-align: right;
}

.bar-chart {
  padding: 16px 0;
}

.bar-chart-header {
  margin-bottom: 20px;
}

.bar-legend {
  display: flex;
  gap: 24px;
}

.bar-legend .legend-item {
  font-size: 13px;
  color: var(--text-2);
}

.bar-chart-content {
  display: flex;
  gap: 16px;
}

.bar-y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  padding-right: 8px;
  border-right: 1px solid var(--line-color);
  color: var(--text-3);
  font-size: 12px;
  min-height: 250px;
}

.bar-groups {
  flex: 1;
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  min-height: 250px;
}

.bar-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 250px;
}

.bar {
  width: 20px;
  border-radius: 4px 4px 0 0;
  transition: height 0.3s ease;
}

.bar-1 {
  background: #409eff;
}

.bar-2 {
  background: #67c23a;
}

.bar-3 {
  background: #e6a23c;
}

.bar-label {
  font-size: 12px;
  color: var(--text-2);
}
</style>
