<template>
  <div class="library-home">
    <!-- 顶部搜索区域 -->
    <div class="home-header">
      <div class="header-content">
        <h1 class="title">知识图书馆</h1>
        <div class="search-wrapper">
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索书名、作者、ISBN..."
            size="large"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <n-icon aria-hidden="true"><SearchIcon /></n-icon>
            </template>
          </n-input>
          <n-button type="primary" size="large" @click="handleSearch">搜索</n-button>
        </div>
        <div class="hot-words">
          <span class="hot-label">热门搜索：</span>
          <n-tag
            v-for="word in hotSearchWords"
            :key="word"
            :bordered="false"
            class="hot-tag"
            round
            @click="handleHotSearch(word)"
          >
            {{ word }}
          </n-tag>
        </div>
      </div>
    </div>

    <div class="home-container">
      <!-- 两栏布局 -->
      <div class="home-main-layout">
        <!-- 左侧主内容 -->
        <div class="main-content">
          <!-- 分类导航 -->
          <CategoryBar
            :categories="categoryList"
            :active-id="activeCategory"
            @change="handleCategoryChange"
          />

          <!-- 统计信息 -->
          <div class="stats-row">
            <div class="stat-card">
              <div class="stat-icon">📚</div>
              <div class="stat-info">
                <span class="stat-value">{{ statsData.totalBooks }}</span>
                <span class="stat-label">总藏书量</span>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">📖</div>
              <div class="stat-info">
                <span class="stat-value">{{ statsData.todayReads }}</span>
                <span class="stat-label">今日阅读</span>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon">🔥</div>
              <div class="stat-info">
                <span class="stat-value">{{ statsData.hotBorrows }}</span>
                <span class="stat-label">热门借阅</span>
              </div>
            </div>
          </div>

          <!-- 文档分类导航（缺失：docTitle） -->
          <DocTitle />

          <!-- 精选文档Tab切换+阅读量排行（缺失：switchTitle） -->
          <SwitchTitle />

          <!-- 品牌内容轮播Banner+用户信息（缺失：bannerMone） -->
          <BannerMone @upload="handleUpload" />

          <!-- 收藏排行Tab切换+评分卡片（缺失：docRanking） -->
          <DocRanking />

          <!-- 热门/新书/推荐 Tab（已有） -->
          <n-card class="main-card" :bordered="false">
            <div class="tab-header">
              <div class="section-title">
                <span class="icon">📖</span>
                <span>精选推荐</span>
              </div>
              <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
                <n-tab name="hot">热门图书</n-tab>
                <n-tab name="new">新书上架</n-tab>
                <n-tab name="recommend">主编推荐</n-tab>
              </n-tabs>
            </div>

            <div class="book-grid" v-if="!loading">
              <BookCard
                v-for="book in bookList"
                :key="book.id"
                :book="book"
                @click="goToDetail(book.id)"
              />
              <n-empty v-if="bookList.length === 0" description="暂无数据" />
            </div>
            <div class="loading-grid" v-else>
              <div v-for="i in 8" :key="i" class="skeleton-card">
                <n-skeleton height="160px" />
                <n-skeleton height="20px" width="80%" />
                <n-skeleton height="16px" width="60%" />
              </div>
            </div>

            <!-- 分页 -->
            <div class="pagination-wrapper" v-if="total > 0">
              <n-pagination
                v-model:page="pageNum"
                :page-size="pageSize"
                :page-sizes="[8, 16, 24, 32]"
                :total="total"
                show-size-picker
                @update:page="handlePageChange"
                @update:page-size="handlePageSizeChange"
              />
            </div>
          </n-card>

          <!-- 阅读统计 -->
          <ReadStat />
        </div>

        <!-- 右侧边栏 -->
        <div class="sidebar">
          <!-- 推荐作者（缺失：recommend） -->
          <Recommend />

          <!-- 热搜词（缺失：searchHot） -->
          <SearchHot @search="handleHotSearch" />

          <!-- 爆款课程（缺失：course） -->
          <Course />
        </div>
      </div>
    </div>

    <!-- 上传文档弹窗（缺失：libraryAdd） -->
    <n-modal
      v-model:show="showUploadModal"
      preset="card"
      title="发布文库文档"
      style="width: 800px; max-width: 90vw;"
      :bordered="false"
    >
      <LibraryAdd @success="showUploadModal = false" />
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NInput,
  NButton,
  NIcon,
  NCard,
  NTag,
  NTabs,
  NTab,
  NPagination,
  NEmpty,
  NSkeleton,
  useMessage
} from 'naive-ui';
;
import CategoryBar from './CategoryBar.vue';
import BookCard from './BookCard.vue';
import ReadStat from './ReadStat.vue';
import DocTitle from './DocTitle.vue';
import SwitchTitle from './SwitchTitle.vue';
import BannerMone from './BannerMone.vue';
import DocRanking from './DocRanking.vue';
import Recommend from './Recommend.vue';
import SearchHot from './SearchHot.vue';
import Course from './Course.vue';
import LibraryAdd from './LibraryAdd.vue';
import {
  fetchLibraryBookList,
  fetchLibrarySearchHot,
  fetchLibraryCategoryList
} from '@/service/api/market';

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

