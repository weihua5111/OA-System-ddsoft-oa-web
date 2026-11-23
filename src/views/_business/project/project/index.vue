<script setup lang="ts">
/**
 * 项目管理主入口
 * FlowEngine 项目管理模块首页
 * 整合项目管理、项目看板、甘特图、日历等功能
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AnalyticsOutline,
  BarChartOutline,
  CalendarOutline,
  ConstructOutline,
  CreateOutline,
  DocumentTextOutline,
  GridOutline,
  PeopleOutline,
  RefreshOutline,
  RocketOutline
} from '@vicons/ionicons5';
import { fetchFlowStatistics, fetchMeetingCount, fetchProjectList, fetchTaskCount } from '@/service/api/project';
import type { MeetingCount, Project, ProjectStatistics, TaskCount } from '@/types/api/project';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const projects = ref<Project[]>([]);
const taskCount = ref<TaskCount | null>(null);
const flowStats = ref<{ doNum: number; dealNum: number }>({ doNum: 0, dealNum: 0 });
const meetingCount = ref<MeetingCount | null>(null);

/** 快捷入口配置 */
const quickEntries = ref([
  { id: '1', name: '任务看板', icon: GridOutline, path: '/project/kanban', color: '#0088fe', bgColor: '#e6f7ff' },
  { id: '2', name: '甘特图', icon: BarChartOutline, path: '/project/gantt', color: '#52c41a', bgColor: '#f6ffed' },
  { id: '3', name: '日历视图', icon: CalendarOutline, path: '/project/calendar', color: '#fa8c16', bgColor: '#fff7e6' },
  { id: '4', name: '成员管理', icon: PeopleOutline, path: '/project/members', color: '#722ed1', bgColor: '#f9f0ff' }
]);

/** 统计概览 */
const statisticsData = computed(() => [
  { label: '进行中项目', value: projects.value.filter(p => p.status === '1').length, color: '#0088fe' },
  { label: '待办任务', value: taskCount.value?.countUnstarted || 0, color: '#fa8c16' },
  { label: '已完成任务', value: taskCount.value?.countFinished || 0, color: '#52c41a' },
  { label: '待办流程', value: flowStats.value.doNum, color: '#722ed1' }
]);

/** 加载首页数据 */
async function loadHomeData() {
  loading.value = true;
  try {
    const [projectRes, taskRes, flowRes, meetingRes] = await Promise.allSettled([
      fetchProjectList({ pageSize: 50 }),
      fetchTaskCount(),
      fetchFlowStatistics(),
      fetchMeetingCount()
    ]);

    if (projectRes.status === 'fulfilled' && projectRes.value?.data) {
      projects.value = projectRes.value.data;
    }
    if (taskRes.status === 'fulfilled' && taskRes.value?.data) {
      taskCount.value = taskRes.value.data;
    }
    if (flowRes.status === 'fulfilled' && flowRes.value?.data) {
      flowStats.value = flowRes.value.data;
    }
    if (meetingRes.status === 'fulfilled' && meetingRes.value?.data) {
      meetingCount.value = meetingRes.value.data;
    }
  } catch (error) {
    console.error('加载首页数据失败:', error);
  } finally {
    loading.value = false;
  }
}

/** 导航到指定页面 */
function navigateTo(path: string) {
  router.push(path);
}

/** 快速入口点击 */
function handleQuickEntry(item: (typeof quickEntries.value)[0]) {
  navigateTo(item.path);
}

/** 新建项目 */
function handleCreateProject() {
  router.push('/project/list?action=create');
}

/** 刷新数据 */
function handleRefresh() {
  loadHomeData();
  message.success('刷新成功');
}

/** 查看更多项目 */
function handleViewMoreProjects() {
  router.push('/project/list');
}

onMounted(() => {
  loadHomeData();
});
</script>

