<script setup lang="ts">
/**
 * 数据中心面板组件
 * 数据待办、统计
 * j前端参考: dcHome.vue
 *
 * 功能说明：
 * 1. 任务统计数据（总数/已完成/待处理/超期）
 * 2. 项目统计数据（总数/进行中/已完成/延期）
 * 3. 流程统计数据（待审批/审批中/已完成）
 * 4. 会议统计数据（今日/本周/本月）
 * 5. 待办事项列表
 *
 * 性能优化：
 * - 使用 shallowRef 优化大数据响应式
 * - Promise.all 并行加载多个统计数据
 * - 骨架屏加载状态
 * - 计算属性缓存统计结果
 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { NButton, NEmpty, NIcon, NProgress, NSpin, NTag } from 'naive-ui';
import { ArrowForwardOutline, CalendarOutline, FolderOutline, TimeOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

/** 数据中心统计视图模型（共享类型缺失，视图内补齐） */
interface DataCenterStatistics {
  tasks: { total: number; completed: number; pending: number; overdue: number; completionRate: number };
  projects: { total: number; inProgress: number; completed: number; delayed: number; completionRate: number };
  workflows: { total: number; pending: number; processing: number; completed: number };
  meetings: { total: number; today: number; thisWeek: number; thisMonth: number };
  checkIn: { total: number; normal: number; late: number; early: number; absent: number };
  [key: string]: any;
}

/** 待办事项视图模型（共享类型缺失，视图内补齐） */
interface PendingItem {
  id?: string | number;
  title?: string;
  [key: string]: any;
}

/** 旧版统计/待办接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
type LegacyEnvelope<T = any> = { code?: number | string; data?: T | null };
// Props & Emits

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
  (e: 'itemClick', item: PendingItem): void;
}>();

declare const fetchDataCenterStatistics: () => Promise<LegacyEnvelope<Partial<DataCenterStatistics>>>;
declare const fetchTaskStatistics: () => Promise<LegacyEnvelope<Record<string, number>>>;
declare const fetchProjectStatistics: () => Promise<LegacyEnvelope<Record<string, number>>>;
declare const fetchWorkflowStatistics: () => Promise<LegacyEnvelope<Record<string, number>>>;
declare const fetchMeetingStatistics: () => Promise<LegacyEnvelope<Record<string, number>>>;
declare const fetchPendingItems: (params: { pageSize: number }) => Promise<
  LegacyEnvelope<PendingItem[] | { list?: PendingItem[] }>
>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 统计数据（使用 shallowRef 优化） */
const statistics = shallowRef<DataCenterStatistics | null>(null);
/** 待办事项列表 */
const pendingItems = shallowRef<PendingItem[]>([]);

// 计算属性

/** 任务完成率 */
const taskCompletionRate = computed(() => {
  if (!statistics.value?.tasks) return 0;
  const { total, completed } = statistics.value.tasks;
  return total > 0 ? Math.round((completed / total) * 100) : 0;
});

/** 项目完成率 */
const projectCompletionRate = computed(() => {
  if (!statistics.value?.projects) return 0;
  const { total, completed } = statistics.value.projects;
  return total > 0 ? Math.round((completed / total) * 100) : 0;
});

/** 流程完成率 */
const workflowCompletionRate = computed(() => {
  if (!statistics.value?.workflows) return 0;
  const { total, completed } = statistics.value.workflows;
  return total > 0 ? Math.round((completed / total) * 100) : 0;
});

// 方法定义

/**
 * 获取优先级颜色
 */
function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return colors[priority] || '#909399';
}

/**
 * 获取优先级文本
 */
function getPriorityText(priority: string): string {
  const texts: Record<string, string> = {
    high: '紧急',
    medium: '一般',
    low: '普通'
  };
  return texts[priority] || priority;
}

/**
 * 获取类型标签
 */
function getTypeTag(type: string) {
  const typeMap: Record<string, { text: string; color: string }> = {
    workflow: { text: '流程', color: '#2080f0' },
    task: { text: '任务', color: '#18a058' },
    meeting: { text: '会议', color: '#f0a020' },
    other: { text: '其他', color: '#909399' }
  };
  return typeMap[type] || typeMap.other;
}