interface Category {
  id: string;
  name: string;
  icon?: string;
}

const router = useRouter();
const message = useMessage();

// 搜索
const searchKeyword = ref('');
const hotSearchWords = ref<string[]>(['Java', 'Spring', 'Vue', '分布式', '微服务', 'Python']);

// 分类
const activeCategory = ref('all');
const categoryList = ref<Category[]>([
  { id: 'all', name: '全部', icon: '📚' },
  { id: 'literature', name: '文学', icon: '📜' },
  { id: 'tech', name: '科技', icon: '💻' },
  { id: 'history', name: '历史', icon: '🏛️' },
  { id: 'economy', name: '经济', icon: '💰' },
  { id: 'education', name: '教育', icon: '🎓' },
  { id: 'law', name: '法律', icon: '⚖️' },
  { id: 'art', name: '艺术', icon: '🎨' }
]);

// Tab
const activeTab = ref('hot');

// 数据
const bookList = ref<Book[]>([]);
const loading = ref(false);

// 分页
const pageNum = ref(1);
const pageSize = ref(12);
const total = ref(0);

// 统计
const statsData = reactive({
  totalBooks: '10,258',
  todayReads: '1,256',
  hotBorrows: '8,420'
});

// 上传弹窗
const showUploadModal = ref(false);
const handleUpload = () => {
  showUploadModal.value = true;
};

// 加载数据
onMounted(() => {
  loadHotSearchWords();
  loadBookList();
});

const loadBookList = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pageNum.value,
      pageSize: pageSize.value
    };
    if (activeCategory.value !== 'all') {
      params.categoryId = activeCategory.value;
    }
    if (searchKeyword.value) {
      params.keyword = searchKeyword.value;
    }

    const sortMap: Record<string, string> = {
      hot: 'readCount',
      new: 'createTime',
      recommend: 'rating'
    };
    params.sortBy = sortMap[activeTab.value] || 'readCount';

    const res = await fetchLibraryBookList(params);
    if (res && res.list) {
      bookList.value = res.list;
      total.value = res.total;
    } else {
      bookList.value = generateMockBooks();
      total.value = 24;
    }
  } catch (error) {
    bookList.value = generateMockBooks();
    total.value = 24;
  } finally {
    loading.value = false;
  }
};

const loadHotSearchWords = async () => {
  try {
    const res = await fetchLibrarySearchHot();
    if (res && res.length > 0) {
      hotSearchWords.value = res;
    }
  } catch (error) {
    // 使用默认数据
  }
};

