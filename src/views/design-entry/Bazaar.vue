/**
 * 应用市场页面
 * 提供应用浏览、安装、排序推荐等功能
 */
<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCol,
  NEmpty,
  NGrid,
  NGridItem,
  NImage,
  NInput,
  NPagination,
  NSpin,
  NSpinProps,
  NTag,
  NTabPane,
  NTabs,
  NSpace,
  useMessage
} from 'naive-ui';
import { fetchGetBazaarList, fetchGetBazaarTabList, fetchInstallApp } from '@/service/api/bazaar';

defineOptions({ name: 'Bazaar' });

interface AppItem {
  id: number;
  appName: string;
  appGroupName: string;
  appNoun: string;
  webIcon: string;
  price: number | null;
  trialVersion: string;
  twoLevelApp: boolean;
  createTime: string;
}

interface TabItem {
  id: string;
  tab: string;
}

interface CarouselImage {
  img: string;
  imgUrl?: string;
}

const message = useMessage();

// 状态
const loading = ref(false);
const tabLoading = ref(false);
const carouselLoading = ref(false);
const installModalVisible = ref(false);
const selectedApp = shallowRef<AppItem | null>(null);

// 搜索
const searchValue = ref('');

// Tab分类
const activeTab = ref('0');
const tabsList = ref<TabItem[]>([{ id: '0', tab: '全部应用' }]);

// 排行列表Tab
const activeRankTab = ref('boutique');
const rankTabs = [
  { key: 'boutique', tab: '精品应用' },
  { key: 'recommend', tab: '小编推荐' }
];

// 分页
const pageNo = ref(1);
const pageSize = ref(20);
const total = ref(0);

// 数据
const appList = ref<AppItem[]>([]);
const rankList = ref<AppItem[]>([]);
const carouselList = ref<CarouselImage[]>([]);

// 图片基础URL
const imgUrl = '/api';

// 计算属性
const filteredAppList = computed(() => {
  if (!searchValue.value) return appList.value;
  const keyword = searchValue.value.toLowerCase();
  return appList.value.filter(
    app =>
      app.appName.toLowerCase().includes(keyword) ||
      app.appGroupName.toLowerCase().includes(keyword)
  );
});

// 方法
async function loadTabs() {
  try {
    const res = await fetchGetBazaarTabList();
    if (res.code === 200) {
      res.data?.forEach((item: { id: string; groupName: string }) => {
        tabsList.value.push({ id: item.id, tab: item.groupName });
      });
    }
  } catch {
    message.error('加载分类失败');
  }
}

async function loadRankList(type: 'boutique' | 'recommend') {
  tabLoading.value = true;
  try {
    const params: Record<string, unknown> = {
      pageNo: 1,
      pageSize: 4
    };
    if (type === 'boutique') {
      params.boutique = '1';
    } else {
      params.recommend = '1';
    }
    const res = await fetchGetBazaarList(params);
    if (res.code === 200) {
      rankList.value = res.data || [];
    }
  } catch {
    message.error('加载排行列表失败');
  } finally {
    tabLoading.value = false;
  }
}

