<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NCarousel,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NRate,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import type { NTimelineItemProps } from 'naive-ui';
import { fetchMarketAppDetail } from '@/service/api/market';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const router = useRouter();
const route = useRoute();
const message = useMessage();

const appId = ref(route.query.id as string);
const activeTab = ref('introduce');
const installing = ref(false);
const previewVisible = ref(false);
const previewIndex = ref(0);

// 应用详情
const appDetail = reactive<any>({
  name: '客户管理系统',
  version: '2.1.0',
  category: '企业管理',
  description: '专业的客户关系管理系统，帮助企业高效管理客户信息、销售机会和跟进记录。',
  cover: 'https://via.placeholder.com/100',
  price: 299,
  pricingTime: '0',
  rating: 4.5,
  downloadCount: 12580,
  canTry: 7,
  developer: '海合科技',
  updateTime: '2024-01-15',
  introduce:
    '<p>客户管理系统是一套完整的客户关系管理解决方案。</p><p>功能包括：</p><ul><li>客户信息管理</li><li>销售机会跟踪</li><li>跟进记录管理</li><li>数据统计分析</li></ul>',
  screenshots: [
    'https://via.placeholder.com/800x450',
    'https://via.placeholder.com/800x450',
    'https://via.placeholder.com/800x450'
  ],
  features: [
    { id: 1, name: '客户信息管理', description: '统一管理客户基本信息、联系人和沟通记录' },
    { id: 2, name: '销售机会跟踪', description: '全流程跟踪销售机会，提高成交率' },
    { id: 3, name: '数据可视化', description: '丰富的图表统计，洞察业务状况' }
  ],
  versions: [
    { id: 1, version: '2.1.0', content: '新增数据导出功能，优化性能', releaseTime: '2024-01-15' },
    { id: 2, version: '2.0.0', content: '全新界面改版，功能全面升级', releaseTime: '2023-12-01' },
    { id: 3, version: '1.0.0', content: '初始版本发布', releaseTime: '2023-06-01' }
  ],
  reviews: [
    {
      id: 1,
      userName: '李明',
      userAvatar: 'https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png',
      rating: 5,
      content: '系统很好用，操作简单，功能齐全，客服态度也很好！',
      likeCount: 12,
      createTime: '2024-01-10'
    },
    {
      id: 2,
      userName: '王芳',
      userAvatar: 'https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png',
      rating: 4,
      content: '整体不错，希望能增加更多统计报表功能。',
      likeCount: 5,
      createTime: '2024-01-05'
    }
  ]
});

// 相似应用
const similarApps = ref([
  { id: 1, name: '销售管理系统', category: 'CRM', icon: 'https://via.placeholder.com/40' },
  { id: 2, name: '营销自动化', category: '营销', icon: 'https://via.placeholder.com/40' },
  { id: 3, name: '客服工单系统', category: '客服', icon: 'https://via.placeholder.com/40' }
]);

onMounted(() => {
  loadAppDetail();
});

const loadAppDetail = async () => {
  if (appId.value) {
    try {
      const res = await fetchMarketAppDetail(appId.value);
      if (res) {
        Object.assign(appDetail, res);
      }
    } catch (error) {
      console.error('加载应用详情失败', error);
    }
  }
};

const goBack = () => {
  router.back();
};

const handleInstall = async () => {
  installing.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 1000));
    message.success('应用安装成功！');
  } catch (error) {
    message.error('安装失败，请重试');
  } finally {
    installing.value = false;
  }
};

const handleTry = () => {
  message.success('试用申请已提交，请注意查收邮件');
};

const handleService = () => {
  message.info('正在连接客服...');
};

const previewImage = (index: number) => {
  previewIndex.value = index;
  previewVisible.value = true;
};

const handleLike = (review: any) => {
  review.likeCount = (review.likeCount || 0) + 1;
  message.success('点赞成功');
};

const goToAppDetail = (id: number) => {
  router.push({ path: '/market/hhy/appDetail', query: { id: String(id) } });
};
</script>

