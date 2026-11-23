<script setup lang="ts">
/**
 * 项目统计BI页面
 * 源文件: 旧tr/src/views/project/bi/index.vue
 *
 * 功能说明：
 * 1. 事项数据统计（事项量、未完成、已完成、延期等）
 * 2. 项目统计环形图展示
 * 3. 项目年报柱状图展示
 *
 * API对接：
 * - 项目列表: /oa/project/list
 * - 项目统计: /oa/project/statistics
 * - BI统计: /bi/project/statistics
 * - 项目趋势: /bi/project/trend
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NSelect, NStatistic, useLoadingBar, useMessage } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';

// 引入API服务
import { fetchProjectBiStatistics, fetchProjectManagementList, fetchProjectTrend } from '../projectManagement/api';

const router = useRouter();
const message = useMessage();
const loadingBar = useLoadingBar();

/** 加载状态 */
const loading = ref(false);

/** 当前选中项目 */
const currentProject = ref('all');

/** 项目选项列表 */
const projectOptions = ref([{ label: '所有项目', value: 'all' }]);

/** 事项统计数据 */
interface SummaryData {
  total: number;
  uncompleted: number;
  completed: number;
  completedDelayed: number;
  todayNew: number;
  todayDeadline: number;
  todayCompleted: number;
  delayed: number;
}

const summaryData = ref<SummaryData>({
  total: 0,
  uncompleted: 0,
  completed: 0,
  completedDelayed: 0,
  todayNew: 0,
  todayDeadline: 0,
  todayCompleted: 0,
  delayed: 0
});

/** 环形图数据 */
const donutData = ref([
  { name: '待开始', value: 0, percent: 0.0, color: '#C0C4CC' },
  { name: '进行中', value: 0, percent: 0.0, color: '#409EFF' },
  { name: '已完成(延期)', value: 0, percent: 0.0, color: '#67C23A' },
  { name: '已完成(及时)', value: 0, percent: 0.0, color: '#18A058' },
  { name: '延期中', value: 0, percent: 0.0, color: '#E6A23C' }
]);

/** 年度数据 */
const annualData = ref({
  months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  data1: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  data2: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  data3: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
});

/** 项目选择变更 */
function handleProjectChange(value: string) {
  currentProject.value = value;
  loadSummaryData();
}

/** 打开项目列表 */
function openProjectList() {
  router.push('/project/list');
}

/** 刷新数据 */
async function handleRefresh() {
  loading.value = true;
  loadingBar.start();
  try {
    await Promise.all([loadProjectOptions(), loadSummaryData(), loadTrendData()]);
    message.success('刷新成功');
  } catch (error) {
    console.error('刷新失败:', error);
    message.error('刷新失败');
  } finally {
    loading.value = false;
    loadingBar.finish();
  }
}

