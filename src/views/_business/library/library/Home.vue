<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NCarousel, NEmpty, NIcon, NInput, NRate, NTag, useMessage } from 'naive-ui';
import {
  fetchLibraryBookList,
  fetchLibraryBookRanking,
  fetchLibraryBookRecommend,
  fetchLibrarySearchHot
} from '@/service/api/market';

interface Book {
  id: string | number;
  bookName: string;
  author: string;
  description?: string;
  coverUrl?: string;
  rating?: number;
  readCount?: number;
  favoriteCount?: number;
  categoryName?: string;
  publishDate?: string;
}

const router = useRouter();
const message = useMessage();

// 搜索相关
const searchKeyword = ref('');
const hotSearchWords = ref<string[]>(['Java', 'Spring', 'Vue', '分布式', '微服务', 'Python']);

// 分类相关
const activeCategory = ref('all');
const categoryList = ref([
  { id: 'all', name: '全部', icon: '📚' },
  { id: 'programming', name: '编程开发', icon: '💻' },
  { id: 'database', name: '数据库', icon: '🗄️' },
  { id: 'algorithm', name: '算法架构', icon: '🧮' },
  { id: 'devops', name: '运维部署', icon: '🚀' },
  { id: 'product', name: '产品设计', icon: '🎨' }
]);

// 排行榜相关
const activeRankingTab = ref('hot');
const rankingTabs = [
  { label: '热门榜', value: 'hot' },
  { label: '新品榜', value: 'new' },
  { label: '收藏榜', value: 'favorite' }
];

// 数据列表
const newBooks = ref<Book[]>([]);
const rankingList = ref<Book[]>([]);
const todayRecommend = ref<Book[]>([]);

// 分页
const pageNo = ref(1);
const pageSize = ref(8);
const hasMore = ref(true);

// 轮播引用
const carouselRef = ref();

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};

// 加载数据
onMounted(() => {
  loadNewBooks();
  loadRankingList();
  loadHotSearchWords();
  loadTodayRecommend();
});

const loadNewBooks = async () => {
  try {
    const res = await fetchLibraryBookList({
      sortBy: 'new',
      pageNo: 1,
      pageSize: 8
    });
    if (res) {
      newBooks.value = res.records || [];
    }
  } catch (error) {
    // 使用模拟数据
    newBooks.value = generateMockBooks(8);
  }
};

const loadRankingList = async () => {
  try {
    const res = await fetchLibraryBookRanking(activeRankingTab.value as 'hot' | 'new' | 'favorite');
    if (res) {
      rankingList.value = res.slice(0, 10);
    }
  } catch (error) {
    // 使用模拟数据
    rankingList.value = generateMockBooks(10).map((book, index) => ({
      ...book,
      readCount: 1000 + Math.floor(Math.random() * 5000),
      favoriteCount: 100 + Math.floor(Math.random() * 500)
    }));
  }
};

const loadHotSearchWords = async () => {
  try {
    const res = await fetchLibrarySearchHot();
    if (res) {
      hotSearchWords.value = res;
    }
  } catch (error) {
    // 使用默认数据
    hotSearchWords.value = ['Java', 'Spring', 'Vue', '分布式', '微服务', 'Python'];
  }
};

const loadTodayRecommend = async () => {
  try {
    const res = await fetchLibraryBookRecommend();
    if (res) {
      todayRecommend.value = res.slice(0, 4);
    }
  } catch (error) {
    // 使用模拟数据
    todayRecommend.value = generateMockBooks(4);
  }
};