<template>
  <div class="app-detail-container">
    <!-- 返回按钮 -->
    <div class="back-bar">
      <NButton text @click="goBack">
        <template #icon>
          <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
        </template>
        返回
      </NButton>
    </div>

    <!-- 应用信息头部 -->
    <NCard class="app-header-card" :bordered="false">
      <div class="app-header">
        <div class="app-cover">
          <NAvatar :size="100" :src="appDetail.cover" fit="cover" />
        </div>
        <div class="app-basic-info">
          <div class="app-title-row">
            <h1 class="app-name">{{ appDetail.name }}</h1>
            <NTag v-if="appDetail.version" type="success" size="small">V{{ appDetail.version }}</NTag>
          </div>
          <div class="app-meta">
            <span class="app-category">{{ appDetail.category }}</span>
            <span class="app-rating">
              <NRate readonly :value="appDetail.rating || 0" size="small" />
              {{ appDetail.rating || 0 }}分
            </span>
            <span class="app-downloads">
              <NIcon aria-hidden="true"><CloudDownloadIcon /></NIcon>
              {{ appDetail.downloadCount || 0 }}次下载
            </span>
          </div>
          <p class="app-description">{{ appDetail.description }}</p>
        </div>
        <div class="app-actions">
          <div class="price-info">
            <span v-if="appDetail.price && appDetail.price > 0" class="price">¥{{ appDetail.price }}</span>
            <span v-else class="price free">免费</span>
            <span class="price-period">/{{ appDetail.pricingTime === '1' ? '年' : '永久' }}</span>
          </div>
          <div class="action-buttons">
            <NButton type="primary" size="large" :loading="installing" @click="handleInstall">
              <template #icon>
                <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
              </template>
              安装
            </NButton>
            <NButton v-if="appDetail.canTry" size="large" @click="handleTry">试用 ({{ appDetail.canTry }}天)</NButton>
            <NButton size="large" @click="handleService">
              <template #icon>
                <NIcon aria-hidden="true"><ChatboxIcon /></NIcon>
              </template>
              在线客服
            </NButton>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 应用截图轮播 -->
    <NCard class="app-screenshots-card" :bordered="false">
      <template #header>
        <span class="section-title">应用截图</span>
      </template>
      <NCarousel :interval="3000" type="card" effect="card" show-arrow class="screenshot-carousel">
        <div
          v-for="(screenshot, index) in appDetail.screenshots"
          :key="index"
          class="screenshot-item"
          role="button"
          tabindex="0"
          @click="previewImage(index)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <img :src="screenshot" alt="截图" />
        </div>
      </NCarousel>
    </NCard>

    <!-- 应用详情 -->
    <NGrid :cols="3" :x-gap="20" class="detail-grid">
      <!-- 主要内容 -->
      <NGi :span="2">
        <NCard class="detail-card" :bordered="false">
          <template #header>
            <NTabs v-model:value="activeTab" type="line">
              <NTabPane name="introduce" tab="应用介绍" />
              <NTabPane name="features" tab="功能特性" />
              <NTabPane name="versions" tab="版本信息" />
              <NTabPane name="reviews" tab="用户评价" />
            </NTabs>
          </template>

          <!-- 应用介绍 -->
          <div v-if="activeTab === 'introduce'" class="tab-content">
            <div class="introduce-content" v-html="sanitizeRichTextHtml(appDetail.introduce)"></div>
            <NEmpty v-if="!appDetail.introduce" description="暂无应用介绍" />
          </div>

          <!-- 功能特性 -->
          <div v-if="activeTab === 'features'" class="tab-content">
            <div class="features-list">
              <div v-for="feature in appDetail.features" :key="feature.id" class="feature-item">
                <div class="feature-icon">
                  <NIcon size="24" color="#667eea" aria-hidden="true"><CheckmarkCircleIcon /></NIcon>
                </div>
                <div class="feature-content">
                  <h4>{{ feature.name }}</h4>
                  <p>{{ feature.description }}</p>
                </div>
              </div>
            </div>
            <NEmpty v-if="!appDetail.features?.length" description="暂无功能特性" />
          </div>

          <!-- 版本信息 -->
          <div v-if="activeTab === 'versions'" class="tab-content">
            <NTimeline>
              <NTimelineItem
                v-for="version in appDetail.versions"
                :key="version.id"
                type="success"
                :title="`V${version.version}`"
                :content="version.content"
                :time="version.releaseTime"
              />
            </NTimeline>
            <NEmpty v-if="!appDetail.versions?.length" description="暂无版本信息" />
          </div>

          <!-- 用户评价 -->
          <div v-if="activeTab === 'reviews'" class="tab-content">
            <div class="review-summary">
              <div class="rating-overview">
                <div class="rating-score">
                  <span class="big-score">{{ appDetail.rating || 0 }}</span>
                  <span class="total-score">/5</span>
                </div>
                <NRate readonly :value="appDetail.rating || 0" />
                <div class="total-reviews">{{ appDetail.reviewCount || 0 }}条评价</div>
              </div>
            </div>

            <div class="review-list">
              <div v-for="review in appDetail.reviews" :key="review.id" class="review-item">
                <div class="review-header">
                  <NAvatar :size="40" :src="review.userAvatar" round />
                  <div class="review-user-info">
                    <span class="user-name">{{ review.userName }}</span>
                    <NRate readonly :value="review.rating" size="small" />
                  </div>
                  <span class="review-time">{{ review.createTime }}</span>
                </div>
                <div class="review-content">{{ review.content }}</div>
                <div class="review-actions">
                  <NButton text size="small" @click="handleLike(review)">
                    <template #icon>
                      <NIcon aria-hidden="true"><ThumbsUpIcon /></NIcon>
                    </template>
                    {{ review.likeCount || 0 }}
                  </NButton>
                </div>
              </div>
            </div>
            <NEmpty v-if="!appDetail.reviews?.length" description="暂无用户评价" />
          </div>
        </NCard>
      </NGi>

      <!-- 侧边栏 -->
      <NGi>
        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <span class="section-title">应用信息</span>
          </template>
          <div class="app-info-list">
            <div class="info-item">
              <span class="info-label">开发者</span>
              <span class="info-value">{{ appDetail.developer || '官方' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">版本</span>
              <span class="info-value">{{ appDetail.version || '1.0.0' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">更新时间</span>
              <span class="info-value">{{ appDetail.updateTime || '最近' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">分类</span>
              <span class="info-value">{{ appDetail.category || '工具类' }}</span>
            </div>
          </div>
        </NCard>

        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <span class="section-title">相似应用</span>
          </template>
          <div class="similar-apps">
            <div
              v-for="app in similarApps"
              :key="app.id"
              class="similar-app-item"
              role="button"
              tabindex="0"
              @click="goToAppDetail(app.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar :size="40" :src="app.icon" />
              <div class="similar-app-info">
                <span class="similar-app-name">{{ app.name }}</span>
                <span class="similar-app-category">{{ app.category }}</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 图片预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" style="max-width: 800px">
      <NCarousel :current-index="previewIndex" :show-arrow="true">
        <div v-for="(screenshot, index) in appDetail.screenshots" :key="index" class="preview-image">
          <img :src="screenshot" alt="预览" />
        </div>
      </NCarousel>
    </NModal>
  </div>
</template>

<style scoped>
.app-detail-container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.back-bar {
  margin-bottom: 16px;
}

.app-header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.app-header {
  display: flex;
  gap: 24px;
}

.app-cover {
  flex-shrink: 0;
}

.app-basic-info {
  flex: 1;
}

.app-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.app-name {
  font-size: 24px;
  font-weight: 600;
  color: #34365f;
  margin: 0;
}

.app-meta {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 12px;
}

.app-category {
  color: #d99a39;
  background: #fbf5e9;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
}

.app-rating {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #f0a020;
}

.app-downloads {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-3);
}

.app-description {
  color: var(--text-3);
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
}

.app-actions {
  flex-shrink: 0;
  text-align: right;
}

.price-info {
  margin-bottom: 16px;
}

.price {
  font-size: 28px;
  font-weight: 600;
  color: #ff0000;
}

.price.free {
  color: #00a944;
}

.price-period {
  font-size: 14px;
  color: var(--text-3);
}

.action-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.app-screenshots-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #007bff;
}

.screenshot-carousel {
  margin-top: 16px;
}

.screenshot-item {
  cursor: pointer;
}

.screenshot-item img {
  width: 100%;
  height: 400px;
  object-fit: cover;
  border-radius: 12px;
}

.detail-grid {
  margin-bottom: 20px;
}

.detail-card,
.sidebar-card {
  border-radius: 12px;
}

.sidebar-card {
  margin-bottom: 20px;
}

.tab-content {
  padding: 16px 0;
}

.introduce-content {
  line-height: 1.8;
  color: var(--text-1);
}

.features-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.feature-item {
  display: flex;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.feature-icon {
  flex-shrink: 0;
}

.feature-content h4 {
  margin: 0 0 4px 0;
  font-size: 16px;
  font-weight: 600;
  color: #34365f;
}

.feature-content p {
  margin: 0;
  font-size: 14px;
  color: var(--text-3);
}

.review-summary {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 20px;
}

.rating-overview {
  text-align: center;
}

.rating-score {
  margin-bottom: 8px;
}

.big-score {
  font-size: 48px;
  font-weight: 600;
  color: #f0a020;
}

.total-score {
  font-size: 24px;
  color: var(--text-3);
}

.total-reviews {
  margin-top: 8px;
  color: var(--text-3);
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.review-item {
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}

.review-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.review-user-info {
  flex: 1;
}

.user-name {
  display: block;
  font-weight: 600;
  color: #34365f;
  margin-bottom: 4px;
}

.review-time {
  color: var(--text-3);
  font-size: 12px;
}

.review-content {
  color: var(--text-1);
  line-height: 1.6;
  margin-bottom: 12px;
}

.review-actions {
  display: flex;
  gap: 12px;
}

.app-info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.info-label {
  color: var(--text-3);
}

.info-value {
  color: #34365f;
  font-weight: 500;
}

.similar-apps {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.similar-app-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.3s;
}

.similar-app-item:hover {
  background: var(--hover-bg-color);
}

.similar-app-info {
  display: flex;
  flex-direction: column;
}

.similar-app-name {
  font-weight: 500;
  color: #34365f;
}

.similar-app-category {
  font-size: 12px;
  color: var(--text-3);
}

.preview-image img {
  width: 100%;
  height: auto;
}
</style>
