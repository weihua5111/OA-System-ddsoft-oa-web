/** * 应用详情页面 * 展示应用详细信息，支持安装和试用 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NCarousel,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NImage,
  NImageGroup,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchGetAppDetails, fetchInstallApp } from '@/service/api/bazaar';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

defineOptions({ name: 'BazaarDetail' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const installLoading = ref(false);

// 应用数据
const appData = ref<AppDetails | null>(null);

// 图片列表
const previewImages = ref<string[]>([]);

// 图片基础URL
const imgUrl = '/api';

// 接口类型
interface AppDetails {
  id: number;
  appName: string;
  appGroupName: string;
  appNoun: string;
  appDescription: string;
  webIcon: string;
  computerIcon: string;
  price: number | null;
  trialVersion: string;
  trialDay: number;
  isTrial: number;
  canTry: number;
}

// 计算属性
const hasPreview = computed(() => previewImages.value.length > 0);

// 方法
async function loadAppDetails() {
  const appId = route.query.id;
  if (!appId) {
    message.warning('缺少应用ID参数');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchGetAppDetails({ id: Number(appId) });
    if (res.code === 200) {
      appData.value = res.data;
      if (res.data?.computerIcon) {
        previewImages.value = res.data.computerIcon.split(',').filter(Boolean);
      }
    } else {
      message.error(res.msg || '加载应用详情失败');
    }
  } catch {
    message.error('加载应用详情失败');
  } finally {
    loading.value = false;
  }
}

async function handleInstall() {
  if (!appData.value) return;
  installLoading.value = true;
  try {
    const res = await fetchInstallApp({ appId: appData.value.id });
    if (res.code === 200) {
      message.success('安装成功');
    } else {
      message.error(res.msg || '安装失败');
    }
  } catch {
    message.error('安装失败');
  } finally {
    installLoading.value = false;
  }
}

function handleTrial() {
  message.info('试用功能开发中');
}

function openCustomerService() {
  window.open('https://chat.example.com', '_blank');
}

function formatPrice(): string {
  if (!appData.value?.price || appData.value.price === 0) return '免费';
  return `${appData.value.price}元/月`;
}

function formatTrial(): string {
  if (!appData.value?.trialDay) return '不支持试用';
  return `试用${appData.value.trialDay}天`;
}

// 生命周期
onMounted(() => {
  loadAppDetails();
});
</script>

<template>
  <div class="bazaar-detail-container">
    <NSpin :show="loading">
      <template v-if="appData">
        <!-- 顶部信息 -->
        <NCard :bordered="false" class="mb-4">
          <div class="app-header">
            <div class="app-icon">
              <img v-if="appData.webIcon" :src="imgUrl + appData.webIcon" alt="应用图标" class="icon-img" />
              <div v-else class="icon-placeholder">
                <NIcon aria-hidden="true"><i class="i-material-symbols:apps" /></NIcon>
              </div>
            </div>
            <div class="app-info">
              <div class="app-name-row">
                <span class="app-name">{{ appData.appName }}</span>
                <NTag v-if="appData.trialVersion" type="success" size="small">V{{ appData.trialVersion }}</NTag>
                <span class="app-price">{{ formatPrice() }}</span>
              </div>
              <div class="app-desc">{{ appData.appNoun }}</div>
              <NSpace>
                <NTag v-if="appData.appGroupName" type="warning">{{ appData.appGroupName }}</NTag>
              </NSpace>
            </div>
            <div class="app-actions">
              <NButton type="primary" size="large" :loading="installLoading" @click="handleInstall">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:download" /></NIcon>
                </template>
                安装
              </NButton>
              <NButton v-if="appData.isTrial === 0 && appData.trialDay" size="large" @click="handleTrial">
                {{ formatTrial() }}
              </NButton>
              <NButton size="large" @click="openCustomerService">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:chat-outline" /></NIcon>
                </template>
                在线客服
              </NButton>
            </div>
          </div>
        </NCard>

        <!-- 预览图片 -->
        <NCard v-if="hasPreview" :bordered="false" class="mb-4">
          <template #header>
            <span class="section-title">应用预览</span>
          </template>
          <NCarousel show-arrow autoplay>
            <NImageGroup>
              <div v-for="(img, index) in previewImages" :key="index" class="preview-item">
                <NImage
                  :src="imgUrl + img"
                  object-fit="contain"
                  class="preview-image"
                  :preview-src-list="previewImages.map(i => imgUrl + i)"
                />
              </div>
            </NImageGroup>
          </NCarousel>
        </NCard>

        <!-- 详细信息 -->
        <NCard :bordered="false">
          <template #header>
            <span class="section-title">软件介绍</span>
          </template>
          <div
            v-if="appData.appDescription"
            class="app-description"
            v-html="sanitizeRichTextHtml(appData.appDescription)"
          ></div>
          <NEmpty v-else description="暂无详细说明" />
        </NCard>
      </template>
      <NEmpty v-else description="应用不存在" />
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.bazaar-detail-container {
  padding: 16px;
  max-width: 1440px;
  margin: 0 auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.app-header {
  display: flex;
  align-items: center;
  gap: 20px;
}

.app-icon {
  flex-shrink: 0;

  .icon-img {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    object-fit: cover;
  }

  .icon-placeholder {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    background: #f5f5f5;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #999;
  }
}

.app-info {
  flex: 1;
  min-width: 0;

  .app-name-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }

  .app-name {
    font-size: 20px;
    font-weight: 600;
    color: #333;
  }

  .app-price {
    font-size: 16px;
    font-weight: 600;
    color: #ff4d4f;
  }

  .app-desc {
    font-size: 14px;
    color: #666;
    margin-bottom: 12px;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
}

.app-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #007bff;
}

.preview-item {
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fafafa;
  border-radius: 8px;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
}

.app-description {
  font-size: 14px;
  line-height: 1.8;
  color: #333;

  :deep(p) {
    margin-bottom: 12px;
  }

  :deep(img) {
    max-width: 100%;
    height: auto;
  }
}
</style>
