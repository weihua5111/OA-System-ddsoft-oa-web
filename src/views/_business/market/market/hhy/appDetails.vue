<template>
  <div class="details-container">
    <!-- 返回按钮 -->
    <n-button quaternary @click="goBack" class="back-btn">
      <template #icon><n-icon aria-hidden="true"><arrow-back-icon /></n-icon></template>
      返回
    </n-button>

    <!-- 主要内容 -->
    <div class="content-layout">
      <!-- 左侧截图轮播 -->
      <div class="left-section">
        <n-card class="carousel-card" :bordered="false">
          <n-carousel :interval="3000" effect="card" show-arrow>
            <div class="carousel-item" v-for="i in 4" :key="i">
              <div class="screenshot-placeholder">
                <n-icon size="64" color="#ccc" aria-hidden="true"><image-icon /></n-icon>
                <span>应用截图 {{ i }}</span>
              </div>
            </div>
          </n-carousel>
        </n-card>

        <!-- 详细信息 -->
        <n-card class="info-card" :bordered="false">
          <template #header>应用信息</template>
          <n-descriptions :column="1" label-placement="left">
            <n-descriptions-item label="开发者">某某科技有限公司</n-descriptions-item>
            <n-descriptions-item label="版本">1.0.0</n-descriptions-item>
            <n-descriptions-item label="更新日期">2026-03-15</n-descriptions-item>
            <n-descriptions-item label="安装量">1,256 次</n-descriptions-item>
            <n-descriptions-item label="评分">
              <n-rate :value="4.8" readonly />
            </n-descriptions-item>
          </n-descriptions>
        </n-card>
      </div>

      <!-- 右侧应用信息 -->
      <div class="right-section">
        <n-card class="app-info-card" :bordered="false">
          <div class="app-header">
            <div class="app-icon-large">{{ appData.icon }}</div>
            <div class="app-basic">
              <h2 class="app-name">{{ appData.name }}</h2>
              <p class="app-category">
                <n-tag type="info" size="small">{{ appData.category }}</n-tag>
              </p>
            </div>
          </div>

          <n-divider />

          <div class="app-desc">
            <h4>应用简介</h4>
            <p>{{ appData.description }}</p>
          </div>

          <n-divider />

          <div class="app-price">
            <div class="price-info">
              <span class="price-label">价格：</span>
              <span class="price-value" :class="{ free: appData.price === 0 }">
                {{ appData.price === 0 ? '免费' : `¥${appData.price}` }}
              </span>
            </div>
          </div>

          <div class="app-buttons">
            <n-button type="primary" size="large" block @click="handleInstall">
              <template #icon><n-icon aria-hidden="true"><download-icon /></n-icon></template>
              {{ appData.price === 0 ? '免费安装' : '立即购买' }}
            </n-button>
            <n-button size="large" block @click="handleTrial" v-if="appData.price > 0">
              <template #icon><n-icon aria-hidden="true"><play-icon /></n-icon></template>
              免费试用7天
            </n-button>
            <n-space justify="space-between">
              <n-button quaternary @click="handleFavorite">
                <template #icon><n-icon aria-hidden="true"><heart-icon /></n-icon></template>
                收藏
              </n-button>
              <n-button quaternary @click="handleShare">
                <template #icon><n-icon aria-hidden="true"><share-icon /></n-icon></template>
                分享
              </n-button>
            </n-space>
          </div>
        </n-card>

        <!-- 资质认证 -->
        <n-card class="cert-card" :bordered="false">
          <template #header>资质认证</template>
          <n-space vertical>
            <n-tag type="success">
              <template #icon><n-icon aria-hidden="true"><shield-icon /></n-icon></template>
              官方认证
            </n-tag>
            <n-tag type="info">
              <template #icon><n-icon aria-hidden="true"><checkmark-icon /></n-icon></template>
              安全检测通过
            </n-tag>
          </n-space>
        </n-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NButton, NIcon, NCarousel, NRate, NTag, NDivider,
  NDescriptions, NDescriptionsItem, NSpace, useMessage
} from 'naive-ui';
;

const router = useRouter();
const message = useMessage();

const appData = reactive({
  id: 'a1',
  name: '企业CRM系统',
  icon: '📊',
  category: '企业管理',
  description: '客户关系管理全流程解决方案，帮助企业高效管理客户信息、销售过程和售后服务。系统功能完善，操作简便，支持多终端访问。',
  rating: 4.8,
  installCount: 1256,
  price: 0
});

const goBack = () => {
  router.back();
};

const handleInstall = () => {
  message.success('安装成功！');
};

const handleTrial = () => {
  message.info('正在创建试用实例...');
};

const handleFavorite = () => {
  message.success('已添加到收藏');
};

const handleShare = () => {
  message.info('分享链接已复制到剪贴板');
};
</script>

<style scoped>
.details-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.back-btn {
  margin-bottom: 16px;
}

.content-layout {
  display: flex;
  gap: 20px;
}

.left-section {
  width: 500px;
  flex-shrink: 0;
}

.right-section {
  flex: 1;
  min-width: 0;
}

.carousel-card,
.info-card,
.app-info-card,
.cert-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.carousel-item {
  padding: 20px;
}

.screenshot-placeholder {
  height: 300px;
  background: #f9fafb;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #999;
}

.app-header {
  display: flex;
  gap: 20px;
  align-items: center;
}

.app-icon-large {
  font-size: 72px;
}

.app-basic {
  flex: 1;
}

.app-name {
  margin: 0 0 8px;
  font-size: 24px;
  color: #333;
}

.app-category {
  margin: 0;
}

.app-desc h4 {
  margin: 0 0 8px;
  color: #333;
}

.app-desc p {
  margin: 0;
  color: #666;
  line-height: 1.6;
}

.app-price {
  padding: 16px 0;
}

.price-info {
  display: flex;
  align-items: baseline;
}

.price-label {
  color: #666;
}

.price-value {
  font-size: 28px;
  font-weight: 700;
  color: #667eea;
}

.price-value.free {
  color: #18a058;
}

.app-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
