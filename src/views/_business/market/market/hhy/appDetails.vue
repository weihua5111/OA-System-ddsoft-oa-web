<script setup lang="ts">
import { reactive } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCarousel,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NIcon,
  NRate,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';

const router = useRouter();
const message = useMessage();

const appData = reactive({
  id: 'a1',
  name: '企业CRM系统',
  icon: '📊',
  category: '企业管理',
  description:
    '客户关系管理全流程解决方案，帮助企业高效管理客户信息、销售过程和售后服务。系统功能完善，操作简便，支持多终端访问。',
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

<template>
  <div class="details-container">
    <!-- 返回按钮 -->
    <NButton quaternary class="back-btn" @click="goBack">
      <template #icon>
        <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
      </template>
      返回
    </NButton>

    <!-- 主要内容 -->
    <div class="content-layout">
      <!-- 左侧截图轮播 -->
      <div class="left-section">
        <NCard class="carousel-card" :bordered="false">
          <NCarousel :interval="3000" effect="card" show-arrow>
            <div v-for="i in 4" :key="i" class="carousel-item">
              <div class="screenshot-placeholder">
                <NIcon size="64" color="#ccc" aria-hidden="true"><ImageIcon /></NIcon>
                <span>应用截图 {{ i }}</span>
              </div>
            </div>
          </NCarousel>
        </NCard>

        <!-- 详细信息 -->
        <NCard class="info-card" :bordered="false">
          <template #header>应用信息</template>
          <NDescriptions :column="1" label-placement="left">
            <NDescriptionsItem label="开发者">某某科技有限公司</NDescriptionsItem>
            <NDescriptionsItem label="版本">1.0.0</NDescriptionsItem>
            <NDescriptionsItem label="更新日期">2026-03-15</NDescriptionsItem>
            <NDescriptionsItem label="安装量">1,256 次</NDescriptionsItem>
            <NDescriptionsItem label="评分">
              <NRate :value="4.8" readonly />
            </NDescriptionsItem>
          </NDescriptions>
        </NCard>
      </div>

      <!-- 右侧应用信息 -->
      <div class="right-section">
        <NCard class="app-info-card" :bordered="false">
          <div class="app-header">
            <div class="app-icon-large">{{ appData.icon }}</div>
            <div class="app-basic">
              <h2 class="app-name">{{ appData.name }}</h2>
              <p class="app-category">
                <NTag type="info" size="small">{{ appData.category }}</NTag>
              </p>
            </div>
          </div>

          <NDivider />

          <div class="app-desc">
            <h4>应用简介</h4>
            <p>{{ appData.description }}</p>
          </div>

          <NDivider />

          <div class="app-price">
            <div class="price-info">
              <span class="price-label">价格：</span>
              <span class="price-value" :class="{ free: appData.price === 0 }">
                {{ appData.price === 0 ? '免费' : `¥${appData.price}` }}
              </span>
            </div>
          </div>

          <div class="app-buttons">
            <NButton type="primary" size="large" block @click="handleInstall">
              <template #icon>
                <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
              </template>
              {{ appData.price === 0 ? '免费安装' : '立即购买' }}
            </NButton>
            <NButton v-if="appData.price > 0" size="large" block @click="handleTrial">
              <template #icon>
                <NIcon aria-hidden="true"><PlayIcon /></NIcon>
              </template>
              免费试用7天
            </NButton>
            <NSpace justify="space-between">
              <NButton quaternary @click="handleFavorite">
                <template #icon>
                  <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                </template>
                收藏
              </NButton>
              <NButton quaternary @click="handleShare">
                <template #icon>
                  <NIcon aria-hidden="true"><ShareIcon /></NIcon>
                </template>
                分享
              </NButton>
            </NSpace>
          </div>
        </NCard>

        <!-- 资质认证 -->
        <NCard class="cert-card" :bordered="false">
          <template #header>资质认证</template>
          <NSpace vertical>
            <NTag type="success">
              <template #icon>
                <NIcon aria-hidden="true"><ShieldIcon /></NIcon>
              </template>
              官方认证
            </NTag>
            <NTag type="info">
              <template #icon>
                <NIcon aria-hidden="true"><CheckmarkIcon /></NIcon>
              </template>
              安全检测通过
            </NTag>
          </NSpace>
        </NCard>
      </div>
    </div>
  </div>
</template>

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
  background: var(--fill-2);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--text-3);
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
  color: var(--text-1);
}

.app-category {
  margin: 0;
}

.app-desc h4 {
  margin: 0 0 8px;
  color: var(--text-1);
}

.app-desc p {
  margin: 0;
  color: var(--text-2);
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
  color: var(--text-2);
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