async function loadAppList() {
  loading.value = true;
  try {
    const params: Record<string, unknown> = {
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      appGroup: activeTab.value === '0' ? null : activeTab.value,
      option: '1'
    };
    if (searchValue.value) {
      params.appName = searchValue.value;
    }
    const res = await fetchGetBazaarList(params);
    if (res.code === 200) {
      appList.value = res.data || [];
      total.value = res.totalCount || 0;
    }
  } catch {
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

function handleTabChange(tabId: string) {
  activeTab.value = tabId;
  pageNo.value = 1;
  loadAppList();
}

function handleRankTabChange(tabKey: string) {
  activeRankTab.value = tabKey;
  loadRankList(tabKey as 'boutique' | 'recommend');
}

function handlePageChange(page: number) {
  pageNo.value = page;
  loadAppList();
}

function handleSearch() {
  pageNo.value = 1;
  loadAppList();
}

function showAppDetails(id: number) {
  window.open(`/design-entry/bazaar-detail?id=${id}`, '_blank');
}

function handleInstall(app: AppItem) {
  selectedApp.value = app;
  installModalVisible.value = true;
}

async function confirmInstall() {
  if (!selectedApp.value) return;
  try {
    const res = await fetchInstallApp({ appId: selectedApp.value.id });
    if (res.code === 200) {
      message.success('安装成功');
      installModalVisible.value = false;
      loadAppList();
    } else {
      message.error(res.msg || '安装失败');
    }
  } catch {
    message.error('安装失败');
  }
}

function handleImageClick(url?: string) {
  if (url) {
    window.open(url, '_blank');
  }
}

function formatPrice(app: AppItem): string {
  if (!app.price || app.price === 0) return '免费';
  return `${app.price}元`;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// 生命周期
onMounted(() => {
  loadTabs();
  loadRankList('boutique');
  loadAppList();
});
</script>

<template>
  <div class="bazaar-container">
    <!-- 顶部轮播图和排行榜 -->
    <NCard :bordered="false" class="mb-4">
      <NGrid :cols="24" :x-gap="16" item-responsive>
        <NGridItem span="24 600:17 1200:17">
          <!-- 轮播图 -->
          <div class="carousel-wrapper">
            <NSpin :show="carouselLoading">
              <div v-if="carouselList.length > 0" class="carousel">
                <div v-for="(img, index) in carouselList" :key="index" class="carousel-item" @click="handleImageClick(img.imgUrl)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <NImage :src="imgUrl + img.img" object-fit="cover" class="carousel-image" preview-disabled />
                </div>
              </div>
              <NEmpty v-else description="暂无轮播图" />
            </NSpin>
          </div>
        </NGridItem>
        <NGridItem span="24 600:7 1200:7">
          <!-- 排行榜 -->
          <NCard :bordered="false" class="rank-card">
            <template #header>
              <NTabs
                :value="activeRankTab"
                type="line"
                size="small"
                @update:value="handleRankTabChange"
              >
                <NTabPane
                  v-for="tab in rankTabs"
                  :key="tab.key"
                  :name="tab.key"
                  :tab="tab.tab"
                />
              </NTabs>
            </template>
            <NSpin :show="tabLoading">
              <div class="rank-list">
                <div
                  v-for="(app, index) in rankList"
                  :key="app.id"
                  class="rank-item"
                  @click="handleInstall(app)"
                 role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <div class="rank-index" :class="{ top: index < 3 }">{{ index + 1 }}</div>
                  <NAvatar
                    :src="imgUrl + app.webIcon"
                    :size="40"
                    round
                    class="rank-avatar"
                  />
                  <div class="rank-info">
                    <div class="rank-name">{{ app.appName }}</div>
                    <div class="rank-group">{{ app.appGroupName }}</div>
                  </div>
                  <NButton size="small" type="primary" @click.stop="handleInstall(app)">
                    安装
                  </NButton>
                </div>
              </div>
            </NSpin>
          </NCard>
        </NGridItem>
      </NGrid>
    </NCard>

    <!-- 应用分类Tab -->
    <NCard :bordered="false" class="mb-4">
      <NTabs
        :value="activeTab"
        type="line"
        @update:value="handleTabChange"
      >
        <NTabPane
          v-for="tab in tabsList"
          :key="tab.id"
          :name="tab.id"
          :tab="tab.tab"
        />
      </NTabs>
    </NCard>

    <!-- 搜索框 -->
    <NCard :bordered="false" class="mb-4">
      <NSpace justify="end">
        <NInput
          v-model:value="searchValue"
          placeholder="搜索应用名称"
          clearable
          style="width: 300px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><i class="i-material-symbols:search" /></n-icon>
          </template>
        </NInput>
      </NSpace>
    </NCard>

    <!-- 应用列表 -->
    <NCard :bordered="false" class="app-list-card">
      <NSpin :show="loading">
        <NGrid v-if="filteredAppList.length > 0" :cols="4" :x-gap="16" :y-gap="16" item-responsive>
          <NGridItem v-for="app in filteredAppList" :key="app.id" span="4 600:2 900:1">
            <NCard class="app-card" hoverable @click="showAppDetails(app.id)">
              <div class="app-content">
                <NAvatar
                  :src="imgUrl + app.webIcon"
                  :size="50"
                  round
                  class="app-icon"
                />
                <div class="app-actions" @click.stop>
                  <NTag v-if="app.twoLevelApp" size="small" type="success">已安装</NTag>
                  <NButton v-else size="small" type="primary" @click="handleInstall(app)">
                    安装
                  </NButton>
                </div>
              </div>
              <div class="app-info" @click="showAppDetails(app.id)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <div class="app-name" :title="app.appName">{{ app.appName }}</div>
                <div class="app-meta">
                  <NTag size="small" type="warning">{{ app.appGroupName }}</NTag>
                  <span class="app-date">{{ formatDate(app.createTime) }}</span>
                </div>
                <div class="app-desc">{{ app.appNoun }}</div>
              </div>
            </NCard>
          </NGridItem>
        </NGrid>
        <NEmpty v-else description="暂无应用" />
      </NSpin>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination-wrapper">
        <NPagination
          v-model:page="pageNo"
          :page-size="pageSize"
          :total="total"
          @update:page="handlePageChange"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.bazaar-container {
  padding: 16px;
  max-width: 1440px;
  margin: 0 auto;
}

.mb-4 {
  margin-bottom: 16px;
}

.carousel-wrapper {
  height: 280px;
  border-radius: 12px;
  overflow: hidden;
  background: #f5f5f5;
}

.carousel {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;

  &::-webkit-scrollbar {
    display: none;
  }
}

.carousel-item {
  flex: 0 0 100%;
  scroll-snap-align: start;
  cursor: pointer;

  .carousel-image {
    width: 100%;
    height: 280px;
    border-radius: 12px;
  }
}

.rank-card {
  height: 385px;

  :deep(.n-card__content) {
    padding: 0 12px 12px;
  }
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid #f6f5fa;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.3s;

  &:hover {
    background: #fafafa;
  }

  .rank-index {
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 600;
    color: #999;

    &.top {
      background: linear-gradient(135deg, #ff6b6b, #ffa500);
      color: #fff;
      border-radius: 50%;
    }
  }

  .rank-info {
    flex: 1;
    min-width: 0;

    .rank-name {
      font-size: 14px;
      font-weight: 600;
      color: #34365f;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .rank-group {
      font-size: 12px;
      color: #d99a39;
    }
  }
}

.app-list-card {
  min-height: 400px;

  :deep(.n-card__content) {
    padding-bottom: 16px;
  }
}

.app-card {
  cursor: pointer;
  border-radius: 12px;
  transition: all 0.3s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  }

  :deep(.n-card__content) {
    padding: 16px;
  }
}

.app-content {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;

  .app-actions {
    flex-shrink: 0;
  }
}

.app-info {
  .app-name {
    font-size: 14px;
    font-weight: 600;
    color: #34365f;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-bottom: 6px;
  }

  .app-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    .app-date {
      font-size: 12px;
      color: #85888f;
    }
  }

  .app-desc {
    font-size: 14px;
    color: #85888f;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-height: 1.5;
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
