<script setup lang="ts">
/**
 * 项目工作台 - 工作台首页
 * 源文件: 旧tr/src/views/project/workspace/index.vue
 *
 * 功能说明：
 * 1. 统计卡片展示（全部项目、待审核、已超期、已完成等）
 * 2. 饼图、柱状图、雷达图数据可视化
 * 3. 公告通知列表
 * 4. 任务列表展示
 * 5. 快捷功能入口
 *
 * API对接：
 * - 统计数据: /oa/project/statistics
 * - 项目列表: /oa/project/list
 * - 任务列表: /oa/task/page
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { h } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NList,
  NListItem,
  NProgress,
  NSkeleton,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useLoadingBar,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  BookOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  ConstructOutline,
  CreateOutline,
  DocumentTextOutline,
  EllipsisHorizontalOutline,
  FolderOutline,
  ListOutline,
  TimeOutline
} from '@vicons/ionicons5';

// 引入API服务
import { fetchTaskList } from '@/service/api/project';
import { fetchFlowStatistics } from '@/service/api/project';
import { fetchMeetingCount } from '@/service/api/project';

/** 导入h函数用于渲染 */
import { getLocale } from '@/utils/format';
import { fetchProjectManagementList, fetchProjectManagementStatistics } from '../projectManagement/api';

const router = useRouter();
const message = useMessage();
const loadingBar = useLoadingBar();

/** 加载状态 */
const loading = ref(false);

/** 统计数据卡片 */
interface StatCard {
  key: string;
  title: string;
  icon: typeof FolderOutline;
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
    icon: FolderOutline,
    total: 0,
    sub: '',
    trend: 'none',
    trendText: '',
    color: '#40A9FF',
    bg: 'linear-gradient(180deg, #E6F7FF, #F5FBFF)'
  },
  {
    key: 'pending',
    title: '待审核项目',
    icon: DocumentTextOutline,
    total: 0,
    sub: '',
    trend: 'none',
    trendText: '',
    color: '#FFA940',
    bg: 'linear-gradient(180deg, #FFF7E6, #FFFDF5)'
  },
  {
    key: 'delayed',
    title: '已超期项目',
    icon: TimeOutline,
    total: 0,
    sub: '',
    trend: 'none',
    trendText: '',
    color: '#FF7875',
    bg: 'linear-gradient(180deg, #FFF1F0, #FFF8F7)'
  },
  {
    key: 'completed',
    title: '已完成项目',
    icon: CheckmarkCircleOutline,
    total: 0,
    sub: '',
    trend: 'none',
    trendText: '',
    color: '#36CFC9',
    bg: 'linear-gradient(180deg, #E6FFFB, #F5FFFE)'
  },
  {
    key: 'doneTasks',
    title: '已关闭任务',
    icon: CheckmarkCircleOutline,
    total: 0,
    sub: '',
    trend: 'none',
    trendText: '',
    color: '#FF9C6E',
    bg: 'linear-gradient(180deg, #FFF2E8, #FFF9F3)'
  },
  {
    key: 'verify',
    title: '待验收任务',
    icon: DocumentTextOutline,
    total: 0,
    sub: '',
    trend: 'none',
    trendText: '',
    color: '#69C0FF',
    bg: 'linear-gradient(180deg, #E6F7FF, #F5FBFF)'
  }
]);

/** 快捷功能列表 */
interface QuickItem {
  key: string;
  name: string;
  desc: string;
  icon: typeof CreateOutline;
}

const quickItems = ref<QuickItem[]>([
  { key: 'createProject', name: '创建项目', desc: 'CREATE PROJECT', icon: CreateOutline },
  { key: 'createTask', name: '创建任务', desc: 'CREATE TASK', icon: ConstructOutline },
  { key: 'doc', name: '文档管理', desc: 'DOCUMENTATION', icon: BookOutline },
  { key: 'log', name: '工作日志', desc: 'WORK LOG', icon: ListOutline }
]);

/** 公告通知列表 */
interface NoticeItem {
  id: number;
  tag: string;
  tagType: 'success' | 'info' | 'warning' | 'primary';
  text: string;
  time: string;
}

const notices = ref<NoticeItem[]>([]);

/** 任务列表 */
interface TaskItem {
  id: number;
  name: string;
  project: string;
  start: string;
  end: string;
  progress: number;
}

