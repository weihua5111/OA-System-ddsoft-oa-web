<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchMarketAppList } from '@/service/api/market';

interface AppItem {
  id: string | number;
  appName: string;
  appDesc?: string;
  appIcon?: string;
  categoryId?: string;
  categoryName?: string;
  version?: string;
  downloadCount?: number;
  rating?: number;
  status?: string;
  createTime?: string;
}

interface CategoryItem {
  id: string;
  categoryName: string;
}

const router = useRouter();
const message = useMessage();

// 状态
const searchInputRef = ref<any>(null);
const searchKeyword = ref('');
const hasSearched = ref(false);
const loading = ref(false);
const selectedCategory = ref<string | null>(null);

// 搜索历史
const searchHistory = ref<string[]>([]);

// 热搜词
const hotWords = ref<string[]>([
  '工作流引擎',
  '表单设计',
  '报表统计',
  '权限管理',
  '数据分析',
  '移动端',
  '企业微信',
  '钉钉集成'
]);

// 分类列表
const categoryList = ref<CategoryItem[]>([
  { id: '1', categoryName: '办公协作' },
  { id: '2', categoryName: '流程管理' },
  { id: '3', categoryName: '数据分析' },
  { id: '4', categoryName: '人力资源' },
  { id: '5', categoryName: '财务管理' },
  { id: '6', categoryName: '客户管理' }
]);

// 推荐应用
const recommendApps = ref<AppItem[]>([]);

// 搜索结果
const resultList = ref<AppItem[]>([]);
const pageNo = ref(1);
const pageSize = ref(20);
const total = ref(0);
const totalPages = ref(1);

// 方法
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }

  // 保存搜索历史
  saveSearchHistory(searchKeyword.value);

  pageNo.value = 1;
  await loadSearchResults();
  hasSearched.value = true;
};