const generateMockBooks = (): Book[] => {
  const books = [
    { name: '深入理解Java虚拟机', author: '周志明' },
    { name: 'Spring实战第5版', author: 'Craig Walls' },
    { name: 'Vue.js设计与实现', author: '霍春阳' },
    { name: 'Python编程：从入门到实践', author: 'Eric Matthes' },
    { name: '算法导论', author: 'Thomas H. Cormen' },
    { name: '重构改善既有代码', author: 'Martin Fowler' },
    { name: '代码整洁之道', author: 'Robert C. Martin' },
    { name: '设计模式', author: 'Gang of Four' },
    { name: 'Redis设计与实现', author: '黄健宏' },
    { name: 'MySQL必知必会', author: 'Baron Schwartz' },
    { name: 'Docker容器实战', author: 'Solomon Hykes' },
    { name: 'Kubernetes权威指南', author: '龚正' }
  ];

  return books.map((book, i) => ({
    id: `book-${i + 1}`,
    bookName: book.name,
    author: book.author,
    coverImage: '',
    description: '这是一本关于编程技术的经典书籍，涵盖了核心知识点和最佳实践。',
    categoryName: ['文学', '科技', '历史', '经济'][i % 4],
    rating: 4 + Math.random(),
    readCount: 1000 + Math.floor(Math.random() * 10000),
    favoriteCount: 100 + Math.floor(Math.random() * 1000)
  }));
};

// 搜索
const handleSearch = () => {
  if (!searchKeyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }
  router.push(`/market/library/search?keyword=${encodeURIComponent(searchKeyword.value)}`);
};

const handleHotSearch = (word: string) => {
  searchKeyword.value = word;
  handleSearch();
};

// 分类切换
const handleCategoryChange = (categoryId: string) => {
  activeCategory.value = categoryId;
  pageNum.value = 1;
  loadBookList();
};

// Tab切换
const handleTabChange = () => {
  pageNum.value = 1;
  loadBookList();
};

// 分页
const handlePageChange = (page: number) => {
  pageNum.value = page;
  loadBookList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const handlePageSizeChange = (size: number) => {
  pageSize.value = size;
  pageNum.value = 1;
  loadBookList();
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};
</script>

<style scoped>
.library-home {
  min-height: 100vh;
}

.home-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 48px 0 64px;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
  padding: 0 20px;
}

.title {
  font-size: 36px;
  font-weight: 700;
  color: #ffffff;
  margin: 0 0 28px 0;
  letter-spacing: 2px;
}

.search-wrapper {
  display: flex;
  justify-content: center;
  gap: 12px;
  max-width: 640px;
  margin: 0 auto 20px;
}

.search-wrapper :deep(.n-input) {
  flex: 1;
  border-radius: 24px;
}

.hot-words {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hot-label {
  color: rgba(255, 255, 255, 0.85);
  font-size: 14px;
}

.hot-tag {
  cursor: pointer;
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
  border: none;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  backdrop-filter: blur(4px);
}

.hot-tag:hover {
  background: rgba(255, 255, 255, 0.35);
}

.home-container {
  max-width: 1400px;
  margin: -32px auto 0;
  padding: 0 20px 40px;
  position: relative;
  z-index: 1;
}

.home-main-layout {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.main-content {
  flex: 1;
  min-width: 0;
}

.sidebar {
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 统计信息 */
.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 24px;
}

.stat-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.stat-icon {
  font-size: 36px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #333;
}

.stat-label {
  font-size: 13px;
  color: #999;
  margin-top: 4px;
}

/* 主卡片 */
.main-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.tab-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.section-title .icon {
  font-size: 24px;
}

/* 图书网格 */
.book-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.loading-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.skeleton-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}

/* 响应式 */
@media (max-width: 1024px) {
  .book-grid,
  .loading-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .stats-row {
    grid-template-columns: repeat(2, 1fr);
  }

  .stats-row .stat-card:last-child {
    grid-column: span 2;
  }
}

/* 响应式 */
@media (max-width: 1024px) {
  .home-main-layout {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
}

@media (max-width: 768px) {
  .sidebar {
    grid-template-columns: 1fr;
  }
}

  .stats-row {
    grid-template-columns: 1fr;
  }

  .stats-row .stat-card:last-child {
    grid-column: span 1;
  }

  .tab-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .title {
    font-size: 28px;
  }
}

@media (max-width: 480px) {
  .search-wrapper {
    flex-direction: column;
  }
}
</style>
