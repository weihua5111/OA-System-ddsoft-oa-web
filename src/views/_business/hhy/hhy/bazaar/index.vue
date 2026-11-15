<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NCarousel,
  NCol,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NPagination,
  NRow,
  NSelect,
  NSpace,
  NSpin,
  NTab,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  AppsOutline,
  ColorPaletteOutline,
  DocumentTextOutline,
  DownloadOutline,
  GitNetworkOutline,
  PricetagsOutline,
  SearchOutline,
  StarOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { fetchAppCategoryList, fetchAppDetail, fetchAppList, fetchAppRanking } from '@/service/api/market/hhy';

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

<template>
  <div class="bazaar-container">
    <NRow :gutter="16" class="top-section">
      <!-- 左侧：轮播图 + 快速入口 -->
      <NCol :span="17">
        <NCard class="carousel-card" :bordered="false">
          <template #header-extra>
            <NButton text type="primary" @click="handleSearch">
              <template #icon><NIcon :component="SearchOutline" aria-hidden="true" /></template>
              搜索应用
            </NButton>
          </template>
          <NCarousel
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
              role="button"
              tabindex="0"
              @click="handleBannerClick(banner)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <img :src="banner.imageUrl" :alt="banner.title" class="carousel-image" />
              <div class="carousel-overlay">
                <div class="banner-title">{{ banner.title }}</div>
                <div class="banner-desc">{{ banner.description }}</div>
              </div>
            </div>
          </NCarousel>
        </NCard>

        <!-- 快捷入口图标 -->
        <NGrid :cols="5" :x-gap="12" :y-gap="12" class="quick-entry">
          <NGi v-for="item in quickEntries" :key="item.key">
            <div
              class="quick-entry-item"
              role="button"
              tabindex="0"
              @click="handleQuickEntry(item)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NBadge :value="item.badge" :max="99" :show="!!item.badge">
                <NIcon size="32" :component="item.icon" :color="item.color" aria-hidden="true" />
              </NBadge>
              <span class="quick-entry-label">{{ item.label }}</span>
            </div>
          </NGi>
        </NGrid>
      </NCol>

      <!-- 右侧：排行榜 + 最新应用 -->
      <NCol :span="7">
        <!-- 排行榜 -->
        <NCard :bordered="false" class="ranking-card">
          <template #header>
            <NTabs v-model:value="rankingType" size="small" @update:value="loadRanking">
              <NTab name="download">下载榜</NTab>
              <NTab name="rating">评分榜</NTab>
              <NTab name="new">新品榜</NTab>
            </NTabs>
          </template>
          <NSpin :show="rankingLoading">
            <div class="ranking-list">
              <div
                v-for="(app, index) in rankingList"
                :key="app.id"
                class="ranking-item"
                :class="[{ top: index < 3 }]"
                role="button"
                tabindex="0"
                @click="goDetail(app.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="ranking-badge">
                  <NTag v-if="index === 0" type="warning" size="small">🥇</NTag>
                  <NTag v-else-if="index === 1" type="info" size="small">🥈</NTag>
                  <NTag v-else-if="index === 2" type="default" size="small">🥉</NTag>
                  <span v-else class="rank-num">{{ index + 1 }}</span>
                </div>
                <NAvatar :size="36" :src="app.appIcon" @error="handleImgError" />
                <div class="ranking-info">
                  <div class="ranking-name">{{ app.appName }}</div>
                  <div class="ranking-meta">
                    <span v-if="rankingType === 'download'">
                      <NIcon :component="DownloadOutline" aria-hidden="true" />
                      {{ formatCount(app.downloadCount) }}
                    </span>
                    <span v-else-if="rankingType === 'rating'">
                      <NIcon :component="StarOutline" aria-hidden="true" />
                      {{ formatRating(app.rating) }}
                    </span>
                    <span v-else>
                      <NIcon :component="TimeOutline" aria-hidden="true" />
                      {{ app.createTime?.slice(0, 10) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </NSpin>
        </NCard>

        <!-- 我的应用 -->
        <NCard :bordered="false" class="my-apps-card">
          <template #header>
            <span class="section-title">我的应用</span>
            <NButton text type="primary" size="small" @click="$router.push('/hhy/app/management')">管理</NButton>
          </template>
          <NSpin :show="myAppsLoading">
            <div v-if="myApps.length > 0" class="my-apps-list">
              <div
                v-for="app in myApps"
                :key="app.id"
                class="my-app-item"
                role="button"
                tabindex="0"
                @click="goDetail(app.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <NAvatar :size="32" :src="app.appIcon" @error="handleImgError" />
                <span class="my-app-name">{{ app.appName }}</span>
                <NTag size="tiny" :type="app.status === 'installed' ? 'success' : 'default'">
                  {{ app.status === 'installed' ? '已装' : '试用' }}
                </NTag>
              </div>
            </div>
            <NEmpty v-else description="暂无已安装应用" size="small" />
          </NSpin>
        </NCard>

        <!-- 应用分类 Tab -->
        <NCard :bordered="false" class="app-tabs-card">
          <template #header>
            <NTabs v-model:value="activeTab" @update:value="handleTabChange">
              <NTab name="all">全部应用</NTab>
              <NTab v-for="cat in categoryList" :key="cat.id" :name="cat.id">
                {{ cat.categoryName }}
              </NTab>
            </NTabs>
          </template>
          <template #header-extra>
            <NSpace>
              <NSelect
                v-model:value="sortBy"
                :options="sortOptions"
                size="small"
                style="width: 120px"
                @update:value="loadAppList"
              />
              <NButton size="small" @click="$router.push('/hhy/app/management')">
                <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
                发布应用
              </NButton>
            </NSpace>
          </template>

          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi v-for="app in appList" :key="app.id">
              <div
                class="app-card"
                role="button"
                tabindex="0"
                @click="goDetail(app.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="app-card-header">
                  <NAvatar :size="48" :src="app.appIcon" @error="handleImgError" />
                  <div class="app-card-info">
                    <div class="app-card-name">{{ app.appName }}</div>
                    <div class="app-card-version">v{{ app.version || '1.0.0' }}</div>
                  </div>
                  <NBadge
                    v-if="app.price && app.price > 0"
                    :value="`¥${app.price}`"
                    type="warning"
                    :offset="[10, -10]"
                  />
                </div>
                <div class="app-card-desc">{{ app.appDesc || '暂无描述' }}</div>
                <div class="app-card-footer">
                  <span class="app-card-meta">
                    <NIcon :component="DownloadOutline" aria-hidden="true" />
                    {{ formatCount(app.downloadCount) }}
                  </span>
                  <span class="app-card-meta">
                    <NIcon :component="StarOutline" aria-hidden="true" />
                    {{ formatRating(app.rating) }}
                  </span>
                  <NButton size="tiny" :type="app.installed ? 'default' : 'primary'" @click.stop="handleInstall(app)">
                    {{ app.installed ? '已装' : '安装' }}
                  </NButton>
                </div>
              </div>
            </NGi>
          </NGrid>

          <div class="pagination-wrapper">
            <NPagination v-model:page="pageNo" :page-count="totalPages" @update:page="loadAppList" />
          </div>
        </NCard>
      </NCol>
    </NRow>
  </div>
</template>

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
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.quick-entry-item:hover {
  background: #f0f1f3;
}

.quick-entry-label {
  font-size: 12px;
  color: var(--text-2);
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
  color: var(--text-3);
}

.ranking-info {
  flex: 1;
  min-width: 0;
}

.ranking-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ranking-meta {
  font-size: 11px;
  color: var(--text-3);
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
  color: var(--text-1);
}

.app-tabs-card {
  border-radius: 12px;
}

.app-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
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
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card-version {
  font-size: 12px;
  color: var(--text-3);
}

.app-card-desc {
  font-size: 12px;
  color: var(--text-2);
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
  color: var(--text-3);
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
