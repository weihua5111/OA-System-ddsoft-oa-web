<template>
  <div class="bazaar-container">
    <n-row :gutter="16" class="top-section">
      <!-- 左侧：轮播图 + 快速入口 -->
      <n-col :span="17">
        <n-card class="carousel-card" :bordered="false">
          <template #header-extra>
            <n-button text type="primary" @click="handleSearch">
              <template #icon><n-icon :component="SearchOutline" aria-hidden="true" /></template>
              搜索应用
            </n-button>
          </template>
          <n-carousel
            :interval="4000"
            autoplay
            effect="card"
            :show-arrow="bannerList.length > 1"
            :show-dots="bannerList.length > 1"
          >
            <div
              v-for="banner in bannerList"
              :key="banner.id"
              class="carousel-item"
              @click="handleBannerClick(banner)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <img :src="banner.imageUrl" :alt="banner.title" class="carousel-image" />
              <div class="carousel-overlay">
                <div class="banner-title">{{ banner.title }}</div>
                <div class="banner-desc">{{ banner.description }}</div>
              </div>
            </div>
          </n-carousel>
        </n-card>

        <!-- 快捷入口图标 -->
        <n-grid :cols="5" :x-gap="12" :y-gap="12" class="quick-entry">
          <n-gi v-for="item in quickEntries" :key="item.key">
            <div class="quick-entry-item" @click="handleQuickEntry(item)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <n-badge :value="item.badge" :max="99" :show="!!item.badge">
                <n-icon size="32" :component="item.icon" :color="item.color" aria-hidden="true" />
              </n-badge>
              <span class="quick-entry-label">{{ item.label }}</span>
            </div>
          </n-gi>
        </n-grid>
      </n-col>

      <!-- 右侧：排行榜 + 最新应用 -->
      <n-col :span="7">
        <!-- 排行榜 -->
        <n-card :bordered="false" class="ranking-card">
          <template #header>
            <n-tabs v-model:value="rankingType" size="small" @update:value="loadRanking">
              <n-tab name="download">下载榜</n-tab>
              <n-tab name="rating">评分榜</n-tab>
              <n-tab name="new">新品榜</n-tab>
            </n-tabs>
          </template>
          <n-spin :show="rankingLoading">
            <div class="ranking-list">
              <div
                v-for="(app, index) in rankingList"
                :key="app.id"
                :class="['ranking-item', { top: index < 3 }]"
                @click="goDetail(app.id)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <div class="ranking-badge">
                  <n-tag v-if="index === 0" type="warning" size="small">🥇</n-tag>
                  <n-tag v-else-if="index === 1" type="info" size="small">🥈</n-tag>
                  <n-tag v-else-if="index === 2" type="default" size="small">🥉</n-tag>
                  <span v-else class="rank-num">{{ index + 1 }}</span>
                </div>
                <n-avatar :size="36" :src="app.appIcon" @error="handleImgError" />
                <div class="ranking-info">
                  <div class="ranking-name">{{ app.appName }}</div>
                  <div class="ranking-meta">
                    <span v-if="rankingType === 'download'">
                      <n-icon :component="DownloadOutline" aria-hidden="true" /> {{ formatCount(app.downloadCount) }}
                    </span>
                    <span v-else-if="rankingType === 'rating'">
                      <n-icon :component="StarOutline" aria-hidden="true" /> {{ formatRating(app.rating) }}
                    </span>
                    <span v-else>
                      <n-icon :component="TimeOutline" aria-hidden="true" /> {{ app.createTime?.slice(0, 10) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </n-spin>
        </n-card>

        <!-- 我的应用 -->
        <n-card :bordered="false" class="my-apps-card">
          <template #header>
            <span class="section-title">我的应用</span>
            <n-button text type="primary" size="small" @click="$router.push('/hhy/app/management')">
              管理
            </n-button>
          </template>
          <n-spin :show="myAppsLoading">
            <div v-if="myApps.length > 0" class="my-apps-list">
              <div v-for="app in myApps" :key="app.id" class="my-app-item" @click="goDetail(app.id)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <n-avatar :size="32" :src="app.appIcon" @error="handleImgError" />
                <span class="my-app-name">{{ app.appName }}</span>
                <n-tag size="tiny" :type="app.status === 'installed' ? 'success' : 'default'">
                  {{ app.status === 'installed' ? '已装' : '试用' }}
                </n-tag>
              </div>
            </div>
            <n-empty v-else description="暂无已安装应用" size="small" />
          </n-spin>
        </n-card>

    <!-- 应用分类 Tab -->
    <n-card :bordered="false" class="app-tabs-card">
      <template #header>
        <n-tabs v-model:value="activeTab" @update:value="handleTabChange">
          <n-tab name="all">全部应用</n-tab>
          <n-tab v-for="cat in categoryList" :key="cat.id" :name="cat.id">
            {{ cat.categoryName }}
          </n-tab>
        </n-tabs>
      </template>
      <template #header-extra>
        <n-space>
          <n-select
            v-model:value="sortBy"
            :options="sortOptions"
            size="small"
            style="width: 120px"
            @update:value="loadAppList"
          />
          <n-button size="small" @click="$router.push('/hhy/app/management')">
            <template #icon><n-icon :component="AddOutline" aria-hidden="true" /></template>
            发布应用
          </n-button>
        </n-space>
      </template>

      <n-grid :cols="4" :x-gap="16" :y-gap="16">
        <n-gi v-for="app in appList" :key="app.id">
          <div class="app-card" @click="goDetail(app.id)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="app-card-header">
              <n-avatar :size="48" :src="app.appIcon" @error="handleImgError" />
              <div class="app-card-info">
                <div class="app-card-name">{{ app.appName }}</div>
                <div class="app-card-version">v{{ app.version || '1.0.0' }}</div>
              </div>
              <n-badge
                v-if="app.price && app.price > 0"
                :value="`¥${app.price}`"
                type="warning"
                :offset="[10, -10]"
              />
            </div>
            <div class="app-card-desc">{{ app.appDesc || '暂无描述' }}</div>
            <div class="app-card-footer">
              <span class="app-card-meta">
                <n-icon :component="DownloadOutline" aria-hidden="true" />
                {{ formatCount(app.downloadCount) }}
              </span>
              <span class="app-card-meta">
                <n-icon :component="StarOutline" aria-hidden="true" />
                {{ formatRating(app.rating) }}
              </span>
              <n-button
                size="tiny"
                :type="app.installed ? 'default' : 'primary'"
                @click.stop="handleInstall(app)"
              >
                {{ app.installed ? '已装' : '安装' }}
              </n-button>
            </div>
          </div>
        </n-gi>
      </n-grid>

      <div class="pagination-wrapper">
        <n-pagination
          v-model:page="pageNo"
          :page-count="totalPages"
          @update:page="loadAppList"
        />
      </div>
    </n-card>
      </n-col>
    </n-row>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NCarousel, NGrid, NGi, NRow, NCol, NIcon, NAvatar, NBadge, NTag,
  NButton, NEmpty, NSpin, NPagination, NSpace, NSelect, NTabs, NTab
} from 'naive-ui';
;
import {
  fetchAppList,
  fetchAppDetail,
  fetchAppCategoryList,
  fetchAppRanking
} from '@/service/api/market/hhy';
import { useDialog, useMessage } from 'naive-ui';
import {
  AppsOutline,
  DocumentTextOutline,
  GitNetworkOutline,
  ColorPaletteOutline,
  PricetagsOutline,
  DownloadOutline,
  StarOutline,
  TimeOutline,
  SearchOutline,
  AddOutline
} from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================
const bannerList = ref<any[]>([]);
const quickEntries = ref([
  { key: 'app', label: '应用市场', icon: AppsOutline, color: '#667eea' },
  { key: 'form', label: '表单市场', icon: DocumentTextOutline, color: '#f59e0b' },
  { key: 'process', label: '流程市场', icon: GitNetworkOutline, color: '#10b981' },
  { key: 'template', label: '模板中心', icon: ColorPaletteOutline, color: '#ef4444' },
  { key: 'price', label: '价格方案', icon: PricetagsOutline, color: '#8b5cf6' }
]);

const activeTab = ref('all');
const rankingType = ref('download');
const rankingLoading = ref(false);
const myAppsLoading = ref(false);
const rankingList = ref<any[]>([]);
const myApps = ref<any[]>([]);
const categoryList = ref<any[]>([]);

const appList = ref<any[]>([]);
const pageNo = ref(1);
const pageSize = ref(20);
const totalPages = ref(1);
const sortBy = ref('download');
const sortOptions = [
  { label: '下载量', value: 'download' },
  { label: '评分最高', value: 'rating' },
  { label: '最新发布', value: 'new' }
];

// ==================== 方法 ====================
const loadBanner = async () => {
  bannerList.value = [
    {
      id: '1',
      title: '海合云应用市场',
      description: '海量精品应用，即装即用',
      imageUrl: 'https://picsum.photos/800/300?random=1'
    },
    {
      id: '2',
      title: 'Flowable 工作流引擎',
      description: '企业级流程自动化平台',
      imageUrl: 'https://picsum.photos/800/300?random=2'
    },
    {
      id: '3',
      title: '低代码开发平台',
      description: '拖拽式表单设计，零代码开发',
      imageUrl: 'https://picsum.photos/800/300?random=3'
    }
  ];
};

const loadRanking = async () => {
  rankingLoading.value = true;
  try {
    const res = await fetchAppRanking({ type: rankingType.value, pageSize: 10 });
    rankingList.value = res?.data?.list || [];
  } catch (e) {
    rankingList.value = [];
  } finally {
    rankingLoading.value = false;
  }
};

const loadMyApps = async () => {
  myAppsLoading.value = true;
  try {
    const res = await fetchAppList({ pageSize: 5 });
    myApps.value = res?.data?.records?.slice(0, 5) || [];
  } catch (e) {
    myApps.value = [];
  } finally {
    myAppsLoading.value = false;
  }
};

const loadCategory = async () => {
  try {
    const res = await fetchAppCategoryList();
    categoryList.value = res?.data || [];
  } catch (e) {
    categoryList.value = [];
  }
};

const loadAppList = async () => {
  try {
    const res = await fetchAppList({
      keyword: '',
      categoryId: activeTab.value !== 'all' ? activeTab.value : undefined,
      sortBy: sortBy.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    appList.value = res?.data?.records || [];
    totalPages.value = res?.data?.pages || 1;
  } catch (e) {
    appList.value = [];
  }
};

const handleTabChange = () => {
  pageNo.value = 1;
  loadAppList();
};

const handleBannerClick = (banner: any) => {
  router.push(`/hhy/app/detail/${banner.id}`);
};

const handleQuickEntry = (item: any) => {
  router.push(`/hhy/${item.key}`);
};

const handleSearch = () => {
  router.push('/hhy/app/search');
};

const goDetail = (id: string) => {
  router.push(`/hhy/app/detail/${id}`);
};

const handleInstall = (app: any) => {
  if (app.installed) return;
  dialog.info({
    title: '安装应用',
    content: `确定安装「${app.appName}」吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success('安装请求已提交，请到后台确认');
    }
  });
};

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
};

const formatRating = (rating?: number) => {
  return rating?.toFixed(1) || '0.0';
};

const handleImgError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=App';
};

onMounted(() => {
  loadBanner();
  loadRanking();
  loadMyApps();
  loadCategory();
  loadAppList();
});
</script>

<style scoped>
.bazaar-container {
  padding: 16px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.top-section {
  margin-bottom: 16px;
}

.carousel-card {
  margin-bottom: 12px;
  border-radius: 12px;
}

.carousel-item {
  position: relative;
  height: 300px;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carousel-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
}

.banner-title {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 4px;
}

.banner-desc {
  font-size: 14px;
  opacity: 0.9;
}

.quick-entry {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px;
}

.quick-entry-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.quick-entry-item:hover {
  background: #f0f1f3;
}

.quick-entry-label {
  font-size: 12px;
  color: #666;
}

.ranking-card,
.my-apps-card {
  border-radius: 12px;
  margin-bottom: 12px;
}

.ranking-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}

.ranking-item:hover {
  background: var(--surface-bg-color);
}

.ranking-item.top {
  background: #fffbeb;
}

.ranking-badge {
  width: 24px;
  text-align: center;
}

.rank-num {
  font-size: 14px;
  font-weight: 600;
  color: #999;
}

.ranking-info {
  flex: 1;
  min-width: 0;
}

.ranking-name {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ranking-meta {
  font-size: 11px;
  color: #999;
  display: flex;
  align-items: center;
  gap: 4px;
}

.my-apps-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.my-app-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px;
  border-radius: 6px;
  cursor: pointer;
}

.my-app-item:hover {
  background: var(--surface-bg-color);
}

.my-app-name {
  flex: 1;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-title {
  font-weight: 600;
  font-size: 14px;
  color: #333;
}

.app-tabs-card {
  border-radius: 12px;
}

.app-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid #f0f0f0;
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.app-card:hover {
  border-color: #667eea;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.15);
  transform: translateY(-2px);
}

.app-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  position: relative;
}

.app-card-info {
  flex: 1;
  min-width: 0;
}

.app-card-name {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card-version {
  font-size: 12px;
  color: #999;
}

.app-card-desc {
  font-size: 12px;
  color: #666;
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  flex: 1;
}

.app-card-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid #f5f5f5;
}

.app-card-meta {
  font-size: 12px;
  color: #999;
  display: flex;
  align-items: center;
  gap: 2px;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
</style>
