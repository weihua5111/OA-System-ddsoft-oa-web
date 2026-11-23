<script setup lang="ts">
/**
 * 快捷应用详情页面
 * @description 展示快捷应用的详细信息和包含的应用列表
 */
import { defineOptions } from 'vue';
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NBadge, NCard, NCarousel, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';
import { type Application, type QuickApp, fetchQuickAppDetail } from '@/service/api/freeflow';
// 20261004-chenweihua：linkUrl 由后台配置，直开会执行 javascript:/data: 载荷，改走协议白名单
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';

defineOptions({ name: 'FreeFlowQuickAppDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// ==================== 类型定义 ====================
/** 快捷应用详情响应 */
interface QuickAppDetailResponse {
  id?: string;
  appList?: string;
  img?: string;
  title?: string;
  [key: string]: any;
}

// ==================== 状态 ====================
const loading = ref(false);

/** 快捷应用基本信息 */
const appInfo = ref<QuickAppDetailResponse>({});

/** 应用列表 */
const appList = ref<Application[]>([]);

/** 轮播图片列表 */
const imageList = ref<string[]>([]);

// ==================== 方法 ====================

/**
 * 加载快捷应用详情
 */
async function loadData() {
  const id = route.query.id as string;
  if (!id) {
    message.warning('缺少应用ID参数');
    router.back();
    return;
  }

  loading.value = true;
  try {
    const res = await fetchQuickAppDetail(id);
    const data = res.data as QuickAppDetailResponse;

    appInfo.value = data;

    // 解析应用列表（JSON字符串）
    const appListStr = data.appList;
    if (appListStr) {
      try {
        appList.value = JSON.parse(appListStr) || [];
      } catch {
        appList.value = [];
      }
    }

    // 处理轮播图片
    const imgStr = data.img;
    if (imgStr) {
      imageList.value = imgStr.split(',').filter(Boolean);
    }
  } catch {
    message.error('加载快捷应用详情失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 打开应用
 */
function openApp(app: Application) {
  if (!app.id) return;

  switch (app.linkType) {
    case 'url':
      if (app.linkUrl) {
        if (!safeOpenUrl(app.linkUrl, '_blank')) {
          message.error('应用地址不合法，已拦截');
        }
      }
      break;
    case 'bussProcess':
      if (app.busFlowId) {
        router.push(`/workflow/freeflow/apply?procId=${app.busFlowId}`);
      }
      break;
    default:
      router.push(`/workflow/freeflow/app-detail?id=${app.id}`);
  }
}

/**
 * 获取应用图标URL
 */
function getAppIconUrl(iconPath?: string): string {
  if (!iconPath) return '/placeholder.png';
  if (iconPath.startsWith('http')) return iconPath;
  return `/api${iconPath}`;
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="freeflow-quick-app-detail h-full overflow-auto p-4">
    <NSpin :show="loading">
      <!-- 轮播图区域 -->
      <div v-if="imageList.length > 0" class="mb-4">
        <NCarousel autoplay>
          <div v-for="(img, index) in imageList" :key="index" class="carousel-item">
            <img :src="getAppIconUrl(img)" alt="" class="carousel-image" />
          </div>
        </NCarousel>
      </div>

      <NCard :bordered="false">
        <!-- 标题 -->
        <div v-if="appInfo.title" class="mb-4 text-xl font-bold">
          {{ appInfo.title }}
        </div>

        <!-- 应用列表 -->
        <NGrid v-if="appList.length > 0" :cols="5" :x-gap="16" :y-gap="16">
          <NGi v-for="app in appList" :key="app.id">
            <div
              class="app-card"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                <NAvatar :src="getAppIconUrl(app.webIcon)" :size="54" round fallback-src="/placeholder.png" />
              </NBadge>
              <div class="app-info">
                <div class="app-name">{{ app.appName || app.name }}</div>
                <div class="app-desc">{{ app.appNoun || '-' }}</div>
              </div>
            </div>
          </NGi>
        </NGrid>

        <NEmpty v-else description="暂无应用数据" />
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.carousel-item {
  height: 150px;
  border-radius: 12px;
  overflow: hidden;
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.app-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.app-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  transform: translateY(-4px);
}

.app-info {
  margin-top: 12px;
  text-align: center;
  width: 100%;
}

.app-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