/** 加载项目选项列表 */
async function loadProjectOptions() {
  try {
    const res = await fetchProjectManagementList({
      pageNo: 1,
      pageSize: 100
    });
    if (res?.code === 0 && res.data) {
      const pageData = res.data as any;
      const records = pageData.records || pageData;
      projectOptions.value = [
        { label: '所有项目', value: 'all' },
        ...records.map((item: any) => ({
          label: item.name || item.title || '未命名项目',
          value: item.id
        }))
      ];
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
  }
}

/** 获取统计数据 */
async function loadSummaryData() {
  try {
    const params: any = {};
    if (currentProject.value !== 'all') {
      params.projectId = currentProject.value;
    }

    const res = await fetchProjectBiStatistics(params);
    if (res?.code === 0 && res.data) {
      const data = res.data as any;
      const summary = data.summary || {};
      summaryData.value = {
        total: summary.total || 0,
        uncompleted: summary.uncompleted || 0,
        completed: summary.completed || 0,
        completedDelayed: summary.completedDelayed || summary.delayed || 0,
        todayNew: summary.todayNew || 0,
        todayDeadline: summary.todayDeadline || 0,
        todayCompleted: summary.todayCompleted || 0,
        delayed: summary.delayed || 0
      };

      // 更新环形图数据
      const donut = data.donut || [];
      if (donut.length > 0) {
        donutData.value = donut.map((item: any, index: number) => ({
          name: item.name || ['待开始', '进行中', '已完成(延期)', '已完成(及时)', '延期中'][index],
          value: item.value || 0,
          percent: item.percent || 0,
          color: item.color || ['#C0C4CC', '#409EFF', '#67C23A', '#18A058', '#E6A23C'][index]
        }));
      }
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/** 获取趋势数据 */
async function loadTrendData() {
  try {
    const params: any = { year: new Date().getFullYear() };
    if (currentProject.value !== 'all') {
      params.projectId = currentProject.value;
    }

    const res = await fetchProjectTrend(params);
    if (res?.code === 0 && res.data) {
      const data = res.data as any[];
      if (data.length > 0) {
        annualData.value = {
          months: data.map(item => item.month || ''),
          data1: data.map(item => item.data1 || 0),
          data2: data.map(item => item.data2 || 0),
          data3: data.map(item => item.data3 || 0)
        };
      }
    }
  } catch (error) {
    console.error('加载趋势数据失败:', error);
  }
}

onMounted(async () => {
  await Promise.all([loadProjectOptions(), loadSummaryData(), loadTrendData()]);
});

const formatPercent = (value?: number) => {
  return (value || 0).toFixed(1);
};
</script>

<template>
  <div class="project-bi-page">
    <!-- 第一行：事项数据统计 + 项目统计环形图 -->
    <NGrid :cols="24" :x-gap="16" :y-gap="16" class="data-summary-row">
      <!-- 事项数据统计 -->
      <NGi :span="16">
        <NCard :bordered="false" style="border-radius: 8px">
          <template #header>
            <div class="card-header">
              <span class="card-title">事项数据</span>
              <div class="card-actions">
                <NSelect
                  v-model:value="currentProject"
                  :options="projectOptions"
                  size="small"
                  placeholder="所有项目"
                  style="width: 180px"
                  @update:value="handleProjectChange"
                />
                <NButton size="small" @click="openProjectList">详情</NButton>
              </div>
            </div>
          </template>

          <NGrid :cols="8" :x-gap="12" :y-gap="12">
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

      <!-- 项目统计环形图 -->
      <NGi :span="8">
        <NCard :bordered="false" style="border-radius: 8px; height: 100%">
          <template #header>
            <span class="card-title">项目统计</span>
          </template>

          <div class="donut-chart-container">
            <div class="donut-center-text">{{ summaryData.total }}</div>
            <div class="donut-chart">
              <div v-for="(item, index) in donutData" :key="item.name" class="donut-legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-label">{{ item.name }}</span>
                <span class="legend-value">{{ formatPercent(item.percent) }}%</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 第二行：项目年报 -->
    <NGrid :cols="24" :x-gap="16" :y-gap="16" class="annual-report-row">
      <NGi :span="24">
        <NCard :bordered="false" style="border-radius: 8px">
          <template #header>
            <div class="card-header">
              <span class="card-title">项目年报</span>
              <NButton size="small" quaternary @click="handleRefresh">
                <template #icon>
                  <NIcon :component="RefreshOutline" aria-hidden="true" />
                </template>
                刷新
              </NButton>
            </div>
          </template>

          <div class="annual-chart">
            <div class="chart-legend">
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
            <div class="bar-chart-container">
              <div v-for="(month, index) in annualData.months" :key="month" class="bar-group">
                <div class="bar-wrapper">
                  <div
                    class="bar bar-1"
                    :style="{ height: `${annualData.data1[index] / 2.5}%` }"
                    :title="`进行中: ${annualData.data1[index]}`"
                  ></div>
                  <div
                    class="bar bar-2"
                    :style="{ height: `${annualData.data2[index] / 2.5}%` }"
                    :title="`已完成: ${annualData.data2[index]}`"
                  ></div>
                  <div
                    class="bar bar-3"
                    :style="{ height: `${annualData.data3[index] / 2.5}%` }"
                    :title="`已超时: ${annualData.data3[index]}`"
                  ></div>
                </div>
                <span class="bar-label">{{ month }}</span>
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
  padding: 20px;
  min-height: calc(100vh - 64px);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.card-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.data-summary-row {
  margin-bottom: 16px;
}

.annual-report-row {
  margin-bottom: 16px;
}

.summary-item {
  background: #f7f9fc;
  border-radius: 6px;
  padding: 16px;
  text-align: center;
  min-height: 80px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.summary-label {
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.summary-value {
  font-size: 24px;
  font-weight: 600;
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

.donut-chart-container {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.donut-center-text {
  position: absolute;
  top: 30%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 32px;
  font-weight: bold;
  color: var(--text-1);
  z-index: 1;
}

.donut-chart {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 40px;
}

.donut-legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-label {
  flex: 1;
  font-size: 13px;
  color: var(--text-2);
}

.legend-value {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.annual-chart {
  margin-top: 16px;
}

.chart-legend {
  display: flex;
  justify-content: center;
  gap: 24px;
  margin-bottom: 24px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.bar-chart-container {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  height: 300px;
  padding: 0 20px;
}

.bar-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
}

.bar-wrapper {
  display: flex;
  gap: 4px;
  align-items: flex-end;
  height: 260px;
  width: 100%;
  max-width: 50px;
}

.bar {
  flex: 1;
  border-radius: 4px 4px 0 0;
  cursor: pointer;
  transition: opacity 0.2s;
  min-height: 4px;
}

.bar:hover {
  opacity: 0.8;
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
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-2);
}

:deep(.n-card) {
  border-radius: 8px;
  border: 1px solid var(--line-color);
}
</style>
