<script setup lang="ts">
/**
 * 统计面板组件 (StatisticalPanel)
 * 源文件: 旧tr/src/components/Resources/Panel/Statistical.vue + 旧tr/src/views/project/statistical.vue
 *
 * 功能说明：
 * 1. 雷达图展示统计数据（个人/团队/部门三个维度）
 * 2. 雷达图维度：项目管理、任务完成、流程效率、协作沟通、创新能力
 * 3. 数据转换：将API数据转换为雷达图需要的格式
 * 4. 使用 Naive UI + ECharts 实现
 *
 * API接口:
 * - GET /workplace/radar - 获取雷达图统计数据
 *
 * 数据格式:
 * 接口返回: [{item: '项目管理', '个人': 70, '团队': 60, '部门': 50}, ...]
 * 转换后: [{name: '项目管理', personal: 70, team: 60, department: 50}, ...]
 */
import { ref, onMounted, onUnmounted } from 'vue';
import { NCard, NGrid, NGi, NButton, NIcon, NSpin, useMessage } from 'naive-ui';
;
import * as echarts from 'echarts';
import PanelContainer from '../components/PanelContainer.vue';

// Types
interface RadarItem {
  item: string;
  '个人': number;
  '团队': number;
  '部门': number;
}

interface TransformedRadarData {
  name: string;
  personal: number;
  team: number;
  department: number;
}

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
  (e: 'more'): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);
const chartLoading = ref(false);

// 雷达图 DOM 引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 雷达图维度名称
const radarDimensions = ['项目管理', '任务完成', '流程效率', '协作沟通', '创新能力'];

// 雷达图数据
const radarData = ref<TransformedRadarData[]>([]);

// 原始API数据（用于调试）
const rawData = ref<RadarItem[]>([]);

// 统计卡片配置
const statistics = ref([
  { id: '1', label: '项目总数', value: 25, unit: '个', icon: 'folder' },
  { id: '2', label: '任务完成率', value: 86.5, unit: '%', icon: 'checkmark' },
  { id: '3', label: '流程效率', value: 92.3, unit: '%', icon: 'trending' },
  { id: '4', label: '团队协作', value: 88.7, unit: '%', icon: 'people' }
]);

// Mock 雷达图数据
const mockRadarData: RadarItem[] = [
  { item: '项目管理', '个人': 70, '团队': 60, '部门': 50 },
  { item: '任务完成', '个人': 85, '团队': 75, '部门': 65 },
  { item: '流程效率', '个人': 75, '团队': 80, '部门': 70 },
  { item: '协作沟通', '个人': 80, '团队': 70, '部门': 60 },
  { item: '创新能力', '个人': 65, '团队': 55, '部门': 45 }
];

/**
 * 转换API数据为雷达图数据格式
 * @param apiData - API返回的原始数据
 * @returns 转换后的雷达图数据
 */
function transformRadarData(apiData: RadarItem[]): TransformedRadarData[] {
  return apiData.map(item => ({
    name: item.item,
    personal: item['个人'],
    team: item['团队'],
    department: item['部门']
  }));
}

/**
 * 获取雷达图配置
 */