const tasks = ref<TaskItem[]>([]);

/** 任务表格列定义 */
const taskColumns: DataTableColumns<TaskItem> = [
  { title: '任务名称', key: 'name', width: 150, ellipsis: { tooltip: true } },
  { title: '项目名称', key: 'project', width: 180, ellipsis: { tooltip: true } },
  { title: '预计开始', key: 'start', width: 110 },
  { title: '预计结束', key: 'end', width: 110 },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render(row) {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress,
        strokeWidth: 8,
        showIndicator: false
      });
    }
  }
];

/** 饼图数据 */
const pieData = ref({
  labels: ['已完成', '进行中', '已延期'],
  values: [0, 0, 0]
});

/** 柱状图数据 */
const barData = ref({
  labels: ['测试任务', '需求设计', '研发任务', '修复任务', '其他任务'],
  values: [0, 0, 0, 0, 0]
});

/** 获取状态标签类型 */
function getTagType(type: string): 'success' | 'info' | 'warning' | 'error' {
  const map: Record<string, 'success' | 'info' | 'warning' | 'error'> = {
    success: 'success',
    info: 'info',
    warning: 'warning',
    primary: 'info'
  };
  return map[type] || 'info';
}

/** 跳转到项目列表 */
function goToProjectList() {
  router.push('/project/list');
}

/** 快捷功能点击 */
function handleQuickClick(item: QuickItem) {
  if (item.key === 'createProject') {
    router.push('/project/list?action=create');
  } else if (item.key === 'createTask') {
    message.info('创建任务功能开发中');
  } else {
    message.info(`${item.name}功能开发中`);
  }
}

/** 刷新数据 */
async function handleRefresh() {
  loading.value = true;
  loadingBar.start();
  try {
    await Promise.all([loadStatistics(), loadProjectList(), loadTaskList(), loadNoticeList()]);
    message.success('刷新成功');
  } catch (error) {
    console.error('刷新失败:', error);
    message.error('刷新失败');
  } finally {
    loading.value = false;
    loadingBar.finish();
  }
}

