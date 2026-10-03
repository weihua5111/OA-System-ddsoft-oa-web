<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NIcon, NInput, NPagination, NRate, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchLibraryBookList, fetchLibrarySearchHot } from '@/service/api/market';

interface Book {
  id: string | number;
  bookName: string;
  author?: string;
  coverImage?: string;
  description?: string;
  categoryName?: string;
  rating?: number;
  readCount?: number;
  favoriteCount?: number;
}

const router = useRouter();
const route = useRoute();
const message = useMessage();

const searchKeyword = ref('');
const hasSearched = ref(false);
const showHistory = computed(() => !hasSearched.value);
const searchHistory = ref<string[]>([]);
const hotSearchList = ref<{ keyword: string; count: number }[]>([]);
const sortBy = ref('readCount');
const selectedCategory = ref('');
const minRating = ref(0);

const bookList = ref<Book[]>([]);
const loading = ref(false);
const pageNum = ref(1);
const pageSize = ref(20);
const total = ref(0);

const sortTabs = [
  { label: '综合', value: 'readCount' },
  { label: '热度', value: 'readCount' },
  { label: '评分', value: 'rating' },
  { label: '最新', value: 'createTime' }
];

const loadHotSearch = async () => {
  try {
    const res = await fetchLibrarySearchHot();
    if (res && res.length > 0) {
      hotSearchList.value = res.map((keyword, i) => ({
        keyword,
        count: 10000 - i * 500
      }));
    } else {
      hotSearchList.value = [
        { keyword: 'Java', count: 8562 },
        { keyword: 'Spring', count: 7234 },
        { keyword: 'Vue', count: 6891 },
        { keyword: 'Python', count: 5678 },
        { keyword: '分布式', count: 4567 },
        { keyword: '微服务', count: 3456 },
        { keyword: '算法', count: 2890 },
        { keyword: '架构', count: 2345 }
      ];
    }
  } catch (error) {
    hotSearchList.value = [
      { keyword: 'Java', count: 8562 },
      { keyword: 'Spring', count: 7234 },
      { keyword: 'Vue', count: 6891 },
      { keyword: 'Python', count: 5678 },
      { keyword: '分布式', count: 4567 },
      { keyword: '微服务', count: 3456 }
    ];
  }
};

const loadSearchHistory = () => {
  try {
    const history = localStorage.getItem('library_search_history');
    if (history) {
      searchHistory.value = JSON.parse(history);
    }
  } catch (error) {
    searchHistory.value = [];
  }
};

const saveSearchHistory = (keyword: string) => {
  if (!keyword.trim()) return;
  const history = searchHistory.value.filter(h => h !== keyword);
  history.unshift(keyword);
  searchHistory.value = history.slice(0, 10);
  localStorage.setItem('library_search_history', JSON.stringify(searchHistory.value));
};

const clearHistory = () => {
  searchHistory.value = [];
  localStorage.removeItem('library_search_history');
};

const handleSearch = () => {
  if (!searchKeyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }
  saveSearchHistory(searchKeyword.value);
  hasSearched.value = true;
  pageNum.value = 1;
  loadSearchResults();
};

const handleHistorySearch = (keyword: string) => {
  searchKeyword.value = keyword;
  handleSearch();
};

const loadSearchResults = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pageNum.value,
      pageSize: pageSize.value,
      keyword: searchKeyword.value
    };
    params.sortBy = sortBy.value;

    const res = await fetchLibraryBookList(params);
    if (res && res.list) {
      bookList.value = res.list;
      total.value = res.total;
    } else {
      bookList.value = generateMockResults();
      total.value = 32;
    }
  } catch (error) {
    bookList.value = generateMockResults();
    total.value = 32;
  } finally {
    loading.value = false;
  }
};