// 生成模拟数据
const generateMockBooks = (count: number): Book[] => {
  const bookNames = [
    '深入理解Java虚拟机',
    'Spring实战第5版',
    'Vue.js设计与实现',
    'Python编程：从入门到实践',
    '算法导论',
    '重构改善既有代码',
    '代码整洁之道',
    '设计模式',
    'Redis设计与实现',
    'MySQL必知必会',
    'Docker容器实战',
    'Kubernetes权威指南',
    '微服务架构设计',
    '大型网站技术架构',
    '高性能MySQL',
    'Effective Java',
    '深入浅出Node.js'
  ];
  const authors = [
    '周志明',
    'Craig Walls',
    '霍春阳',
    'Eric Matthes',
    'Thomas H. Cormen',
    'Martin Fowler',
    'Robert C. Martin',
    'Gang of Four',
    '黄健宏',
    'Baron Schwartz',
    'Solomon Hykes',
    '龚正',
    'Sam Newman',
    '李智慧',
    'Baron Schwartz',
    'Joshua Bloch',
    '朴灵'
  ];

  return Array.from({ length: count }, (_, i) => ({
    id: `book-${i + 1}`,
    bookName: bookNames[i % bookNames.length],
    author: authors[i % authors.length],
    description: '这是一本关于编程技术的经典书籍，涵盖了核心知识点和最佳实践，适合各层次读者学习参考。',
    coverUrl: '',
    rating: 4 + Math.random(),
    readCount: 1000 + Math.floor(Math.random() * 10000),
    favoriteCount: 100 + Math.floor(Math.random() * 1000),
    categoryName: ['编程开发', '数据库', '架构设计', '运维部署'][i % 4],
    publishDate: '2024-01-15'
  }));
};

// 搜索
const handleSearch = () => {
  if (!searchKeyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }
  router.push(`/library/search?keyword=${encodeURIComponent(searchKeyword.value)}`);
};

const handleHotSearch = (word: string) => {
  searchKeyword.value = word;
  handleSearch();
};

// 分类切换
const handleCategoryChange = (categoryId: string) => {
  activeCategory.value = categoryId;
  pageNo.value = 1;
  loadNewBooks();
};

// 排行榜切换
const handleRankingTabChange = (tab: string) => {
  activeRankingTab.value = tab;
  loadRankingList();
};

// 轮播控制
const prevSlide = () => {
  carouselRef.value?.prev();
};

const nextSlide = () => {
  carouselRef.value?.next();
};

