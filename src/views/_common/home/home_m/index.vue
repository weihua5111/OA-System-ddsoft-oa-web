<script setup lang="ts">
/**
 * 首页 - Home Page
 *
 * 功能：
 * 1. 顶部横幅区域
 * 2. 卡片数据展示
 * 3. 折线图/饼图展示
 * 4. 项目动态
 * 5. 快捷功能
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { ref, computed, onMounted } from 'vue';
import {
  NGrid,
  NGi,
  NCard,
  NStatistic,
  NButton,
  NSpace,
  NAlert,
  NAvatar,
  NTag,
  NText,
  NDivider,
  useMessage
} from 'naive-ui';
import {
  PersonOutline,
  SettingsOutline,
  DocumentTextOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  MailOutline,
  ArrowForwardOutline
} from '@vicons/ionicons5';;
import TaskPanel from './modules/TaskPanel.vue';
import QuickAppPanel from './modules/QuickAppPanel.vue';
import BacklogPanel from './modules/BacklogPanel.vue';
import TrendChart from './modules/line-chart.vue';
import PieChart from './modules/pie-chart.vue';
import type { ProjectType } from '@/service/api/home';
import { getDashboardData } from '@/service/api/home';

defineOptions({ name: 'HomePage' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const currentProject = ref<ProjectType>('srjeeping');

// 仪表盘数据
const dashboardData = ref({
  userCount: 0,
  onlineCount: 0,
  taskCount: 0,
  noticeCount: 0
});

// 用户信息
const userInfo = ref({
  name: '用户',
  avatar: '',
  department: '',
  position: ''
});

// 项目动态
const projectNews = ref<Array<{
  id: string;
  title: string;
  content: string;
  time: string;
  type: 'notice' | 'task' | 'system';
}>>([]);

// ==================== 计算属性 ====================
const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 6) return '凌晨好';
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  if (hour < 22) return '晚上好';
  return '夜深了';
});

// ==================== 方法 ====================

/** 加载仪表盘数据 */
async function loadDashboardData() {
  loading.value = true;
  try {
    const res = await getDashboardData(currentProject.value);
    if (res) {
      const data = (res as any).data || res;
      dashboardData.value = {
        userCount: data.userCount || 0,
        onlineCount: data.onlineCount || 0,
        taskCount: data.taskCount || 0,
        noticeCount: data.noticeCount || 0
      };
      userInfo.value = {
        name: data.userName || '用户',
        avatar: data.userAvatar || '',
        department: data.department || '',
        position: data.position || ''
      };
      projectNews.value = data.projectNews || [];
    } else {
      useMockData();
    }
  } catch (error) {
    console.error('加载仪表盘数据失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟数据 */
function useMockData() {
  dashboardData.value = {
    userCount: 1256,
    onlineCount: 89,
    taskCount: 36,
    noticeCount: 12
  };

  userInfo.value = {
    name: '管理员',
    avatar: '',
    department: '技术研发部',
    position: '前端开发工程师'
  };

  projectNews.value = [
    {
      id: '1',
      title: '系统更新通知',
      content: 'OA系统完成了新一轮的功能优化和问题修复',
      time: '2024-01-15 10:00',
      type: 'system'
    },
    {
      id: '2',
      title: '新任务分配提醒',
      content: '您有一个新的任务等待处理，请及时查看并完成',
      time: '2024-01-14 15:30',
      type: 'notice'
    },
    {
      id: '3',
      title: '项目进度更新通知',
      content: 'FlowEngine项目已完成5个模块的开发工作',
      time: '2024-01-14 09:00',
      type: 'task'
    }
  ];
}

/** 切换项目 */
function handleProjectChange(project: ProjectType) {
  currentProject.value = project;
  message.info(`切换至${project === 'flowsvc' ? '流程服务平台' : 'OA系统'}`);
  loadDashboardData();
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadDashboardData();
});
</script>

<template>
  <div class="home-page">
    <!-- 顶部横幅 -->
    <NCard class="banner-card mb-4" :bordered="false">
      <div class="banner-content">
        <div class="banner-left">
          <div class="greeting">
            <span class="greeting-text">{{ greeting }}，</span>
            <span class="user-name">{{ userInfo.name }}</span>
          </div>
          <div class="user-info">
            <NSpace :size="16">
              <span v-if="userInfo.department">
                <NIcon><PersonOutline /></NIcon>
                {{ userInfo.department }}
              </span>
              <span v-if="userInfo.position">
                <NIcon><DocumentTextOutline /></NIcon>
                {{ userInfo.position }}
              </span>
            </NSpace>
          </div>
        </div>
        <div class="banner-right">
          <NSpace>
            <NButton text>
              <NIcon><MailOutline /></NIcon>
            </NButton>
            <NButton text>
              <Icon icon="ion:notifications-outline" size="20" />
            </NButton>
            <NButton text>
              <NIcon><SettingsOutline /></NIcon>
            </NButton>
            <NAvatar :src="userInfo.avatar" :size="40" round>
              {{ userInfo.name.slice(0, 1) }}
            </NAvatar>
          </NSpace>
        </div>
      </div>

      <!-- 项目切换 -->
      <div class="project-switch">
        <NSpace>
          <NButton
            :type="currentProject === 'srjeeping' ? 'primary' : 'default'"
            size="small"
            @click="handleProjectChange('srjeeping')"
          >
            OA系统
          </NButton>
          <NButton
            :type="currentProject === 'flowsvc' ? 'primary' : 'default'"
            size="small"
            @click="handleProjectChange('flowsvc')"
          >
            流程服务平台
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 提示信息 -->
    <NAlert type="info" class="mb-4" closable>
      <template #header>使用提示</template>
      本系统基于FlowEngine构建，支持灵活的流程配置和表单设计功能——欢迎探索更多精彩功能！
    </NAlert>

    <!-- 数据统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="用户总数" :value="dashboardData.userCount">
            <template #prefix>
              <NIcon><PersonOutline /></NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="在线人数" :value="dashboardData.onlineCount">
            <template #prefix>
              <NIcon><CheckmarkCircleOutline /></NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="待办任务" :value="dashboardData.taskCount">
            <template #prefix>
              <NIcon><DocumentTextOutline /></NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="通知公告" :value="dashboardData.noticeCount">
            <template #prefix>
              <Icon icon="ion:notifications-outline" size="20" color="#722ed1" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 趋势图表 + 快捷入口 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="mb-4">
      <NGi :span="2">
        <TrendChart />
      </NGi>
      <NGi>
        <QuickAppPanel />
      </NGi>
    </NGrid>

    <!-- 饼图统计 + 待办列表 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="mb-4">
      <NGi>
        <PieChart />
      </NGi>
      <NGi>
        <BacklogPanel />
      </NGi>
      <NGi>
        <TaskPanel />
      </NGi>
    </NGrid>

    <!-- 动态列表 + 快捷功能 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="16">
      <NGi>
        <NCard title="最新动态" size="small">
          <template #header-extra>
            <NButton text type="primary" size="small">
              查看更多
              <template #icon>
                <NIcon><ArrowForwardOutline /></NIcon>
              </template>
            </NButton>
          </template>

          <div class="news-list">
            <div v-for="news in projectNews" :key="news.id" class="news-item">
              <div class="news-header">
                <NTag
                  :type="news.type === 'notice' ? 'info' : news.type === 'task' ? 'warning' : 'default'"
                  size="small"
                >
                  {{ news.type === 'notice' ? '通知' : news.type === 'task' ? '任务' : '系统' }}
                </NTag>
                <span class="news-time">
                  <NIcon><TimeOutline /></NIcon>
                  {{ news.time }}
                </span>
              </div>
              <div class="news-title">{{ news.title }}</div>
              <div class="news-content">{{ news.content }}</div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard title="快捷功能" size="small">
          <template #header-extra>
            <NButton text type="primary" size="small">
              管理
              <template #icon>
                <NIcon><ArrowForwardOutline /></NIcon>
              </template>
            </NButton>
          </template>

          <div class="banner-grid">
            <div class="idea-card">
              <div class="idea-icon">
                <NIcon><DocumentTextOutline /></NIcon>
              </div>
              <div class="idea-title">发起流程</div>
              <div class="idea-desc">快速发起审批</div>
            </div>
            <div class="idea-card">
              <div class="idea-icon">
                <NIcon><CheckmarkCircleOutline /></NIcon>
              </div>
              <div class="idea-title">待办任务</div>
              <div class="idea-desc">处理待办事项</div>
            </div>
            <div class="idea-card">
              <div class="idea-icon">
                <NIcon><SettingsOutline /></NIcon>
              </div>
              <div class="idea-title">系统设置</div>
              <div class="idea-desc">个性化配置</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.home-page {
  padding: 16px;
  background: #f5f5f5;
  min-height: calc(100vh - 120px);
}

.mb-4 {
  margin-bottom: 16px;
}

.banner-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.banner-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.greeting {
  font-size: 24px;
  font-weight: 500;
  margin-bottom: 8px;
}

.greeting-text {
  color: #fff;
}

.user-name {
  color: #ffd700;
  font-weight: 600;
}

.user-info {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.9);
}

.project-switch {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
}

.banner-right :deep(.n-button) {
  color: #fff;
}

.news-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.news-item {
  padding: 12px;
  background: #fafafa;
  border-radius: 8px;
  transition: background 0.3s;
}

.news-item:hover {
  background: #f0f0f0;
}

.news-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.news-time {
  font-size: 12px;
  color: #999;
  display: flex;
  align-items: center;
  gap: 4px;
}

.news-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.news-content {
  font-size: 12px;
  color: #666;
  line-height: 1.5;
}

.banner-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.idea-card {
  padding: 20px 16px;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  border-radius: 12px;
  text-align: center;
  cursor: pointer;
  transition: transform 0.3s, box-shadow 0.3s;
}

.idea-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.idea-icon {
  width: 56px;
  height: 56px;
  margin: 0 auto 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.idea-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.idea-desc {
  font-size: 12px;
  color: #666;
}
</style>