<script setup lang="ts">
/**
 * 进度管理标签页
 * 项目进度跟踪页面
 */
import { computed, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, NProgress, NTag, useMessage } from 'naive-ui';
import {
  CalendarOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  TimeOutline as ClockOutline,
  FlagOutline,
  PeopleOutline,
  TimeOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';

const message = useMessage();

// ============== Mock 数据 ==============

/** 进度总览数据 */
const progressOverview = ref({
  totalProgress: 33.33,
  planStartDate: '2024-06-11',
  planEndDate: '2025-01-13',
  actualStartDate: '2024-06-15',
  predictEndDate: '2025-01-20',
  totalDays: 220,
  usedDays: 80,
  remainingDays: 140
});

/** 进度趋势图数据 - 近12周 */
const trendData = ref([
  { week: '第1周', plan: 5, actual: 3 },
  { week: '第2周', plan: 10, actual: 8 },
  { week: '第3周', plan: 15, actual: 12 },
  { week: '第4周', plan: 20, actual: 18 },
  { week: '第5周', plan: 25, actual: 22 },
  { week: '第6周', plan: 30, actual: 28 },
  { week: '第7周', plan: 35, actual: 32 },
  { week: '第8周', plan: 40, actual: 35 },
  { week: '第9周', plan: 45, actual: 38 },
  { week: '第10周', plan: 50, actual: 40 },
  { week: '第11周', plan: 55, actual: 42 },
  { week: '第12周', plan: 60, actual: 33.33 }
]);

/** 阶段进度数据 */
const stageProgressList = ref([
  { id: 1, name: '项目启动', planProgress: 100, actualProgress: 100, variance: 0 },
  { id: 2, name: '需求调研', planProgress: 100, actualProgress: 95, variance: -5 },
  { id: 3, name: '设计阶段', planProgress: 60, actualProgress: 50, variance: -10 },
  { id: 4, name: '开发阶段', planProgress: 30, actualProgress: 20, variance: -10 },
  { id: 5, name: '测试阶段', planProgress: 10, actualProgress: 0, variance: -10 },
  { id: 6, name: '上线验收', planProgress: 0, actualProgress: 0, variance: 0 }
]);

/** 里程碑数据 */
const milestoneList = ref([
  { id: 1, name: '项目启动会', planDate: '2024-06-15', actualDate: '2024-06-15', status: '已完成', rate: 100 },
  { id: 2, name: '需求评审通过', planDate: '2024-07-20', actualDate: '2024-07-22', status: '已完成', rate: 100 },
  { id: 3, name: '设计方案确认', planDate: '2024-08-30', actualDate: '-', status: '进行中', rate: 75 },
  { id: 4, name: '核心功能开发完成', planDate: '2024-10-31', actualDate: '-', status: '未开始', rate: 0 },
  { id: 5, name: '系统测试完成', planDate: '2024-12-15', actualDate: '-', status: '未开始', rate: 0 },
  { id: 6, name: '项目上线验收', planDate: '2025-01-13', actualDate: '-', status: '未开始', rate: 0 }
]);

/** 延期任务预警数据 */
const delayedTasks = ref([
  { id: 1, name: '数据库设计文档', assignee: '技术部负责人', planDate: '2024-08-15', delayDays: 5, status: '延期' },
  { id: 2, name: '接口规范评审', assignee: '超级用户', planDate: '2024-08-20', delayDays: 3, status: '延期' },
  { id: 3, name: 'UI设计稿交付', assignee: '吴佳怡', planDate: '2024-08-25', delayDays: 2, status: '预警' },
  { id: 4, name: '核心模块开发', assignee: '马三术', planDate: '2024-09-01', delayDays: 1, status: '预警' },
  { id: 5, name: '测试用例编写', assignee: '卜祥辉', planDate: '2024-09-10', delayDays: 0, status: '正常' }
]);

// ============== 计算属性 ==============

/** 工期进度百分比 */
const scheduleProgress = computed(() => {
  const overview = progressOverview.value;
  return Math.round((overview.usedDays / overview.totalDays) * 100);
});

/** 折线图最大Y值 */
const chartMaxY = 100;

/** 计算折线图点位置 */
function getPointPosition(value: number, index: number, total: number): { x: string; y: string } {
  const x = `${(index / (total - 1)) * 100}%`;
  const y = `${100 - (value / chartMaxY) * 100}%`;
  return { x, y };
}

/** 生成折线路径 */
function generatePath(data: number[]): string {
  const width = 100;
  const height = 100;
  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - (value / chartMaxY) * height;
    return `${x},${y}`;
  });
  return `M ${points.join(' L ')}`;
}

