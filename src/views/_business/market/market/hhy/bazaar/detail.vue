<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NGi, NGrid, NIcon, NRate, NStep, NSteps, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import {
  ArrowLeftOutlined as ArrowBackIcon,
  BarChartOutlined,
  BellOutlined,
  DashboardOutlined,
  DownloadOutlined as DownloadIcon,
  FolderOutlined,
  HeartOutlined as HeartIcon,
  LockOutlined,
  MobileOutlined,
  PlayCircleOutlined as PlayIcon,
  StarOutlined as StarIcon,
  SyncOutlined
} from '@vicons/antd';

const router = useRouter();
const route = useRoute();
const message = useMessage();

const currentApp = reactive({
  id: '',
  name: '企业CRM系统',
  icon: DashboardOutlined,
  summary: '客户关系管理全流程解决方案',
  rating: 4.8,
  installCount: 1256,
  price: 0,
  category: '企业管理',
  version: '1.0.0'
});

const currentStep = ref(2);

const features = [
  { icon: BarChartOutlined, color: '#5566d4', title: '数据可视化', desc: '多维度数据图表展示' },
  { icon: SyncOutlined, color: '#42a050', title: '流程自动化', desc: '业务流程自动流转' },
  { icon: MobileOutlined, color: '#2b7de9', title: '移动办公', desc: '支持手机端访问' },
  { icon: LockOutlined, color: '#cf4520', title: '权限管理', desc: '细粒度权限控制' },
  { icon: BellOutlined, color: '#e8740c', title: '消息通知', desc: '实时消息推送' },
  { icon: FolderOutlined, color: '#7b5fc0', title: '文件管理', desc: '文档集中管理' }
];

const reviews = ref([
  { id: '1', userName: '张经理', rating: 5, content: '非常好用，功能很全面，推荐！', date: '2026-03-15' },
  { id: '2', userName: '李总监', rating: 4, content: '系统稳定，操作简单，适合企业使用', date: '2026-03-10' },
  { id: '3', userName: '王主管', rating: 5, content: '客服态度很好，有问题及时解决', date: '2026-03-05' }
]);

const goBack = () => {
  router.back();
};

const handleInstall = () => {
  message.success('安装成功！');
};

const handleFavorite = () => {
  message.info('已添加到收藏');
};

const handleTrial = () => {
  message.info('开始试用...');
};

onMounted(() => {
  const appId = route.query.id as string;
  if (appId) {
    currentApp.id = appId;
  }
});
</script>