<template>
  <div class="project-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <NIcon :component="ConstructOutline" :size="28" class="header-icon" aria-hidden="true" />
        <div class="header-title">
          <h1>项目管理</h1>
          <p>统一管理项目、任务、成员，高效协同</p>
        </div>
      </div>
      <div class="header-actions">
        <NButton quaternary circle @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
        </NButton>
        <NButton type="primary" @click="handleCreateProject">
          <template #icon>
            <NIcon :component="CreateOutline" aria-hidden="true" />
          </template>
          新建项目
        </NButton>
      </div>
    </div>

    <!-- 快捷入口 -->
    <NCard title="快捷入口" :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi v-for="item in quickEntries" :key="item.id">
          <div
            class="quick-entry-item"
            :style="{ '--entry-color': item.color, '--entry-bg': item.bgColor }"
            role="button"
            tabindex="0"
            @click="handleQuickEntry(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="entry-icon">
              <NIcon :component="item.icon" :size="32" aria-hidden="true" />
            </div>
            <div class="entry-name">{{ item.name }}</div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 数据统计 -->
    <NCard title="数据概览" :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <NSpin :show="loading">
        <NGrid :cols="4" :x-gap="16" :y-gap="16">
          <NGi v-for="stat in statisticsData" :key="stat.label">
            <div class="stat-card">
              <NStatistic :value="stat.value">
                <template #label>{{ stat.label }}</template>
              </NStatistic>
            </div>
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 项目列表 -->
    <NCard :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <template #header>
        <div class="card-header">
          <div class="header-title">
            <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            <span>我的项目</span>
          </div>
          <NButton text type="primary" @click="handleViewMoreProjects">
            查看更多
            <template #icon>
              <NIcon :component="RocketOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <NEmpty v-if="!loading && projects.length === 0" description="暂无项目，点击新建项目开始" />

        <NGrid v-else :cols="3" :x-gap="16" :y-gap="16">
          <NGi v-for="project in projects.slice(0, 6)" :key="project.id">
            <div
              class="project-card"
              role="button"
              tabindex="0"
              @click="router.push(`/project/detail/${project.id}`)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="project-card-header" :style="{ background: project.color || '#0088fe' }">
                <span class="project-name">{{ project.title || project.name }}</span>
              </div>
              <div class="project-card-body">
                <div class="project-desc">{{ project.description || '暂无描述' }}</div>
                <div class="project-progress">
                  <div class="progress-header">
                    <span>进度</span>
                    <span>{{ project.progress || 0 }}%</span>
                  </div>
                  <NProgress
                    type="line"
                    :percentage="project.progress || 0"
                    :height="6"
                    :border-radius="3"
                    :show-indicator="false"
                    :status="project.status === '2' ? 'success' : 'default'"
                  />
                </div>
                <div class="project-meta">
                  <div v-if="project.leaderName" class="meta-item">
                    <NAvatar :size="18" src="/image/touxiang.svg" round />
                    <span>{{ project.leaderName }}</span>
                  </div>
                  <NTag
                    :type="project.status === '1' ? 'primary' : project.status === '2' ? 'success' : 'warning'"
                    size="small"
                  >
                    {{ project.status === '1' ? '进行中' : project.status === '2' ? '已完成' : '已暂停' }}
                  </NTag>
                </div>
              </div>
            </div>
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 快捷操作 -->
    <NCard title="快捷操作" :bordered="false" style="border-radius: 8px">
      <NGrid :cols="4" :x-gap="12" :y-gap="12">
        <NGi>
          <div
            class="action-item"
            role="button"
            tabindex="0"
            @click="router.push('/project/backlog')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon :component="RocketOutline" :size="24" color="#0088fe" aria-hidden="true" />
            <span>待办事项</span>
          </div>
        </NGi>
        <NGi>
          <div
            class="action-item"
            role="button"
            tabindex="0"
            @click="router.push('/project/calendar')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon :component="CalendarOutline" :size="24" color="#52c41a" aria-hidden="true" />
            <span>日程安排</span>
          </div>
        </NGi>
        <NGi>
          <div
            class="action-item"
            role="button"
            tabindex="0"
            @click="router.push('/project/statistical')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon :component="AnalyticsOutline" :size="24" color="#fa8c16" aria-hidden="true" />
            <span>数据统计</span>
          </div>
        </NGi>
        <NGi>
          <div
            class="action-item"
            role="button"
            tabindex="0"
            @click="router.push('/project/members')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon :component="PeopleOutline" :size="24" color="#722ed1" aria-hidden="true" />
            <span>团队成员</span>
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.project-index {
  padding: 16px;
  min-height: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  background: rgba(255, 255, 255, 0.2);
  padding: 12px;
  border-radius: 12px;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-title h1 {
  margin: 0 0 4px 0;
  font-size: 22px;
  font-weight: 600;
}

.header-title p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.quick-entry-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 24px 16px;
  background: var(--entry-bg);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.quick-entry-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.entry-icon {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--entry-color);
  border-radius: 16px;
  color: #fff;
}

.entry-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.stat-card {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  text-align: center;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header .header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.project-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.project-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.project-card-header {
  padding: 16px;
  color: #fff;
}

.project-card-header .project-name {
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-card-body {
  padding: 16px;
}

.project-desc {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-progress {
  margin-bottom: 12px;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 6px;
}

.project-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.action-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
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

.action-item:hover {
  background: var(--fill-3);
  transform: translateY(-2px);
}

.action-item span {
  font-size: 13px;
  color: var(--text-1);
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 28px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

:deep(.n-statistic .n-statistic-label) {
  font-size: 13px;
  color: var(--text-2);
}
</style>