/** 加载统计数据 */
async function loadStatistics() {
  try {
    const res = await fetchProjectManagementStatistics();
    if (res?.code === 0 && res.data) {
      const stats = res.data as any;
      statCards.value = [
        {
          key: 'all',
          title: '全部项目',
          icon: FolderOutline,
          total: stats.total || 0,
          sub: '',
          trend: 'none',
          trendText: '',
          color: '#40A9FF',
          bg: 'linear-gradient(180deg, #E6F7FF, #F5FBFF)'
        },
        {
          key: 'pending',
          title: '待审核项目',
          icon: DocumentTextOutline,
          total: stats.inReview || 0,
          sub: '',
          trend: 'none',
          trendText: '',
          color: '#FFA940',
          bg: 'linear-gradient(180deg, #FFF7E6, #FFFDF5)'
        },
        {
          key: 'delayed',
          title: '已超期项目',
          icon: TimeOutline,
          total: stats.delayed || 0,
          sub: '',
          trend: 'none',
          trendText: '',
          color: '#FF7875',
          bg: 'linear-gradient(180deg, #FFF1F0, #FFF8F7)'
        },
        {
          key: 'completed',
          title: '已完成项目',
          icon: CheckmarkCircleOutline,
          total: stats.completed || 0,
          sub: '',
          trend: 'none',
          trendText: '',
          color: '#36CFC9',
          bg: 'linear-gradient(180deg, #E6FFFB, #F5FFFE)'
        },
        {
          key: 'doneTasks',
          title: '已关闭任务',
          icon: CheckmarkCircleOutline,
          total: stats.doneTasks || 0,
          sub: '',
          trend: 'none',
          trendText: '',
          color: '#FF9C6E',
          bg: 'linear-gradient(180deg, #FFF2E8, #FFF9F3)'
        },
        {
          key: 'verify',
          title: '待验收任务',
          icon: DocumentTextOutline,
          total: stats.pendingVerify || 0,
          sub: '',
          trend: 'none',
          trendText: '',
          color: '#69C0FF',
          bg: 'linear-gradient(180deg, #E6F7FF, #F5FBFF)'
        }
      ];
      // 更新饼图数据
      const total = stats.total || 1;
      pieData.value = {
        labels: ['已完成', '进行中', '已延期'],
        values: [
          Math.round(((stats.completed || 0) / total) * 100),
          Math.round(((stats.inProgress || 0) / total) * 100),
          Math.round(((stats.delayed || 0) / total) * 100)
        ]
      };
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/** 加载项目列表 */
async function loadProjectList() {
  try {
    const res = await fetchProjectManagementList({
      pageNo: 1,
      pageSize: 10
    });
    if (res?.code === 0 && res.data) {
      const pageData = res.data as any;
      const records = pageData.records || pageData;
      notices.value = records.slice(0, 5).map((item: any, index: number) => ({
        id: index + 1,
        tag: '项目',
        tagType: (['success', 'info', 'warning', 'primary'] as const)[index % 4],
        text: item.name || item.title || '新项目',
        time: item.createTime || new Date().toLocaleDateString(getLocale())
      }));
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
  }
}

/** 加载任务列表 */
async function loadTaskList() {
  try {
    const res = await fetchTaskList({
      pageNo: 1,
      pageSize: 10
    });
    if (res?.code === 0 && res.data) {
      const pageData = res.data as any;
      const records = pageData.records || pageData;
      tasks.value = records.slice(0, 10).map((item: any) => ({
        id: item.id,
        name: item.taskName || item.title || '任务',
        project: item.projectName || '-',
        start: item.beginDate?.substring(0, 10) || '-',
        end: item.endDate?.substring(0, 10) || '-',
        progress: item.progress || 0
      }));
      // 更新柱状图数据
      const taskCount = { test: 0, design: 0, dev: 0, fix: 0, other: 0 };
      records.forEach((item: any) => {
        const type = item.taskType || 'other';
        if (type.includes('测试')) taskCount.test++;
        else if (type.includes('需求') || type.includes('设计')) taskCount.design++;
        else if (type.includes('研发') || type.includes('开发')) taskCount.dev++;
        else if (type.includes('修复') || type.includes('Bug')) taskCount.fix++;
        else taskCount.other++;
      });
      barData.value = {
        labels: ['测试任务', '需求设计', '研发任务', '修复任务', '其他任务'],
        values: [taskCount.test, taskCount.design, taskCount.dev, taskCount.fix, taskCount.other]
      };
    }
  } catch (error) {
    console.error('加载任务列表失败:', error);
  }
}

/** 加载通知列表 */
async function loadNoticeList() {
  // TODO: 调用通知API
  // notices.value = ...
}

onMounted(async () => {
  // 初始化工作台数据
  await handleRefresh();
});
</script>

<template>
  <div class="project-workspace">
    <!-- 统计卡片区域 -->
    <NGrid :cols="6" :x-gap="16" :y-gap="16" class="stat-cards-row">
      <NGi v-for="card in statCards" :key="card.key">
        <NCard class="stat-card" :content-style="{ padding: '16px' }" @click="goToProjectList">
          <div class="stat-top">
            <div class="stat-title">{{ card.title }}</div>
            <div class="stat-icon-wrap" :style="{ background: card.bg }">
              <NIcon :component="card.icon" :size="28" :style="{ color: card.color }" aria-hidden="true" />
            </div>
          </div>
          <div class="stat-number-row">
            <span class="stat-number">{{ card.total }}</span>
            <NIcon v-if="card.trend === 'up'" :component="ChevronForwardOutline" class="up-icon" aria-hidden="true" />
            <NIcon
              v-else-if="card.trend === 'down'"
              :component="ChevronForwardOutline"
              class="down-icon"
              aria-hidden="true"
            />
          </div>
          <div class="stat-footer">
            <div class="stat-sub">{{ card.sub }}</div>
            <div class="stat-trend">
              <span class="trend-text" :class="[card.trend]">{{ card.trendText }}</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 主内容区域 -->
    <NGrid :cols="24" :x-gap="16" :y-gap="16" class="main-content-row">
      <!-- 统计图表区域 -->
      <NGi :span="16">
        <NCard title="统计数据" :bordered="false" style="border-radius: 8px">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <div class="chart-container">
                <div class="chart-title">任务状态</div>
                <div class="pie-chart">
                  <div class="pie-legend">
                    <div v-for="(label, index) in pieData.labels" :key="label" class="legend-item">
                      <span class="legend-dot" :style="{ background: ['#5B8FF9', '#5AD8A6', '#65789B'][index] }"></span>
                      <span class="legend-label">{{ label }}</span>
                      <span class="legend-value">{{ pieData.values[index] }}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </NGi>
            <NGi>
              <div class="chart-container">
                <div class="chart-title">近期任务</div>
                <div class="bar-chart">
                  <div v-for="(label, index) in barData.labels" :key="label" class="bar-item">
                    <span class="bar-label">{{ label }}</span>
                    <div class="bar-fill-wrap">
                      <div
                        class="bar-fill"
                        :style="{ width: `${barData.values[index] * 10}%`, background: '#5B8FF9' }"
                      ></div>
                    </div>
                    <span class="bar-value">{{ barData.values[index] }}</span>
                  </div>
                </div>
              </div>
            </NGi>
          </NGrid>
        </NCard>
      </NGi>

      <!-- 快捷功能区域 -->
      <NGi :span="8">
        <NCard title="快捷功能" :bordered="false" style="border-radius: 8px; height: 100%">
          <div class="quick-grid">
            <div
              v-for="item in quickItems"
              :key="item.key"
              class="quick-item"
              role="button"
              tabindex="0"
              @click="handleQuickClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon :component="item.icon" :size="24" aria-hidden="true" />
              <span class="quick-name">{{ item.name }}</span>
              <span class="quick-desc">{{ item.desc }}</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 底部区域 -->
    <NGrid :cols="24" :x-gap="16" :y-gap="16" class="bottom-content-row">
      <!-- 公告通知 -->
      <NGi :span="6">
        <NCard title="公告通知" :bordered="false" style="border-radius: 8px">
          <NTimeline>
            <NTimelineItem v-for="notice in notices" :key="notice.id" type="success" :title="notice.text">
              <template #header>
                <NTag :type="getTagType(notice.tagType)" size="small">{{ notice.tag }}</NTag>
                <span class="notice-text">{{ notice.text }}</span>
              </template>
              <template #default>
                <span class="notice-time">{{ notice.time }}</span>
              </template>
            </NTimelineItem>
          </NTimeline>
        </NCard>
      </NGi>

      <!-- 任务列表 -->
      <NGi :span="18">
        <NCard title="任务列表" :bordered="false" style="border-radius: 8px">
          <template #header-extra>
            <NButton text type="primary" @click="router.push('/project/task')">查看全部</NButton>
          </template>
          <NDataTable :columns="taskColumns" :data="tasks" :pagination="false" size="small" :bordered="true" />
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.project-workspace {
  padding: 16px;
  min-height: 100%;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 8px;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.stat-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.stat-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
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
  line-height: 1;
}

.up-icon,
.down-icon {
  margin-left: 4px;
}

.up-icon {
  color: #67c23a;
  transform: rotate(-90deg);
}

.down-icon {
  color: #f56c6c;
  transform: rotate(90deg);
}

.stat-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stat-sub {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 150px;
}

.stat-trend {
  display: flex;
  align-items: center;
}

.trend-text {
  font-size: 12px;
}

.trend-text.up {
  color: #67c23a;
}

.trend-text.down {
  color: #f56c6c;
}

.main-content-row {
  margin-top: 16px;
}

.bottom-content-row {
  margin-top: 16px;
}

.chart-container {
  height: 100%;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 16px;
}

.pie-chart {
  display: flex;
  flex-direction: column;
}

.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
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

.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bar-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bar-label {
  width: 80px;
  font-size: 13px;
  color: var(--text-2);
  text-align: right;
}

.bar-fill-wrap {
  flex: 1;
  height: 20px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}

.bar-value {
  width: 30px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.quick-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.quick-item {
  background: #f7f9fc;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  padding: 16px;
  text-align: center;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.quick-item:hover {
  border-color: #c0c4cc;
  background: #f2f6fc;
  transform: translateY(-2px);
}

.quick-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1);
}

.quick-desc {
  font-size: 11px;
  color: var(--text-3);
}

.notice-text {
  margin-left: 8px;
  color: var(--text-2);
  font-size: 13px;
}

.notice-time {
  color: var(--text-3);
  font-size: 12px;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 28px;
  font-weight: 600;
}
</style>