// 加载更多
const loadMore = async () => {
  pageNo.value++;
  try {
    const res = await fetchLibraryBookList({
      keyword: searchKeyword.value,
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      sortBy: activeRankingTab.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res && res.records) {
      if (res.records.length < pageSize.value) {
        hasMore.value = false;
      }
      todayRecommend.value = [...todayRecommend.value, ...res.records];
    }
  } catch (error) {
    hasMore.value = false;
  }
};

const loadMoreRecommend = () => {
  router.push('/library/list');
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/library/detail/${id}`);
};
</script>

<template>
  <div class="library-home">
    <!-- 搜索区域 -->
    <div class="home-header">
      <div class="header-content">
        <h1 class="title">知识图书馆</h1>
        <div class="search-wrapper">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索书名、作者、ISBN..."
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
        <div class="hot-words">
          <span class="hot-label">热门搜索：</span>
          <NTag
            v-for="word in hotSearchWords"
            :key="word"
            :bordered="false"
            class="hot-tag"
            round
            @click="handleHotSearch(word)"
          >
            {{ word }}
          </NTag>
        </div>
      </div>
    </div>

    <div class="home-container">
      <!-- 分类切换区域 -->
      <NCard class="category-card" :bordered="false">
        <div class="category-tabs">
          <div
            v-for="(cat, index) in categoryList"
            :key="cat.id"
            class="category-item"
            :class="[{ active: activeCategory === cat.id }]"
            role="button"
            tabindex="0"
            @click="handleCategoryChange(cat.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <span class="category-icon">{{ cat.icon }}</span>
            <span class="category-name">{{ cat.name }}</span>
          </div>
        </div>
      </NCard>

      <!-- 新书推荐轮播 -->
      <NCard class="carousel-card" :bordered="false">
        <div class="carousel-header">
          <div class="section-title">
            <span class="icon-star"></span>
            <span>新书推荐</span>
          </div>
          <div class="carousel-controls">
            <NButton quaternary circle size="small" @click="prevSlide">
              <template #icon>
                <NIcon aria-hidden="true"><ChevronBackIcon /></NIcon>
              </template>
            </NButton>
            <NButton quaternary circle size="small" @click="nextSlide">
              <template #icon>
                <NIcon aria-hidden="true"><ChevronForwardIcon /></NIcon>
              </template>
            </NButton>
          </div>
        </div>
        <div class="carousel-wrapper">
          <NCarousel
            ref="carouselRef"
            :slides-per-view="4"
            :space-between="20"
            :loop="true"
            :show-arrow="false"
            :show-dots="false"
          >
            <div
              v-for="book in newBooks"
              :key="book.id"
              class="carousel-slide"
              role="button"
              tabindex="0"
              @click="goToDetail(book.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="book-cover">
                <img :src="book.coverUrl || '/placeholder-book.png'" :alt="book.bookName" />
                <div class="book-tag">新书上架</div>
              </div>
              <div class="book-info">
                <h4 class="book-title">{{ book.bookName }}</h4>
                <p class="book-author">{{ book.author }}</p>
                <div class="book-rating">
                  <NRate :value="book.rating || 0" readonly size="small" />
                  <span>{{ formatRating(book.rating) }}</span>
                </div>
              </div>
            </div>
          </NCarousel>
        </div>
      </NCard>

      <!-- 排行榜 -->
      <NCard class="ranking-card" :bordered="false">
        <div class="ranking-header">
          <div class="section-title">
            <span class="icon-trophy"></span>
            <span>图书排行榜</span>
          </div>
          <div class="ranking-tabs">
            <span
              v-for="tab in rankingTabs"
              :key="tab.value"
              class="ranking-tab"
              :class="[{ active: activeRankingTab === tab.value }]"
              role="button"
              tabindex="0"
              @click="handleRankingTabChange(tab.value)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              {{ tab.label }}
            </span>
          </div>
        </div>
        <div class="ranking-content">
          <div
            v-for="(book, index) in rankingList"
            :key="book.id"
            class="ranking-item"
            :class="[{ top: index < 3 }]"
            role="button"
            tabindex="0"
            @click="goToDetail(book.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="rank-num" :class="[`rank-${index + 1}`]">{{ index + 1 }}</div>
            <div class="rank-cover">
              <img :src="book.coverUrl || '/placeholder-book.png'" :alt="book.bookName" />
            </div>
            <div class="rank-info">
              <h5 class="rank-title">{{ book.bookName }}</h5>
              <p class="rank-author">{{ book.author }}</p>
              <div class="rank-stats">
                <span>
                  <NIcon aria-hidden="true"><EyeIcon /></NIcon>
                  {{ book.readCount || 0 }}
                </span>
                <span>
                  <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                  {{ book.favoriteCount || 0 }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 今日推荐 -->
      <NCard class="recommend-card" :bordered="false">
        <div class="recommend-header">
          <div class="section-title">
            <span class="icon-recommend"></span>
            <span>今日推荐</span>
          </div>
          <NButton text type="primary" @click="loadMoreRecommend">
            查看更多
            <template #icon>
              <NIcon aria-hidden="true"><ArrowForwardIcon /></NIcon>
            </template>
          </NButton>
        </div>
        <div class="recommend-grid">
          <div
            v-for="book in todayRecommend"
            :key="book.id"
            class="recommend-item"
            role="button"
            tabindex="0"
            @click="goToDetail(book.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="recommend-cover">
              <img :src="book.coverUrl || '/placeholder-book.png'" :alt="book.bookName" />
            </div>
            <div class="recommend-info">
              <h5 class="recommend-title">{{ book.bookName }}</h5>
              <p class="recommend-author">{{ book.author }}</p>
              <p class="recommend-desc">{{ book.description }}</p>
              <div class="recommend-meta">
                <NTag v-if="book.categoryName" size="small" type="info">{{ book.categoryName }}</NTag>
                <span class="recommend-date">{{ book.publishDate }}</span>
              </div>
            </div>
          </div>
        </div>
      </NCard>

      <!-- 底部加载更多 -->
      <div class="load-more">
        <NButton v-if="hasMore" size="large" @click="loadMore">
          加载更多
          <template #icon>
            <NIcon aria-hidden="true"><RefreshIcon /></NIcon>
          </template>
        </NButton>
        <NEmpty v-else description="没有更多图书了" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.library-home {
  min-height: 100vh;
}

.home-header {
  background: linear-gradient(135deg, #5689fc 0%, #4e7afc 100%);
  padding: 40px 0 60px;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
}

.title {
  font-size: 32px;
  font-weight: 600;
  color: #ffffff;
  margin: 0 0 24px 0;
}

.search-wrapper {
  display: flex;
  justify-content: center;
  gap: 12px;
  max-width: 600px;
  margin: 0 auto 16px;
}

.search-wrapper :deep(.n-input) {
  flex: 1;
  border-radius: 24px;
}

.hot-words {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hot-label {
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
}

.hot-tag {
  cursor: pointer;
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.hot-tag:hover {
  background: rgba(255, 255, 255, 0.3);
}

.home-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 0;
}

/* 分类卡片 */
.category-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.category-tabs {
  display: flex;
  justify-content: space-around;
}

.category-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 24px;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: #666;
}

.category-item:hover {
  background: var(--surface-bg-color);
}

.category-item.active {
  background: #e6f4ff;
  color: #1890ff;
}

.category-icon {
  font-size: 28px;
  margin-bottom: 8px;
}

.category-name {
  font-size: 14px;
  font-weight: 500;
}

/* 新书推荐轮播 */
.carousel-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.carousel-header,
.ranking-header,
.recommend-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.icon-star::before {
  content: '⭐';
  margin-right: 8px;
}

.icon-trophy::before {
  content: '🏆';
  margin-right: 8px;
}

.icon-recommend::before {
  content: '📖';
  margin-right: 8px;
}

.carousel-controls {
  display: flex;
  gap: 8px;
}

.carousel-wrapper {
  margin: 0 -10px;
}

.carousel-slide {
  padding: 0 10px;
  cursor: pointer;
}

.book-cover {
  position: relative;
  aspect-ratio: 3/4;
  border-radius: 12px;
  overflow: hidden;
  background: #e6e6e6;
  margin-bottom: 12px;
  transition: transform 0.3s;
}

.carousel-slide:hover .book-cover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.book-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.book-tag {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 8px;
  background: linear-gradient(135deg, #ff6b6b, #ee5a5a);
  color: #fff;
  font-size: 12px;
  border-radius: 4px;
}

.book-info {
  text-align: left;
}

.book-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-author {
  font-size: 12px;
  color: #999;
  margin: 0 0 8px;
}

.book-rating {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #ff9800;
}

/* 排行榜 */
.ranking-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.ranking-tabs {
  display: flex;
  gap: 16px;
}

.ranking-tab {
  padding: 6px 16px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 14px;
  color: #666;
  background: var(--hover-bg-color);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.ranking-tab:hover {
  background: #e6e6e6;
}

.ranking-tab.active {
  background: #4e80fd;
  color: #ffffff;
}

.ranking-content {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}

.ranking-item {
  display: flex;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.ranking-item:hover {
  background: #f0f0f0;
  transform: translateX(4px);
}

.ranking-item.top .rank-num {
  background: linear-gradient(135deg, #ff6b6b, #ee5a5a);
  color: #fff;
}

.rank-num {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e0e0e0;
  border-radius: 6px;
  font-weight: 600;
  font-size: 14px;
  color: #666;
  margin-right: 12px;
  flex-shrink: 0;
}

.rank-1 {
  background: linear-gradient(135deg, #ffd700, #ffb800);
}

.rank-2 {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
}

.rank-3 {
  background: linear-gradient(135deg, #cd7f32, #b87333);
}

.rank-cover {
  width: 50px;
  height: 66px;
  border-radius: 6px;
  overflow: hidden;
  margin-right: 12px;
  flex-shrink: 0;
}

.rank-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rank-info {
  flex: 1;
  min-width: 0;
}

.rank-title {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-author {
  font-size: 11px;
  color: #999;
  margin: 0 0 6px;
}

.rank-stats {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: #999;
}

.rank-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 今日推荐 */
.recommend-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.recommend-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.recommend-item {
  display: flex;
  padding: 16px;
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

.recommend-item:hover {
  background: #f0f0f0;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.recommend-cover {
  width: 120px;
  height: 160px;
  border-radius: 8px;
  overflow: hidden;
  margin-right: 16px;
  flex-shrink: 0;
}

.recommend-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.recommend-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.recommend-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0 0 8px;
}

.recommend-author {
  font-size: 13px;
  color: #666;
  margin: 0 0 8px;
}

.recommend-desc {
  font-size: 12px;
  color: #999;
  margin: 0 0 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.6;
}

.recommend-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.recommend-date {
  font-size: 12px;
  color: #999;
}

/* 加载更多 */
.load-more {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}

/* 响应式 */
@media (max-width: 768px) {
  .ranking-content {
    grid-template-columns: repeat(2, 1fr);
  }

  .recommend-grid {
    grid-template-columns: 1fr;
  }

  .category-tabs {
    flex-wrap: wrap;
    gap: 8px;
  }

  .category-item {
    padding: 12px 16px;
  }
}
</style>
