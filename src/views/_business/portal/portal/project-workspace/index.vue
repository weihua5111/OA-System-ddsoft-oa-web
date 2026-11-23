<script setup lang="ts">
/**
 * 项目工作台页面
 * 展示项目统计数据、图表和任务列表
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NIcon, NProgress, NStatistic, NTag, useMessage } from 'naive-ui';
import {
  CheckmarkCircleOutline,
  DocumentTextOutline,
  EllipsisHorizontalOutline,
  FolderOutline,
  TimeOutline
} from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

// 工作台统计数据卡片
interface StatCard {
  key: string;
  title: string;
  icon: string;
  total: number;
  sub: string;
  trend: 'up' | 'down' | 'none';
  trendText: string;
  color: string;
  bg: string;
}

const statCards = ref<StatCard[]>([
  {
    key: 'all',
    title: '全部项目',
    icon: 'folder',
    total: 64,
    sub: '公司:32  研发:16  自研:16',
    trend: 'up',
    trendText: '较上周 ↑3%',
    color: '#40A9FF',
    bg: 'linear-gradient(180deg, #E6F7FF, #F5FBFF)'
  },
  {
    key: 'pending',
    title: '待审核项目',
    icon: 'document',
    total: 32,
    sub: '审核中:32',
    trend: 'up',
    trendText: '较上周 ↑1%',
    color: '#FFA940',
    bg: 'linear-gradient(180deg, #FFF7E6, #FFFDF5)'
  },
  {
    key: 'delayed',
    title: '已超期项目',
    icon: 'time',
    total: 14,
    sub: '较上周减少 25%',
    trend: 'down',
    trendText: '↓25%',
    color: '#FF7875',
    bg: 'linear-gradient(180deg, #FFF1F0, #FFF8F7)'
  },
  {
    key: 'completed',
    title: '已完成项目',
    icon: 'checkmark',
    total: 29,
    sub: '较上周 ↑12%',
    trend: 'up',
    trendText: '↑12%',
    color: '#36CFC9',
    bg: 'linear-gradient(180deg, #E6FFFB, #F5FFFE)'
  },
  {
    key: 'doneTasks',
    title: '已关闭任务',
    icon: 'checkmark-circle',
    total: 128,
    sub: '较上周 ↑14%',
    trend: 'up',
    trendText: '↑14%',
    color: '#FF9C6E',
    bg: 'linear-gradient(180deg, #FFF2E8, #FFF9F3)'
  },
  {
    key: 'verify',
    title: '待验收任务',
    icon: 'ellipsis',
    total: 35,
    sub: '项目内:23  项目外:12',
    trend: 'none',
    trendText: '',
    color: '#69C0FF',
    bg: 'linear-gradient(180deg, #E6F7FF, #F5FBFF)'
  }
]);

// 快捷功能
interface QuickItem {
  key: string;
  name: string;
  desc: string;
}

const quicks = ref<QuickItem[]>([
  { key: 'createProject', name: '创建项目', desc: 'CREATE PROJECT' },
  { key: 'createTask', name: '创建任务', desc: 'CREATE TASK' },
  { key: 'doc', name: '文档管理', desc: 'DOCUMENTATION' },
  { key: 'log', name: '工作日志', desc: 'WORK LOG' }
]);

// 公告通知
interface NoticeItem {
  id: number;
  tag: string;
  tagType: 'success' | 'info' | 'warning' | 'error';
  text: string;
  time: string;
}

const notices = ref<NoticeItem[]>([
  { id: 1, tag: '公告', tagType: 'success', text: '新版项目仪表盘试运行通知', time: '2026-04-07 14:36' },
  { id: 2, tag: '消息', tagType: 'info', text: '凤凰架构项目阶段复盘会议安排', time: '2026-04-07 13:20' },
  { id: 3, tag: '公告', tagType: 'warning', text: '2020项管规范修订说明', time: '2026-04-07 11:20' },
  { id: 4, tag: '消息', tagType: 'info', text: '接口自动化平台试运行', time: '2026-04-07 09:08' }
]);

// 任务列表
interface TaskItem {
  id: string;
  name: string;
  project: string;
  start: string;
  end: string;
  progress: number;
}

const tasks = ref<TaskItem[]>([
  { id: '1', name: '代码静态审计', project: '漫卷公园测试项目', start: '2026-04-07', end: '2026-04-07', progress: 100 },
  {
    id: '2',
    name: '接口功能回归',
    project: '自然保护园区测试项目',
    start: '2026-04-07',
    end: '2026-04-07',
    progress: 86
  },
  { id: '3', name: '性能压测', project: '凤凰线上应用项目', start: '2026-04-07', end: '2026-04-07', progress: 61 },
  { id: '4', name: 'bug修复', project: '企业官网重构项目', start: '2026-04-07', end: '2026-04-07', progress: 28 }
]);

// 任务列表列配置
const taskColumns = [
  { title: '任务名称', key: 'name', width: 150 },
  { title: '项目名称', key: 'project', width: 180 },
  { title: '预计开始', key: 'start', width: 100 },
  { title: '预计结束', key: 'end', width: 100 },
  { title: '进度', key: 'progress', width: 120 }
];

const message = useMessage();

// 跳转到项目列表
function openProjectList() {
  window.open('/portal/project-list', '_blank');
}

// 处理快捷功能点击
function onQuick(q: QuickItem) {
  if (q.key === 'createProject') {
    message.info('打开创建项目对话框');
  }
}

// 查看任务详情
function viewTask(task: TaskItem) {
  message.info(`查看任务: ${task.name}`);
}

// 获取趋势图标样式
function getTrendClass(trend: string) {
  return trend === 'up' ? 'trend-up' : trend === 'down' ? 'trend-down' : '';
}

// 获取图标组件
function getIcon(icon: string) {
  switch (icon) {
    case 'folder':
      return FolderOutline;
    case 'document':
      return DocumentTextOutline;
    case 'time':
      return TimeOutline;
    case 'checkmark':
      return CheckmarkCircleOutline;
    case 'checkmark-circle':
      return CheckmarkCircleOutline;
    case 'ellipsis':
      return EllipsisHorizontalOutline;
    default:
      return FolderOutline;
  }
}
</script>

<template>
  <div class="project-workspace">
    <!-- 统计卡片行 -->
    <div class="stats-cards">
      <NGrid :cols="6" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
        <NGi v-for="card in statCards" :key="card.key" span="0:12,24:12,48:12,72:12,96:12,120:12">
          <NCard class="stat-card" @click="openProjectList">
            <div class="stat-top">
              <div class="stat-title">{{ card.title }}</div>
              <div class="stat-icon-wrap" :style="{ background: card.bg }">
                <NIcon :component="getIcon(card.icon)" :size="28" :color="card.color" aria-hidden="true" />
              </div>
            </div>
            <div class="stat-number-row">
              <span class="stat-number">{{ card.total }}</span>
            </div>
            <div class="stat-footer">
              <div class="stat-sub">{{ card.sub }}</div>
              <div v-if="card.trendText" class="stat-trend" :class="getTrendClass(card.trend)">
                <span>{{ card.trendText }}</span>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </div>

    <!-- 统计数据和快捷功能 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="second-row">
      <!-- 统计数据卡片 -->
      <NGi span="2">
        <NCard title="统计数据">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <div class="chart-placeholder">
                <div class="chart-title">任务状态</div>
                <div class="chart-content">
                  <NProgress
                    type="multiple-circle"
                    :value="30"
                    :stroke-width="10"
                    :circle-gap="4"
                    :stroke-color="['#5B8FF9', '#5AD8A6', '#65789B']"
                  >
                    <div class="chart-center">
                      <span class="chart-value">100</span>
                      <span class="chart-label">任务数</span>
                    </div>
                  </NProgress>
                  <div class="chart-legend">
                    <div class="legend-item">
                      <span class="dot" style="background: #5b8ff9"></span>
                      已完成 30
                    </div>
                    <div class="legend-item">
                      <span class="dot" style="background: #5ad8a6"></span>
                      进行中 50
                    </div>
                    <div class="legend-item">
                      <span class="dot" style="background: #65789b"></span>
                      已延期 20
                    </div>
                  </div>
                </div>
              </div>
            </NGi>
            <NGi>
              <div class="chart-placeholder">
                <div class="chart-title">近期任务</div>
                <div class="chart-content bar-chart">
                  <div class="bar-item">
                    <div class="bar" style="height: 72px; background: #5b8ff9"><span>9</span></div>
                    <span class="bar-label">测试</span>
                  </div>
                  <div class="bar-item">
                    <div class="bar" style="height: 64px; background: #5b8ff9"><span>8</span></div>
                    <span class="bar-label">需求</span>
                  </div>
                  <div class="bar-item">
                    <div class="bar" style="height: 40px; background: #5b8ff9"><span>5</span></div>
                    <span class="bar-label">研发</span>
                  </div>
                  <div class="bar-item">
                    <div class="bar" style="height: 16px; background: #5b8ff9"><span>2</span></div>
                    <span class="bar-label">修复</span>
                  </div>
                  <div class="bar-item">
                    <div class="bar" style="height: 24px; background: #5b8ff9"><span>3</span></div>
                    <span class="bar-label">其他</span>
                  </div>
                </div>
              </div>
            </NGi>
          </NGrid>
        </NCard>
      </NGi>

      <!-- 快捷功能 -->
      <NGi span="1">
        <NCard title="快捷功能">
          <div class="quick-grid">
            <div
              v-for="q in quicks"
              :key="q.key"
              class="quick-item"
              role="button"
              tabindex="0"
              @click="onQuick(q)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="quick-name">{{ q.name }}</div>
              <div class="quick-desc">{{ q.desc }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 公告通知、任务类型、任务列表 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="third-row">
      <!-- 公告通知 -->
      <NGi span="1">
        <NCard title="公告通知">
          <template #header-extra>
            <NButton text type="primary" size="small">查看更多</NButton>
          </template>
          <div class="notice-list">
            <div v-for="n in notices" :key="n.id" class="notice-item">
              <NTag :type="n.tagType" size="small">{{ n.tag }}</NTag>
              <span class="notice-text">{{ n.text }}</span>
              <span class="notice-time">{{ n.time }}</span>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 任务类型雷达图 -->
      <NGi span="1">
        <NCard title="任务类型">
          <div class="radar-placeholder">
            <div class="chart-title">任务分布</div>
            <div class="radar-chart">
              <div class="radar-center">
                <span class="radar-value">80</span>
              </div>
              <div class="radar-labels">
                <span>测试任务</span>
                <span>需求设计</span>
                <span>研发任务</span>
                <span>bug修复</span>
                <span>其他任务</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 任务列表 -->
      <NGi span="1">
        <NCard title="任务列表">
          <template #header-extra>
            <NButton text type="primary" size="small">查看全部</NButton>
          </template>
          <NDataTable
            :columns="taskColumns"
            :data="tasks"
            size="small"
            :bordered="false"
            :row-key="(row: TaskItem) => row.id"
            @row-click="viewTask"
          >
            <template #progress="{ row }">
              <NProgress
                type="line"
                :percentage="row.progress"
                :stroke-width="10"
                :show-text="false"
                status="success"
              />
            </template>
          </NDataTable>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.project-workspace {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: calc(100vh - 120px);
}

.stats-cards {
  margin-bottom: 0;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.stat-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.stat-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-icon-wrap {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.stat-number-row {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.stat-number {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.stat-sub {
  color: var(--text-3);
  font-size: 12px;
}

.stat-trend {
  font-size: 12px;
}

.trend-up {
  color: #67c23a;
}

.trend-down {
  color: #f56c6c;
}

.second-row,
.third-row {
  margin-top: 0;
}

.chart-placeholder,
.radar-placeholder {
  padding: 16px;
}

.chart-title,
.radar-placeholder .chart-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 16px;
  color: var(--text-1);
}

.chart-content {
  display: flex;
  align-items: center;
  gap: 24px;
}

.chart-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.chart-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.chart-label {
  font-size: 12px;
  color: var(--text-3);
}

.chart-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.bar-chart {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  height: 120px;
}

.bar-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.bar {
  width: 32px;
  border-radius: 4px 4px 0 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 4px;
  min-height: 16px;
}

.bar span {
  font-size: 12px;
  color: #fff;
  font-weight: 600;
}

.bar-label {
  font-size: 11px;
  color: var(--text-3);
}

.quick-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.quick-item {
  background: #f7f9fc;
  border: 1px dashed var(--line-color);
  border-radius: 6px;
  padding: 16px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.quick-item:hover {
  border-color: #c0c4cc;
  background: #f2f6fc;
}

.quick-name {
  font-weight: 600;
  margin-bottom: 4px;
  color: var(--text-1);
}

.quick-desc {
  color: var(--text-3);
  font-size: 12px;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.notice-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.notice-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.notice-text {
  flex: 1;
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-time {
  font-size: 11px;
  color: var(--text-3);
  flex-shrink: 0;
}

.radar-placeholder {
  height: 200px;
  display: flex;
  flex-direction: column;
}

.radar-chart {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  background: radial-gradient(circle, #f7f9fc 60%, #e4e7ed 100%);
  border-radius: 50%;
}

.radar-center {
  width: 80px;
  height: 80px;
  background: rgb(var(--container-bg-color));
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--line-color);
}

.radar-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.radar-labels {
  position: absolute;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 24px;
  font-size: 11px;
  color: var(--text-2);
}
</style>