const loadSearchResults = async () => {
  loading.value = true;
  try {
    const params: any = {
      keyword: searchKeyword.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    };
    if (selectedCategory.value) {
      params.categoryId = selectedCategory.value;
    }

    const res = await fetchMarketAppList(params);
    const data = res?.data || res || {};
    resultList.value = data.records || data.list || [];
    total.value = data.total || 0;
    totalPages.value = data.pages || 1;
  } catch (e) {
    message.error('搜索失败');
    resultList.value = [];
  } finally {
    loading.value = false;
  }
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadSearchResults();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handleCategoryChange = (categoryId: string) => {
  if (selectedCategory.value === categoryId) {
    selectedCategory.value = null;
  } else {
    selectedCategory.value = categoryId;
  }
  if (hasSearched.value) {
    loadSearchResults();
  }
};

const handleHistoryClick = (keyword: string) => {
  searchKeyword.value = keyword;
  handleSearch();
};

const handleHotClick = (word: string) => {
  searchKeyword.value = word;
  handleSearch();
};

const saveSearchHistory = (keyword: string) => {
  const history = searchHistory.value.filter(h => h !== keyword);
  history.unshift(keyword);
  searchHistory.value = history.slice(0, 10);
  localStorage.setItem('appSearchHistory', JSON.stringify(searchHistory.value));
};

const clearHistory = () => {
  searchHistory.value = [];
  localStorage.removeItem('appSearchHistory');
};

const loadHistory = () => {
  const saved = localStorage.getItem('appSearchHistory');
  if (saved) {
    try {
      searchHistory.value = JSON.parse(saved);
    } catch (e) {
      searchHistory.value = [];
    }
  }
};

const loadRecommendApps = async () => {
  try {
    const res = await fetchMarketAppList({ pageSize: 8 });
    recommendApps.value = res?.data?.records?.slice(0, 8) || [];
  } catch (e) {
    recommendApps.value = [];
  }
};

const goDetail = (id: string | number) => {
  router.push(`/hhy/app/detail/${id}`);
};

const handleInstall = (app: AppItem) => {
  message.success(`「${app.appName}」安装请求已提交`);
};

const formatCount = (count?: number): string => {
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

onMounted(async () => {
  loadHistory();
  loadRecommendApps();
  await nextTick();
  searchInputRef.value?.focus();
});
</script>

<template>
  <div class="search-app-container">
    <!-- 搜索区域 -->
    <div class="search-header">
      <NCard :bordered="false" class="search-card">
        <div class="search-box">
          <NInput
            ref="searchInputRef"
            v-model:value="searchKeyword"
            size="large"
            placeholder="搜索应用名称..."
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>
          <NButton type="primary" size="large" @click="handleSearch">搜索</NButton>
        </div>

        <!-- 分类筛选 -->
        <div class="category-filter">
          <span class="filter-label">分类:</span>
          <NSpace>
            <NTag
              v-for="cat in categoryList"
              :key="cat.id"
              :type="selectedCategory === cat.id ? 'primary' : 'default'"
              :bordered="selectedCategory !== cat.id"
              checkable
              :checked="selectedCategory === cat.id"
              @update:checked="() => handleCategoryChange(cat.id)"
            >
              {{ cat.categoryName }}
            </NTag>
          </NSpace>
        </div>
      </NCard>
    </div>

    <!-- 搜索历史和热搜 -->
    <div v-if="!hasSearched" class="search-suggestions">
      <NCard :bordered="false" class="suggestion-card">
        <!-- 搜索历史 -->
        <div v-if="searchHistory.length > 0" class="history-section">
          <div class="section-header">
            <span class="section-title">
              <NIcon :component="HistoryOutline" aria-hidden="true" />
              搜索历史
            </span>
            <NButton text size="small" @click="clearHistory">清空</NButton>
          </div>
          <div class="history-tags">
            <NTag
              v-for="(keyword, index) in searchHistory"
              :key="index"
              :bordered="false"
              class="history-tag"
              @click="handleHistoryClick(keyword)"
            >
              {{ keyword }}
            </NTag>
          </div>
        </div>

        <!-- 热搜词 -->
        <div class="hot-section">
          <div class="section-header">
            <span class="section-title">
              <NIcon :component="HotOutline" aria-hidden="true" />
              热搜词
            </span>
          </div>
          <div class="hot-tags">
            <div
              v-for="(word, index) in hotWords"
              :key="index"
              class="hot-tag"
              :class="[{ top: index < 3 }]"
              role="button"
              tabindex="0"
              @click="handleHotClick(word)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <span class="hot-rank">{{ index + 1 }}</span>
              <span class="hot-text">{{ word }}</span>
            </div>
          </div>
        </div>

        <!-- 热门应用推荐 -->
        <div class="recommend-section">
          <div class="section-header">
            <span class="section-title">
              <NIcon :component="StarOutline" aria-hidden="true" />
              热门应用推荐
            </span>
          </div>
          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi v-for="app in recommendApps" :key="app.id">
              <div
                class="app-card"
                role="button"
                tabindex="0"
                @click="goDetail(app.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="app-card-icon">
                  <NAvatar :size="48" :src="app.appIcon" @error="handleImgError" />
                </div>
                <div class="app-card-content">
                  <div class="app-card-name">{{ app.appName }}</div>
                  <div class="app-card-meta">
                    <span>
                      <NIcon :component="DownloadOutline" size="12" aria-hidden="true" />
                      {{ formatCount(app.downloadCount) }}
                    </span>
                    <span>
                      <NIcon :component="StarOutline" size="12" aria-hidden="true" />
                      {{ formatRating(app.rating) }}
                    </span>
                  </div>
                </div>
              </div>
            </NGi>
          </NGrid>
        </div>
      </NCard>
    </div>

    <!-- 搜索结果 -->
    <div v-else class="search-results">
      <NSpin :show="loading">
        <div v-if="resultList.length > 0">
          <div class="results-header">
            <span class="results-count">找到 {{ total }} 个相关应用</span>
          </div>
          <NGrid :cols="4" :x-gap="16" :y-gap="16" class="results-grid">
            <NGi v-for="app in resultList" :key="app.id">
              <div
                class="app-card"
                role="button"
                tabindex="0"
                @click="goDetail(app.id)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="app-card-header">
                  <NAvatar :size="56" :src="app.appIcon" @error="handleImgError" />
                  <div class="app-card-info">
                    <div class="app-card-name">{{ app.appName }}</div>
                    <div class="app-card-version">v{{ app.version || '1.0.0' }}</div>
                  </div>
                </div>
                <div class="app-card-desc">{{ app.appDesc || '暂无描述' }}</div>
                <div class="app-card-footer">
                  <div class="app-card-meta">
                    <span>
                      <NIcon :component="DownloadOutline" size="12" aria-hidden="true" />
                      {{ formatCount(app.downloadCount) }}
                    </span>
                    <NTag size="tiny" type="info">{{ app.categoryName || '未分类' }}</NTag>
                  </div>
                  <NButton size="small" type="primary" @click.stop="handleInstall(app)">安装</NButton>
                </div>
              </div>
            </NGi>
          </NGrid>

          <div class="pagination-wrapper">
            <NPagination
              v-model:page="pageNo"
              :page-count="totalPages"
              :page-slot="5"
              @update:page="handlePageChange"
            />
          </div>
        </div>

        <NEmpty v-else-if="!loading" description="未找到相关应用" size="huge">
          <template #icon>
            <NIcon :component="SearchOutline" size="48" aria-hidden="true" />
          </template>
          <template #extra>
            <NButton
              size="small"
              @click="
                searchKeyword = '';
                hasSearched = false;
              "
            >
              清除搜索
            </NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.search-app-container {
  padding: 16px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

/* 搜索区域 */
.search-header {
  margin-bottom: 20px;
}

.search-card {
  border-radius: 12px;
  padding: 20px;
}

.search-box {
  display: flex;
  gap: 12px;
  max-width: 600px;
  margin: 0 auto 20px;
}

.category-filter {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-label {
  color: var(--text-2);
  font-size: 14px;
}

/* 搜索建议区域 */
.search-suggestions {
  animation: fadeIn 0.3s ease;
}

.suggestion-card {
  border-radius: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.history-section {
  margin-bottom: 24px;
}

.history-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.history-tag {
  cursor: pointer;
  background: var(--hover-bg-color);
}

.history-tag:hover {
  background: #e5e5e5;
}

.hot-section {
  margin-bottom: 24px;
}

.hot-tags {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hot-tag {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.hot-tag:hover {
  background: #f0f1f3;
}

.hot-tag.top {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1));
}

.hot-rank {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #667eea;
  color: #fff;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.hot-tag.top .hot-rank {
  background: linear-gradient(135deg, #667eea, #764ba2);
}

.hot-text {
  font-size: 13px;
  color: var(--text-1);
}

/* 应用卡片通用样式 */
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

.app-card-icon {
  display: flex;
  justify-content: center;
}

.app-card-content {
  text-align: center;
}

.app-card-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.app-card-meta {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.app-card-meta span {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* 推荐区域 */
.recommend-section {
  margin-top: 8px;
}

/* 搜索结果 */
.search-results {
  animation: fadeIn 0.3s ease;
}

.results-header {
  margin-bottom: 16px;
}

.results-count {
  font-size: 14px;
  color: var(--text-2);
}

.results-grid {
  min-height: 200px;
}

.app-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.app-card-info {
  flex: 1;
  min-width: 0;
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
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid #f5f5f5;
}

.app-card-footer .app-card-meta {
  justify-content: flex-start;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