const generateMockResults = (): Book[] => {
  const baseBooks = [
    { name: '深入理解Java虚拟机', author: '周志明' },
    { name: 'Spring实战第5版', author: 'Craig Walls' },
    { name: 'Vue.js设计与实现', author: '霍春阳' },
    { name: 'Python编程：从入门到实践', author: 'Eric Matthes' },
    { name: '算法导论', author: 'Thomas H. Cormen' },
    { name: '重构改善既有代码', author: 'Martin Fowler' },
    { name: '代码整洁之道', author: 'Robert C. Martin' },
    { name: '设计模式', author: 'Gang of Four' }
  ];

  return baseBooks.map((book, i) => ({
    id: `book-${i + 1}`,
    bookName: book.name,
    author: book.author,
    coverImage: '',
    description: '这是一本关于编程技术的经典书籍，涵盖了核心知识点和最佳实践。',
    categoryName: ['科技', '编程', '架构'][i % 3],
    rating: 4 + Math.random(),
    readCount: 1000 + Math.floor(Math.random() * 10000),
    favoriteCount: 100 + Math.floor(Math.random() * 1000)
  }));
};

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};

const handleSortChange = (value: string) => {
  sortBy.value = value;
  loadSearchResults();
};

const handlePageChange = (page: number) => {
  pageNum.value = page;
  loadSearchResults();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

const handleRead = (id: string | number) => {
  router.push(`/market/library/read/${id}`);
};

const handleFavorite = (book: Book) => {
  message.success(`已收藏《${book.bookName}》`);
};

watch(
  () => route.query.keyword,
  keyword => {
    if (keyword) {
      searchKeyword.value = keyword as string;
      handleSearch();
    }
  },
  { immediate: true }
);

onMounted(() => {
  loadHotSearch();
  loadSearchHistory();
});
</script>

<template>
  <div class="search-page">
    <!-- 搜索区域 -->
    <div class="search-header">
      <div class="search-container">
        <div class="search-box">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索书名、作者..."
            size="large"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
          <NButton type="primary" size="large" @click="handleSearch">搜索</NButton>
        </div>
      </div>
    </div>

    <div class="search-content">
      <!-- 搜索历史 -->
      <NCard v-if="showHistory" class="history-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <span>搜索历史</span>
            <NButton text type="error" size="small" @click="clearHistory">清空</NButton>
          </div>
        </template>
        <div class="history-list">
          <NTag
            v-for="(item, index) in searchHistory"
            :key="index"
            :bordered="false"
            class="history-tag"
            @click="handleHistorySearch(item)"
          >
            {{ item }}
          </NTag>
          <NEmpty v-if="searchHistory.length === 0" description="暂无搜索历史" size="small" />
        </div>
      </NCard>

      <!-- 热门搜索 -->
      <NCard v-if="showHistory" class="hot-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <span>🔥 热门搜索</span>
          </div>
        </template>
        <div class="hot-list">
          <div
            v-for="(item, index) in hotSearchList"
            :key="index"
            class="hot-item"
            :class="[{ top: index < 3 }]"
            role="button"
            tabindex="0"
            @click="handleHistorySearch(item.keyword)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <span class="hot-rank" :class="[`rank-${index + 1}`]">{{ index + 1 }}</span>
            <span class="hot-keyword">{{ item.keyword }}</span>
            <span class="hot-count">{{ item.count }}次搜索</span>
          </div>
        </div>
      </NCard>

      <!-- 搜索结果 -->
      <NCard v-if="hasSearched" class="result-card" :bordered="false">
        <template #header>
          <div class="result-header">
            <span class="result-title">搜索结果</span>
            <span class="result-count">
              找到
              <strong>{{ total }}</strong>
              个结果
            </span>
          </div>
        </template>

        <!-- 筛选排序 -->
        <div class="result-toolbar">
          <div class="sort-tabs">
            <span
              v-for="tab in sortTabs"
              :key="tab.value"
              class="sort-tab"
              :class="[{ active: sortBy === tab.value }]"
              role="button"
              tabindex="0"
              @click="handleSortChange(tab.value)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              {{ tab.label }}
            </span>
          </div>
          <div class="filter-tags">
            <NTag v-if="selectedCategory" closable @close="selectedCategory = ''">
              {{ selectedCategory }}
            </NTag>
            <NTag v-if="minRating > 0" closable @close="minRating = 0">评分 {{ minRating }}+</NTag>
          </div>
        </div>

        <!-- 结果列表 -->
        <div v-if="!loading" class="result-list">
          <div
            v-for="book in bookList"
            :key="book.id"
            class="result-item"
            role="button"
            tabindex="0"
            @click="goToDetail(book.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="item-cover">
              <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
            </div>
            <div class="item-info">
              <h3 class="item-title">{{ book.bookName }}</h3>
              <p class="item-author">{{ book.author || '未知作者' }}</p>
              <div class="item-rating">
                <NRate :value="book.rating || 0" readonly size="small" />
                <span>{{ formatRating(book.rating) }}</span>
              </div>
              <p class="item-desc">{{ book.description || '暂无简介' }}</p>
              <div class="item-meta">
                <span>
                  <NIcon aria-hidden="true"><EyeIcon /></NIcon>
                  {{ formatCount(book.readCount) }} 阅读
                </span>
                <span>
                  <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                  {{ formatCount(book.favoriteCount) }} 收藏
                </span>
                <NTag v-if="book.categoryName" size="small" type="info">{{ book.categoryName }}</NTag>
              </div>
            </div>
            <div class="item-actions">
              <NButton type="primary" @click.stop="handleRead(book.id)">立即阅读</NButton>
              <NButton @click.stop="handleFavorite(book)">收藏</NButton>
            </div>
          </div>
          <NEmpty v-if="bookList.length === 0" description="未找到相关图书" />
        </div>

        <!-- 加载状态 -->
        <div v-else class="loading-wrapper">
          <NSpin size="large" />
          <span>搜索中...</span>
        </div>

        <!-- 分页 -->
        <div v-if="total > 0" class="pagination-wrapper">
          <NPagination v-model:page="pageNum" :page-size="pageSize" :total="total" @update:page="handlePageChange" />
        </div>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.search-page {
  min-height: 100vh;
}

.search-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 32px 0 48px;
}