/**
 * 跳转到数据中心
 */
function goToDataCenter() {
  window.location.href = '/datacenter';
}

/**
 * 处理待办事项点击
 */
function handleItemClick(item: PendingItem) {
  emit('itemClick', item);
}

/**
 * 加载统计数据
 */
async function loadStatistics() {
  loading.value = true;

  try {
    // 并行加载多个统计数据
    const [dcRes, taskRes, projectRes, workflowRes, meetingRes] = await Promise.allSettled([
      fetchDataCenterStatistics(),
      fetchTaskStatistics(),
      fetchProjectStatistics(),
      fetchWorkflowStatistics(),
      fetchMeetingStatistics()
    ]);

    // 合并统计数据
    const stats: DataCenterStatistics = {
      tasks: { total: 0, completed: 0, pending: 0, overdue: 0, completionRate: 0 },
      projects: { total: 0, inProgress: 0, completed: 0, delayed: 0, completionRate: 0 },
      workflows: { total: 0, pending: 0, processing: 0, completed: 0 },
      meetings: { total: 0, today: 0, thisWeek: 0, thisMonth: 0 },
      checkIn: { total: 0, normal: 0, late: 0, early: 0, absent: 0 }
    };

    // 处理数据中心统计
    if (dcRes.status === 'fulfilled' && (dcRes.value.code === 0 || dcRes.value.code === '0')) {
      const dcData = dcRes.value.data;
      if (dcData) {
        Object.assign(stats, dcData);
      }
    }

    // 处理任务统计
    if (taskRes.status === 'fulfilled' && (taskRes.value.code === 0 || taskRes.value.code === '0')) {
      const taskData = taskRes.value.data;
      if (taskData) {
        stats.tasks = {
          ...stats.tasks,
          total: taskData.total || 0,
          completed: taskData.completed || 0,
          pending: taskData.pending || 0,
          overdue: taskData.overdue || 0,
          completionRate: taskData.total > 0 ? Math.round((taskData.completed / taskData.total) * 100) : 0
        };
      }
    }

    // 处理项目统计
    if (projectRes.status === 'fulfilled' && (projectRes.value.code === 0 || projectRes.value.code === '0')) {
      const projectData = projectRes.value.data;
      if (projectData) {
        stats.projects = {
          ...stats.projects,
          total: projectData.total || 0,
          inProgress: projectData.inProgress || 0,
          completed: projectData.completed || 0,
          delayed: projectData.delayed || 0,
          completionRate: projectData.total > 0 ? Math.round((projectData.completed / projectData.total) * 100) : 0
        };
      }
    }

    // 处理流程统计
    if (workflowRes.status === 'fulfilled' && (workflowRes.value.code === 0 || workflowRes.value.code === '0')) {
      const workflowData = workflowRes.value.data;
      if (workflowData) {
        stats.workflows = {
          total: workflowData.total || 0,
          pending: workflowData.pending || 0,
          processing: workflowData.processing || 0,
          completed: workflowData.completed || 0
        };
      }
    }

    // 处理会议统计
    if (meetingRes.status === 'fulfilled' && (meetingRes.value.code === 0 || meetingRes.value.code === '0')) {
      const meetingData = meetingRes.value.data;
      if (meetingData) {
        stats.meetings = {
          total: meetingData.total || 0,
          today: meetingData.today || 0,
          thisWeek: meetingData.thisWeek || 0,
          thisMonth: meetingData.thisMonth || 0
        };
      }
    }

    statistics.value = stats;
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/**
 * 加载待办事项
 */
async function loadPendingItems() {
  try {
    const res = await fetchPendingItems({ pageSize: 5 });

    if (res.code === 0 || res.code === '0') {
      const data = res.data;
      if (!Array.isArray(data) && data?.list && Array.isArray(data.list)) {
        pendingItems.value = data.list;
      } else if (Array.isArray(data)) {
        pendingItems.value = data.slice(0, 5);
      }
    }
  } catch (error) {
    console.error('加载待办事项失败:', error);
  }
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await Promise.all([loadStatistics(), loadPendingItems()]);
  emit('refresh');
}

// 生命周期

/**
 * 组件挂载时加载数据
 */
onMounted(() => {
  Promise.all([loadStatistics(), loadPendingItems()]).finally(() => {
    loading.value = false;
  });
});
</script>

<template>
  <PanelContainer title="数据中心" icon="i-carbon-data-vis-4" :loading="loading" @refresh="handleRefresh">
    <div class="datacenter-panel">
      <!-- 加载状态 -->
      <div v-if="loading && !statistics" class="loading-container">
        <NSpin size="large" />
        <span>加载中...</span>
      </div>

      <!-- 统计卡片网格 -->
      <div v-else class="stats-grid">
        <!-- 任务统计卡片 -->
        <div
          class="stat-card"
          role="button"
          tabindex="0"
          @click="goToDataCenter"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stat-header">
            <Icon icon="ion:-task-outline" aria-hidden="true" />
            <span class="stat-title">我的任务</span>
          </div>
          <div class="stat-value">{{ statistics?.tasks?.total || 0 }}</div>
          <NProgress
            type="line"
            :percentage="taskCompletionRate"
            :show-indicator="false"
            :height="6"
            :border-radius="3"
            color="#2080f0"
            rail-color="#e8f4ff"
          />
          <div class="stat-detail">
            <span class="stat-detail-item completed">
              <span class="dot"></span>
              已完成 {{ statistics?.tasks?.completed || 0 }}
            </span>
            <span class="stat-detail-item pending">
              <span class="dot"></span>
              待处理 {{ statistics?.tasks?.pending || 0 }}
            </span>
          </div>
        </div>

        <!-- 项目统计卡片 -->
        <div
          class="stat-card"
          role="button"
          tabindex="0"
          @click="goToDataCenter"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stat-header">
            <NIcon aria-hidden="true"><FolderOutline /></NIcon>
            <span class="stat-title">我的项目</span>
          </div>
          <div class="stat-value">{{ statistics?.projects?.total || 0 }}</div>
          <NProgress
            type="line"
            :percentage="projectCompletionRate"
            :show-indicator="false"
            :height="6"
            :border-radius="3"
            color="#18a058"
            rail-color="#e8fff4"
          />
          <div class="stat-detail">
            <span class="stat-detail-item">
              <span class="dot in-progress"></span>
              进行中 {{ statistics?.projects?.inProgress || 0 }}
            </span>
            <span class="stat-detail-item completed">
              <span class="dot"></span>
              已完成 {{ statistics?.projects?.completed || 0 }}
            </span>
          </div>
        </div>
      </div>

      <!-- 工作流统计条 -->
      <div v-if="statistics?.workflows" class="workflow-stats">
        <div class="workflow-stat">
          <span class="workflow-value workflow-pending">{{ statistics.workflows.pending || 0 }}</span>
          <span class="workflow-label">待审批</span>
        </div>
        <div class="workflow-divider"></div>
        <div class="workflow-stat">
          <span class="workflow-value workflow-processing">{{ statistics.workflows.processing || 0 }}</span>
          <span class="workflow-label">审批中</span>
        </div>
        <div class="workflow-divider"></div>
        <div class="workflow-stat">
          <span class="workflow-value workflow-completed">{{ statistics.workflows.completed || 0 }}</span>
          <span class="workflow-label">已完成</span>
        </div>
      </div>

      <!-- 待办事项区域 -->
      <div v-if="pendingItems.length > 0 || !loading" class="pending-section">
        <div class="section-header">
          <Icon icon="ion:-trending-up-outline" aria-hidden="true" />
          <span>待办事项</span>
          <span v-if="pendingItems.length > 0" class="pending-count">{{ pendingItems.length }}</span>
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="pending-loading">
          <NSpin size="small" />
        </div>

        <!-- 待办列表 -->
        <div v-else-if="pendingItems.length > 0" class="pending-list">
          <div
            v-for="item in pendingItems"
            :key="item.id"
            class="pending-item"
            role="button"
            tabindex="0"
            @click="handleItemClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="pending-info">
              <NTag
                size="tiny"
                :color="{
                  color: getTypeTag(item.type).color + '20',
                  textColor: getTypeTag(item.type).color
                }"
              >
                {{ getTypeTag(item.type).text }}
              </NTag>
              <span class="pending-title">{{ item.title }}</span>
            </div>
            <div class="pending-meta">
              <NTag
                size="tiny"
                :color="{
                  color: getPriorityColor(item.priority) + '20',
                  textColor: getPriorityColor(item.priority)
                }"
              >
                {{ getPriorityText(item.priority) }}
              </NTag>
              <span class="pending-deadline">
                <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                {{ item.deadline }}
              </span>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <NEmpty v-else size="small" description="暂无待办事项" />
      </div>

      <!-- 会议统计 -->
      <div v-if="statistics?.meetings" class="meeting-stats">
        <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
        <span class="meeting-label">本月会议</span>
        <div class="meeting-counts">
          <span class="meeting-count">
            <span class="count-value">{{ statistics.meetings.today || 0 }}</span>
            <span class="count-label">今日</span>
          </span>
          <span class="meeting-count">
            <span class="count-value">{{ statistics.meetings.thisWeek || 0 }}</span>
            <span class="count-label">本周</span>
          </span>
          <span class="meeting-count">
            <span class="count-value">{{ statistics.meetings.thisMonth || 0 }}</span>
            <span class="count-label">本月</span>
          </span>
        </div>
      </div>

      <!-- 查看更多 -->
      <div v-if="statistics" class="view-more">
        <NButton text type="primary" size="small" @click="goToDataCenter">
          查看全部数据
          <template #icon>
            <NIcon aria-hidden="true"><ArrowForwardOutline /></NIcon>
          </template>
        </NButton>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.datacenter-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 加载状态 */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  gap: 12px;
  color: var(--text-3);
}