const planPath = computed(() => generatePath(trendData.value.map(d => d.plan)));
const actualPath = computed(() => generatePath(trendData.value.map(d => d.actual)));

/** 状态标签类型映射 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  已完成: 'success',
  进行中: 'info',
  未开始: 'default',
  延期: 'error',
  预警: 'warning',
  正常: 'success'
};

/** 偏差颜色 */
function getVarianceColor(variance: number): string {
  if (variance > 0) return '#52c41a';
  if (variance < 0) return '#f5222d';
  return '#6b7280';
}

/** 格式化偏差 */
function formatVariance(variance: number): string {
  if (variance > 0) return `+${variance}%`;
  return `${variance}%`;
}

// ============== 方法 ==============

function viewTaskDetail(name: string) {
  message.info(`查看任务详情：${name}`);
}

function viewMilestoneDetail(name: string) {
  message.info(`查看里程碑：${name}`);
}
</script>

<template>
  <div class="progress-tab">
    <!-- 顶部进度总览卡片 -->
    <NCard class="overview-card" size="small">
      <div class="overview-content">
        <!-- 左侧：整体进度 -->
        <div class="overview-left">
          <div class="overview-title">整体进度</div>
          <div class="progress-main">
            <span class="progress-number">{{ progressOverview.totalProgress }}</span>
            <span class="progress-percent">%</span>
          </div>
          <div class="progress-bar-wrap">
            <NProgress
              :percentage="progressOverview.totalProgress"
              :show-indicator="false"
              height="10"
              color="#1890ff"
              rail-color="#e6f4ff"
            />
          </div>
          <div class="progress-sub">
            <span>工期进度 {{ scheduleProgress }}%</span>
            <span>·</span>
            <span>已用 {{ progressOverview.usedDays }} 天</span>
          </div>
        </div>

        <!-- 中间：日期信息 -->
        <div class="overview-center">
          <div class="date-row">
            <div class="date-item">
              <div class="date-label">
                <NIcon :size="14" :component="CalendarOutline" aria-hidden="true" />
                计划开始
              </div>
              <div class="date-value">{{ progressOverview.planStartDate }}</div>
            </div>
            <div class="date-arrow">
              <NIcon :size="16" :component="ChevronForwardOutline" aria-hidden="true" />
            </div>
            <div class="date-item">
              <div class="date-label">
                <NIcon :size="14" :component="CalendarOutline" aria-hidden="true" />
                计划结束
              </div>
              <div class="date-value">{{ progressOverview.planEndDate }}</div>
            </div>
          </div>
          <div class="date-row">
            <div class="date-item">
              <div class="date-label actual">
                <NIcon :size="14" :component="FlagOutline" aria-hidden="true" />
                实际开始
              </div>
              <div class="date-value">{{ progressOverview.actualStartDate }}</div>
            </div>
            <div class="date-arrow">
              <NIcon :size="16" :component="ChevronForwardOutline" aria-hidden="true" />
            </div>
            <div class="date-item">
              <div class="date-label predict">
                <NIcon :size="14" :component="TrendingUpOutline" aria-hidden="true" />
                预测结束
              </div>
              <div class="date-value warn">{{ progressOverview.predictEndDate }}</div>
            </div>
          </div>
        </div>

        <!-- 右侧：工期统计 -->
        <div class="overview-right">
          <div class="duration-card">
            <div class="duration-item">
              <div class="duration-icon" style="background: #e6f4ff; color: #1890ff">
                <NIcon :size="18" :component="TimeOutline" aria-hidden="true" />
              </div>
              <div class="duration-info">
                <div class="duration-value">{{ progressOverview.totalDays }}</div>
                <div class="duration-label">总工期(天)</div>
              </div>
            </div>
            <div class="duration-item">
              <div class="duration-icon" style="background: #f6ffed; color: #52c41a">
                <NIcon :size="18" :component="CheckmarkCircleOutline" aria-hidden="true" />
              </div>
              <div class="duration-info">
                <div class="duration-value" style="color: #52c41a">{{ progressOverview.usedDays }}</div>
                <div class="duration-label">已用天数</div>
              </div>
            </div>
            <div class="duration-item">
              <div class="duration-icon" style="background: #fff7e6; color: #faad14">
                <NIcon :size="18" :component="ClockOutline" aria-hidden="true" />
              </div>
              <div class="duration-info">
                <div class="duration-value" style="color: #faad14">{{ progressOverview.remainingDays }}</div>
                <div class="duration-label">剩余天数</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 中部两列布局 -->
    <NGrid :cols="2" :x-gap="12" class="content-grid">
      <!-- 左侧：进度趋势图 -->
      <NGi>
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">进度趋势</span>
              <div class="chart-legend">
                <span class="legend-item">
                  <span class="legend-dot" style="background: #1890ff"></span>
                  计划进度
                </span>
                <span class="legend-item">
                  <span class="legend-dot" style="background: #52c41a"></span>
                  实际进度
                </span>
              </div>
            </div>
          </template>
          <div class="trend-chart">
            <!-- Y轴刻度 -->
            <div class="y-axis">
              <span v-for="tick in [100, 75, 50, 25, 0]" :key="tick" class="y-tick">{{ tick }}%</span>
            </div>
            <!-- 图表区域 -->
            <div class="chart-area">
              <!-- 网格线 -->
              <div class="grid-lines">
                <div v-for="i in 5" :key="i" class="grid-line"></div>
              </div>
              <!-- SVG折线图 -->
              <svg class="chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                <!-- 计划进度线 -->
                <path
                  :d="planPath"
                  fill="none"
                  stroke="#1890ff"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  vector-effect="non-scaling-stroke"
                />
                <!-- 实际进度线 -->
                <path
                  :d="actualPath"
                  fill="none"
                  stroke="#52c41a"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  vector-effect="non-scaling-stroke"
                />
                <!-- 计划进度点 -->
                <circle
                  v-for="(item, index) in trendData"
                  :key="'plan-' + index"
                  :cx="(index / (trendData.length - 1)) * 100"
                  :cy="100 - (item.plan / chartMaxY) * 100"
                  r="2"
                  fill="#1890ff"
                />
                <!-- 实际进度点 -->
                <circle
                  v-for="(item, index) in trendData"
                  :key="'actual-' + index"
                  :cx="(index / (trendData.length - 1)) * 100"
                  :cy="100 - (item.actual / chartMaxY) * 100"
                  r="2"
                  fill="#52c41a"
                />
              </svg>
              <!-- X轴刻度 -->
              <div class="x-axis">
                <span
                  v-for="(item, index) in trendData"
                  :key="index"
                  class="x-tick"
                  :style="{ left: `${(index / (trendData.length - 1)) * 100}%` }"
                >
                  {{ item.week }}
                </span>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 延期任务预警 -->
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">延期任务预警</span>
              <NTag size="small" type="warning" round>
                {{ delayedTasks.filter(t => t.status === '延期').length }} 项延期
              </NTag>
            </div>
          </template>
          <div class="delayed-list">
            <div
              v-for="task in delayedTasks"
              :key="task.id"
              class="delayed-item"
              role="button"
              tabindex="0"
              @click="viewTaskDetail(task.name)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="task-status-indicator" :class="task.status.toLowerCase()"></div>
              <div class="task-info">
                <div class="task-name">{{ task.name }}</div>
                <div class="task-meta">
                  <span class="task-assignee">
                    <NIcon :size="12" :component="PeopleOutline" aria-hidden="true" />
                    {{ task.assignee }}
                  </span>
                  <span class="task-date">
                    <NIcon :size="12" :component="CalendarOutline" aria-hidden="true" />
                    {{ task.planDate }}
                  </span>
                </div>
              </div>
              <div class="task-right">
                <div v-if="task.delayDays > 0" class="delay-days" :class="{ warning: task.status === '预警' }">
                  延期 {{ task.delayDays }} 天
                </div>
                <NTag :type="statusTagType[task.status]" size="small" round>
                  {{ task.status }}
                </NTag>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧：阶段进度 + 里程碑 -->
      <NGi>
        <!-- 阶段进度 -->
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">阶段进度</span>
            </div>
          </template>
          <div class="stage-list">
            <div v-for="stage in stageProgressList" :key="stage.id" class="stage-item">
              <div class="stage-header">
                <span class="stage-name">{{ stage.name }}</span>
                <span class="stage-variance" :style="{ color: getVarianceColor(stage.variance) }">
                  {{ formatVariance(stage.variance) }}
                </span>
              </div>
              <div class="stage-bars">
                <div class="bar-row">
                  <span class="bar-label">计划</span>
                  <div class="bar-track">
                    <div class="bar-fill plan" :style="{ width: `${stage.planProgress}%` }"></div>
                  </div>
                  <span class="bar-value">{{ stage.planProgress }}%</span>
                </div>
                <div class="bar-row">
                  <span class="bar-label">实际</span>
                  <div class="bar-track">
                    <div class="bar-fill actual" :style="{ width: `${stage.actualProgress}%` }"></div>
                  </div>
                  <span class="bar-value">{{ stage.actualProgress }}%</span>
                </div>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 里程碑列表 -->
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">里程碑</span>
              <NButton quaternary size="tiny" type="primary">查看全部</NButton>
            </div>
          </template>
          <div class="milestone-list">
            <div v-for="(milestone, index) in milestoneList" :key="milestone.id" class="milestone-item">
              <div class="milestone-dot" :class="milestone.status.toLowerCase()"></div>
              <div v-if="index < milestoneList.length - 1" class="milestone-line"></div>
              <div class="milestone-content">
                <div class="milestone-header">
                  <span
                    class="milestone-name"
                    role="button"
                    tabindex="0"
                    @click="viewMilestoneDetail(milestone.name)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ milestone.name }}
                  </span>
                  <NTag :type="statusTagType[milestone.status]" size="small" round>
                    {{ milestone.status }}
                  </NTag>
                </div>
                <div class="milestone-dates">
                  <span class="date-pair">
                    <span class="date-label-text">计划：</span>
                    <span>{{ milestone.planDate }}</span>
                  </span>
                  <span class="date-pair">
                    <span class="date-label-text">实际：</span>
                    <span>{{ milestone.actualDate }}</span>
                  </span>
                </div>
                <div class="milestone-progress">
                  <div class="progress-bar-mini">
                    <div
                      class="progress-fill"
                      :style="{
                        width: `${milestone.rate}%`,
                        background: milestone.rate === 100 ? '#52c41a' : '#1890ff'
                      }"
                    ></div>
                  </div>
                  <span class="progress-text">{{ milestone.rate }}%</span>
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
.progress-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 进度总览卡片 */
.overview-card {
  border-radius: 8px;
  background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
  color: #fff;
}