function getRadarOption() {
  const indicator = radarDimensions.map(dim => ({
    name: dim,
    max: 100
  }));

  return {
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderColor: '#e4e7ed',
      borderWidth: 1,
      textStyle: {
        color: '#303133'
      },
      formatter: (params: any) => {
        const data = params.data;
        let result = `<div style="font-weight: 600; margin-bottom: 8px;">${data.name}</div>`;
        result += `<div style="display: flex; align-items: center; gap: 8px; margin: 4px 0;">
          <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #1890ff;"></span>
          <span>个人: <strong>${data.value[0]}</strong></span>
        </div>`;
        result += `<div style="display: flex; align-items: center; gap: 8px; margin: 4px 0;">
          <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #52c41a;"></span>
          <span>团队: <strong>${data.value[1]}</strong></span>
        </div>`;
        result += `<div style="display: flex; align-items: center; gap: 8px; margin: 4px 0;">
          <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #faad14;"></span>
          <span>部门: <strong>${data.value[2]}</strong></span>
        </div>`;
        return result;
      }
    },
    legend: {
      data: ['个人', '团队', '部门'],
      bottom: 10,
      left: 'center',
      itemWidth: 14,
      itemHeight: 14,
      itemGap: 24,
      textStyle: {
        color: '#606266',
        fontSize: 13
      }
    },
    radar: {
      indicator,
      radius: '65%',
      splitNumber: 5,
      axisName: {
        color: '#606266',
        fontSize: 12
      },
      splitLine: {
        lineStyle: {
          color: '#e4e7ed'
        }
      },
      splitArea: {
        areaStyle: {
          color: ['#ffffff', '#fafafa']
        }
      },
      axisLine: {
        lineStyle: {
          color: '#e4e7ed'
        }
      }
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: radarData.value.map(d => d.personal),
            name: '个人',
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: {
              color: '#1890ff',
              width: 2
            },
            areaStyle: {
              color: 'rgba(24, 144, 255, 0.2)'
            },
            itemStyle: {
              color: '#1890ff'
            }
          },
          {
            value: radarData.value.map(d => d.team),
            name: '团队',
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: {
              color: '#52c41a',
              width: 2
            },
            areaStyle: {
              color: 'rgba(82, 196, 26, 0.2)'
            },
            itemStyle: {
              color: '#52c41a'
            }
          },
          {
            value: radarData.value.map(d => d.department),
            name: '部门',
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: {
              color: '#faad14',
              width: 2
            },
            areaStyle: {
              color: 'rgba(250, 173, 20, 0.2)'
            },
            itemStyle: {
              color: '#faad14'
            }
          }
        ]
      }
    ]
  };
}

/**
 * 初始化雷达图
 */
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

/**
 * 更新雷达图数据
 */
function updateChart() {
  if (!chartInstance) return;

  const option = getRadarOption();
  chartInstance.setOption(option, true);
}

/**
 * 窗口resize时重绘图表
 */
function handleResize() {
  chartInstance?.resize();
}

/**
 * 从API获取雷达图数据
 */
async function fetchRadarData() {
  chartLoading.value = true;

  try {
    // 模拟API请求 - 实际项目中替换为真实API调用
    // const res = await fetch('/api/workplace/radar');
    // const data = await res.json();

    // 使用Mock数据模拟API返回
    const mockResponse = {
      code: 0,
      message: 'success',
      result: mockRadarData
    };

    if (mockResponse.code === 0) {
      rawData.value = mockResponse.result;
      radarData.value = transformRadarData(mockResponse.result);
      updateChart();
    }
  } catch (error) {
    console.error('获取雷达图数据失败:', error);
    message.error('获取雷达图数据失败');

    // 使用Mock数据作为降级方案
    rawData.value = mockRadarData;
    radarData.value = transformRadarData(mockRadarData);
    updateChart();
  } finally {
    chartLoading.value = false;
  }
}

/**
 * 刷新数据
 */
function handleRefresh() {
  loading.value = true;
  fetchRadarData().finally(() => {
    loading.value = false;
    emit('refresh');
    message.success('刷新成功');
  });
}

/**
 * 查看更多统计
 */
function goToStatistics() {
  window.open('/statistics', '_blank');
}

onMounted(() => {
  initChart();
  fetchRadarData();
  window.addEventListener('resize', handleResize);
});

/**
 * 组件卸载时销毁图表实例
 */
onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  chartInstance?.dispose();
  chartInstance = null;
});
</script>