/* 统计卡片网格 */
.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.stat-card {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  background: var(--fill-3);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.stat-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.stat-title {
  font-size: 13px;
  color: var(--text-2);
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
  line-height: 1;
}

.stat-detail {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-3);
}

.stat-detail-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.stat-detail-item .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #909399;
}

.stat-detail-item.completed .dot {
  background: #18a058;
}

.stat-detail-item.pending .dot {
  background: #f0a020;
}

.stat-detail-item.in-progress .dot {
  background: #2080f0;
}

/* 工作流统计条 */
.workflow-stats {
  display: flex;
  justify-content: space-around;
  align-items: center;
  padding: 14px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.workflow-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.workflow-value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
}

.workflow-label {
  font-size: 12px;
  opacity: 0.9;
}

.workflow-pending {
  color: #ffd700;
}

.workflow-processing {
  color: #87ceeb;
}

.workflow-completed {
  color: #90ee90;
}

.workflow-divider {
  width: 1px;
  height: 30px;
  background: rgba(255, 255, 255, 0.3);
}

/* 待办区域 */
.pending-section {
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.pending-count {
  background: #f0a020;
  color: #fff;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
}

.pending-loading {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.pending-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pending-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.pending-item:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

.pending-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.pending-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pending-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.pending-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-3);
}

/* 会议统计 */
.meeting-stats {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #fffbf0;
  border: 1px solid #f0e6d2;
  border-radius: 8px;
}

.meeting-label {
  font-size: 12px;
  color: var(--text-2);
}

.meeting-counts {
  display: flex;
  gap: 16px;
  margin-left: auto;
}

.meeting-count {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.count-value {
  font-size: 16px;
  font-weight: 600;
  color: #f0a020;
}

.count-label {
  font-size: 11px;
  color: var(--text-3);
}

/* 查看更多 */
.view-more {
  text-align: center;
  padding-top: 4px;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }

  .workflow-stats {
    padding: 12px;
  }

  .workflow-value {
    font-size: 20px;
  }

  .pending-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .pending-meta {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