<template>
  <div class="detail-container">
    <!-- 返回按钮 -->
    <NButton quaternary class="back-btn" @click="goBack">
      <template #icon>
        <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
      </template>
      返回
    </NButton>

    <!-- 应用头部信息 -->
    <NCard class="app-header-card" :bordered="false">
      <div class="app-header">
        <div class="app-icon-large">
          <NIcon size="56" color="#5566d4" aria-hidden="true">
            <component :is="currentApp.icon" />
          </NIcon>
        </div>
        <div class="app-info">
          <h2 class="app-title">{{ currentApp.name }}</h2>
          <p class="app-version">版本: {{ currentApp.version || '1.0.0' }}</p>
          <div class="app-stats">
            <span class="stat-item">
              <NIcon color="#f0a020" aria-hidden="true"><StarIcon /></NIcon>
              {{ currentApp.rating }}
            </span>
            <span class="stat-item">{{ currentApp.installCount }} 次安装</span>
            <NTag type="info" size="small">{{ currentApp.category }}</NTag>
          </div>
          <div class="app-tags">
            <NTag v-if="currentApp.price === 0" type="success" size="small">免费</NTag>
            <NTag v-else type="warning" size="small">¥{{ currentApp.price }}</NTag>
          </div>
        </div>
        <div class="app-actions">
          <NButton type="primary" size="large" @click="handleInstall">
            <template #icon>
              <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
            </template>
            立即安装
          </NButton>
          <NButton size="large" @click="handleFavorite">
            <template #icon>
              <NIcon aria-hidden="true"><HeartIcon /></NIcon>
            </template>
            收藏
          </NButton>
          <NButton size="large" @click="handleTrial">
            <template #icon>
              <NIcon aria-hidden="true"><PlayIcon /></NIcon>
            </template>
            免费试用
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- Tabs区域 -->
    <NCard class="tabs-card" :bordered="false">
      <NTabs type="line" animated>
        <NTabPane name="intro" tab="应用介绍">
          <div class="intro-content">
            <h3>应用简介</h3>
            <p>{{ currentApp.summary }}</p>
            <p>
              这是一款功能强大的企业级应用，帮助企业提升管理效率，降低运营成本。系统采用现代化的技术架构，支持高并发、分布式部署，可以根据企业实际需求进行灵活定制和扩展。
            </p>
            <h3>适用场景</h3>
            <ul>
              <li>企业日常办公管理</li>
              <li>业务流程自动化</li>
              <li>团队协作与沟通</li>
              <li>数据统计与分析</li>
            </ul>
          </div>
        </NTabPane>

        <NTabPane name="features" tab="功能特性">
          <div class="features-content">
            <NGrid :cols="3" :x-gap="16" :y-gap="16">
              <NGi v-for="feature in features" :key="feature.title">
                <NCard class="feature-card" hoverable>
                  <div class="feature-icon">
                    <NIcon size="28" :color="feature.color" aria-hidden="true">
                      <component :is="feature.icon" />
                    </NIcon>
                  </div>
                  <div class="feature-title">{{ feature.title }}</div>
                  <div class="feature-desc">{{ feature.desc }}</div>
                </NCard>
              </NGi>
            </NGrid>
          </div>
        </NTabPane>

        <NTabPane name="guide" tab="使用指南">
          <div class="guide-content">
            <NSteps :current="currentStep" vertical>
              <NStep title="步骤一：安装应用" description="点击立即安装按钮，完成应用安装" />
              <NStep title="步骤二：配置参数" description="根据企业实际需求，配置相关参数" />
              <NStep title="步骤三：初始化数据" description="导入基础数据，完成系统初始化" />
              <NStep title="步骤四：开始使用" description="完成以上步骤后即可开始使用" />
            </NSteps>
          </div>
        </NTabPane>

        <NTabPane name="reviews" tab="用户评价">
          <div class="reviews-content">
            <div class="review-summary">
              <div class="overall-rating">
                <span class="rating-value">{{ currentApp.rating }}</span>
                <NRate :value="currentApp.rating" readonly />
                <span class="review-count">{{ reviews.length }} 条评价</span>
              </div>
            </div>
            <div class="review-list">
              <div v-for="review in reviews" :key="review.id" class="review-item">
                <div class="review-header">
                  <span class="reviewer-name">{{ review.userName }}</span>
                  <NRate :value="review.rating" readonly size="small" />
                </div>
                <p class="review-text">{{ review.content }}</p>
                <span class="review-date">{{ review.date }}</span>
              </div>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.detail-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.back-btn {
  margin-bottom: 16px;
}

.app-header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.app-header {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.app-icon-large {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  flex-shrink: 0;
  border-radius: 20px;
  background: linear-gradient(135deg, #f0f4ff 0%, #e8edf7 100%);
}

.app-info {
  flex: 1;
}

.app-title {
  font-size: 24px;
  margin: 0 0 8px;
  color: var(--text-1);
}

.app-version {
  color: var(--text-2);
  margin: 0 0 12px;
}

.app-stats {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-2);
}

.app-tags {
  display: flex;
  gap: 8px;
}

.app-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tabs-card {
  border-radius: 12px;
}

.intro-content h3 {
  margin: 16px 0 8px;
  color: var(--text-1);
}

.intro-content p {
  color: var(--text-2);
  line-height: 1.8;
}

.intro-content ul {
  padding-left: 24px;
  color: var(--text-2);
}

.feature-card {
  border-radius: 12px;
  text-align: center;
}

.feature-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin: 0 auto 8px;
  border-radius: 12px;
  background: var(--surface-bg-color);
}

.feature-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.feature-desc {
  font-size: 12px;
  color: var(--text-2);
}

.review-summary {
  padding: 16px;
  background: var(--fill-2);
  border-radius: 12px;
  margin-bottom: 20px;
}

.overall-rating {
  display: flex;
  align-items: center;
  gap: 12px;
}

.rating-value {
  font-size: 36px;
  font-weight: 700;
  color: #667eea;
}

.review-item {
  padding: 16px 0;
  border-bottom: 1px solid var(--line-color);
}

.review-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.reviewer-name {
  font-weight: 600;
}

.review-text {
  color: var(--text-2);
  margin: 0 0 8px;
}

.review-date {
  font-size: 12px;
  color: var(--text-3);
}
</style>