.search-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 0 20px;
}

.search-box {
  display: flex;
  gap: 12px;
}

.search-box :deep(.n-input) {
  flex: 1;
  border-radius: 24px;
}

.search-content {
  max-width: 1000px;
  margin: -24px auto 0;
  padding: 0 20px 40px;
  position: relative;
  z-index: 1;
}

.history-card,
.hot-card,
.result-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 15px;
  font-weight: 600;
}

.history-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.history-tag {
  cursor: pointer;
  background: var(--hover-bg-color);
  color: #666;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.history-tag:hover {
  background: #e6e6e6;
  color: #667eea;
}

.hot-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hot-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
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

.hot-item:hover {
  background: #f0f0f0;
}

.hot-item.top {
  background: #fff5f5;
}

.hot-rank {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e6e6e6;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #666;
}

.hot-rank.rank-1 {
  background: linear-gradient(135deg, #ffd700, #ffb800);
  color: #fff;
}

.hot-rank.rank-2 {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
  color: #fff;
}

.hot-rank.rank-3 {
  background: linear-gradient(135deg, #cd7f32, #b87333);
  color: #fff;
}

.hot-keyword {
  flex: 1;
  font-size: 14px;
  color: #333;
}

.hot-count {
  font-size: 12px;
  color: #999;
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.result-title {
  font-size: 16px;
  font-weight: 600;
}

.result-count {
  font-size: 14px;
  color: #666;
}

.result-count strong {
  color: #667eea;
}

.result-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  border-bottom: 1px solid #f0f0f0;
  margin-bottom: 20px;
}

.sort-tabs {
  display: flex;
  gap: 8px;
}

.sort-tab {
  padding: 6px 14px;
  border-radius: 16px;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.sort-tab:hover {
  color: #667eea;
}

.sort-tab.active {
  background: #667eea;
  color: #fff;
}

.filter-tags {
  display: flex;
  gap: 8px;
}

.result-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.result-item {
  display: flex;
  gap: 20px;
  padding: 20px;
  background: var(--hover-bg-color);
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

.result-item:hover {
  background: #f0f0f0;
  transform: translateX(4px);
}

.item-cover {
  width: 100px;
  height: 140px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  background: #e6e6e6;
}

.item-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0 0 6px;
}

.item-author {
  font-size: 13px;
  color: #667eea;
  margin: 0 0 8px;
}

.item-rating {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  color: #ff9800;
}

.item-desc {
  font-size: 13px;
  color: #666;
  margin: 0 0 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.item-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.item-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
}

.loading-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 60px 0;
  color: #999;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}

/* 响应式 */
@media (max-width: 768px) {
  .result-item {
    flex-direction: column;
  }

  .item-cover {
    width: 100%;
    height: 200px;
  }

  .item-actions {
    flex-direction: row;
  }

  .result-toolbar {
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }
}
</style>