.overview-card :deep(.n-card-header) {
  display: none;
}

.overview-card :deep(.n-card__content) {
  padding-top: 16px;
  padding-bottom: 16px;
}

.overview-content {
  display: flex;
  align-items: center;
  gap: 24px;
}

.overview-left {
  flex: 0 0 240px;
  border-right: 1px solid rgba(255, 255, 255, 0.2);
  padding-right: 24px;
}

.overview-title {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: 8px;
}

.progress-main {
  display: flex;
  align-items: baseline;
  margin-bottom: 8px;
}

.progress-number {
  font-size: 42px;
  font-weight: 700;
  line-height: 1;
  color: #fff;
}

.progress-percent {
  font-size: 20px;
  color: rgba(255, 255, 255, 0.8);
  margin-left: 2px;
}

.progress-bar-wrap {
  margin-bottom: 8px;
}

.progress-bar-wrap :deep(.n-progress-rail) {
  background-color: rgba(255, 255, 255, 0.2);
}

.progress-sub {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  display: flex;
  gap: 8px;
}

.overview-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.date-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.date-item {
  flex: 1;
}

.date-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 4px;
}

.date-label.actual {
  color: #95de64;
}

.date-label.predict {
  color: #ffd666;
}

.date-value {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.date-value.warn {
  color: #ffd666;
}

.date-arrow {
  color: rgba(255, 255, 255, 0.5);
}

.overview-right {
  flex: 0 0 300px;
  border-left: 1px solid rgba(255, 255, 255, 0.2);
  padding-left: 24px;
}

.duration-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.duration-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.duration-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.duration-info {
  flex: 1;
}

.duration-value {
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  line-height: 1.2;
}

.duration-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

/* 内容网格 */
.content-grid {
  margin-top: 0;
}

.section-card {
  border-radius: 8px;
  margin-bottom: 12px;
}

.section-card:last-child {
  margin-bottom: 0;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

/* 进度趋势图 */
.trend-chart {
  display: flex;
  height: 260px;
  padding: 10px 0;
}

.y-axis {
  width: 40px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding-right: 8px;
  font-size: 11px;
  color: var(--text-3);
  text-align: right;
}

.y-tick {
  line-height: 1;
}

.chart-area {
  flex: 1;
  position: relative;
}

.grid-lines {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.grid-line {
  height: 1px;
  background: var(--fill-3);
}

.chart-svg {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: calc(100% - 24px);
}

.x-axis {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 20px;
  font-size: 11px;
  color: var(--text-3);
}

.x-tick {
  position: absolute;
  transform: translateX(-50%);
  white-space: nowrap;
}

.chart-legend {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-2);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

/* 阶段进度 */
.stage-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.stage-item {
  padding: 0 2px;
}

.stage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.stage-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
}

.stage-variance {
  font-size: 12px;
  font-weight: 600;
}

.stage-bars {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bar-label {
  font-size: 11px;
  color: var(--text-3);
  width: 28px;
  flex-shrink: 0;
}

.bar-track {
  flex: 1;
  height: 6px;
  background: var(--hover-bg-color);
  border-radius: 3px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.bar-fill.plan {
  background: rgb(var(--primary-color));
  opacity: 0.5;
}

.bar-fill.actual {
  background: #52c41a;
}

.bar-value {
  font-size: 11px;
  color: var(--text-2);
  width: 36px;
  text-align: right;
  flex-shrink: 0;
}

/* 里程碑列表 */
.milestone-list {
  position: relative;
  padding-left: 16px;
}

.milestone-item {
  position: relative;
  padding-bottom: 16px;
}

.milestone-item:last-child {
  padding-bottom: 0;
}

.milestone-dot {
  position: absolute;
  left: -16px;
  top: 4px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px #e5e7eb;
  z-index: 1;
}

.milestone-dot.已完成 {
  background: #52c41a;
  box-shadow: 0 0 0 1px #52c41a;
}

.milestone-dot.进行中 {
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 1px #1890ff;
}

.milestone-dot.未开始 {
  background: #d1d5db;
  box-shadow: 0 0 0 1px #d1d5db;
}

.milestone-line {
  position: absolute;
  left: -11px;
  top: 16px;
  bottom: 0;
  width: 2px;
  background: var(--fill-3);
}

.milestone-content {
  padding-left: 8px;
}

.milestone-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.milestone-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  cursor: pointer;
  transition: color 0.2s;
}

.milestone-name:hover {
  color: rgb(var(--primary-color));
}

.milestone-dates {
  display: flex;
  gap: 16px;
  font-size: 11px;
  color: var(--text-3);
  margin-bottom: 6px;
}

.date-pair {
  display: flex;
  align-items: center;
  gap: 2px;
}

.date-label-text {
  color: var(--text-2);
}

.milestone-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar-mini {
  flex: 1;
  height: 4px;
  background: var(--fill-3);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 11px;
  color: var(--text-2);
  min-width: 32px;
  text-align: right;
}

/* 延期任务预警 */
.delayed-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.delayed-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--hover-bg-color);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.delayed-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.task-status-indicator {
  width: 4px;
  height: 36px;
  border-radius: 2px;
  flex-shrink: 0;
}

.task-status-indicator.延期 {
  background: #f5222d;
}

.task-status-indicator.预警 {
  background: #faad14;
}

.task-status-indicator.正常 {
  background: #52c41a;
}

.task-info {
  flex: 1;
  min-width: 0;
}

.task-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-meta {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: var(--text-3);
}

.task-assignee,
.task-date {
  display: flex;
  align-items: center;
  gap: 4px;
}

.task-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
}

.delay-days {
  font-size: 12px;
  font-weight: 600;
  color: #f5222d;
}

.delay-days.warning {
  color: #faad14;
}
</style>