<template>
  <PanelContainer
    title="统计指数"
    icon="i-carbon-chart-line"
    :loading="loading"
    @refresh="handleRefresh"
  >
    <div class="statistical-panel">
      <!-- 雷达图卡片 -->
      <NCard
        :bordered="false"
        :body-style="{ padding: '20px' }"
        style="border-radius: 12px; margin-bottom: 16px;"
      >
        <template #header>
          <div class="card-header">
            <span class="card-title">工作台统计</span>
          </div>
        </template>

        <NSpin :show="chartLoading">
          <div class="chart-wrapper">
            <!-- 雷达图 -->
            <div ref="chartRef" class="radar-chart"></div>

            <!-- 数据列表 -->
            <div class="data-list">
              <div
                v-for="item in radarData"
                :key="item.name"
                class="data-item"
              >
                <div class="data-label">{{ item.name }}</div>
                <div class="data-bars">
                  <!-- 个人 -->
                  <div class="bar-row">
                    <span class="bar-label personal">个人</span>
                    <div class="bar-track">
                      <div
                        class="bar-fill personal"
                        :style="{ width: `${item.personal}%` }"
                      ></div>
                    </div>
                    <span class="bar-value">{{ item.personal }}</span>
                  </div>
                  <!-- 团队 -->
                  <div class="bar-row">
                    <span class="bar-label team">团队</span>
                    <div class="bar-track">
                      <div
                        class="bar-fill team"
                        :style="{ width: `${item.team}%` }"
                      ></div>
                    </div>
                    <span class="bar-value">{{ item.team }}</span>
                  </div>
                  <!-- 部门 -->
                  <div class="bar-row">
                    <span class="bar-label department">部门</span>
                    <div class="bar-track">
                      <div
                        class="bar-fill department"
                        :style="{ width: `${item.department}%` }"
                      ></div>
                    </div>
                    <span class="bar-value">{{ item.department }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </NSpin>
      </NCard>

      <!-- 统计卡片 -->
      <NGrid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" :item-responsive="true">
        <NGi v-for="stat in statistics" :key="stat.id" :span="4" :md="4" :sm="2" :xs="4">
          <div class="stat-card">
            <div class="stat-label">{{ stat.label }}</div>
            <div class="stat-value">
              <span class="stat-number">{{ stat.value }}</span>
              <span class="stat-unit">{{ stat.unit }}</span>
            </div>
          </div>
        </NGi>
      </NGrid>

      <!-- 查看更多按钮 -->
      <div class="panel-footer">
        <NButton text type="primary" size="small" @click="goToStatistics">
          查看更多统计
          <template #icon>
            <NIcon :component="ChevronForwardOutline" :size="14" aria-hidden="true" />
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
  gap: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.chart-wrapper {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.radar-chart {
  flex: 0 0 320px;
  height: 320px;
}

.data-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.data-item {
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.data-item:hover {
  background: #f0f7ff;
}

.data-label {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 12px;
}

.data-bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bar-label {
  width: 36px;
  font-size: 12px;
  color: #909399;
}

.bar-label.personal {
  color: #1890ff;
}

.bar-label.team {
  color: #52c41a;
}

.bar-label.department {
  color: #faad14;
}

.bar-track {
  flex: 1;
  height: 8px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.5s ease;
}

.bar-fill.personal {
  background: linear-gradient(90deg, #69b1ff, #1890ff);
}

.bar-fill.team {
  background: linear-gradient(90deg, #95de64, #52c41a);
}

.bar-fill.department {
  background: linear-gradient(90deg, #ffd666, #faad14);
}

.bar-value {
  width: 32px;
  font-size: 12px;
  color: #606266;
  text-align: right;
  font-weight: 500;
}

/* 统计卡片 */
.stat-card {
  display: flex;
  flex-direction: column;
  padding: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.stat-card:nth-child(2) {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.stat-card:nth-child(3) {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.stat-card:nth-child(4) {
  background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.stat-label {
  font-size: 13px;
  opacity: 0.9;
  margin-bottom: 8px;
}

.stat-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 28px;
  font-weight: 700;
}

.stat-unit {
  font-size: 14px;
  opacity: 0.8;
}

/* 底部按钮 */
.panel-footer {
  text-align: center;
  padding-top: 8px;
}

/* 响应式适配 */
@media (max-width: 768px) {
  .chart-wrapper {
    flex-direction: column;
  }

  .radar-chart {
    flex: 0 0 280px;
    width: 100%;
  }
}
</style>
