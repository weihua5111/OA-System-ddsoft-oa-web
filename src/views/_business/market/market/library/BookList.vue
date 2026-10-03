<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NButtonGroup,
  NCard,
  NEmpty,
  NIcon,
  NPagination,
  NRate,
  NSelect,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchLibraryBookList } from '@/service/api/market';
import BookCard from './BookCard.vue';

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

// 筛选
const filterCategory = ref<string | null>(null);
const sortBy = ref('readCount');
const filterRating = ref(0);
const viewMode = ref<'grid' | 'list'>('grid');

// 数据
const bookList = ref<Book[]>([]);
const loading = ref(false);

// 分页
const pageNum = ref(1);
const pageSize = ref(24);
const total = ref(0);

// 选项
const categoryOptions = [
  { label: '全部分类', value: '' },
  { label: '文学', value: 'literature' },
  { label: '科技', value: 'tech' },
  { label: '历史', value: 'history' },
  { label: '经济', value: 'economy' },
  { label: '教育', value: 'education' },
  { label: '法律', value: 'law' },
  { label: '艺术', value: 'art' }
];

const sortOptions = [
  { label: '综合排序', value: 'readCount' },
  { label: '按热度', value: 'readCount' },
  { label: '按评分', value: 'rating' },
  { label: '最新上架', value: 'createTime' }
];

// 加载数据
const loadBookList = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pageNum.value,
      pageSize: pageSize.value
    };
    if (filterCategory.value) {
      params.categoryId = filterCategory.value;
    }
    if (route.query.keyword) {
      params.keyword = route.query.keyword;
    }
    params.sortBy = sortBy.value;

    const res = await fetchLibraryBookList(params);
    if (res && res.list) {
      bookList.value = res.list;
      total.value = res.total;
    } else {
      bookList.value = generateMockBooks();
      total.value = 48;
    }
  } catch (error) {
    bookList.value = generateMockBooks();
    total.value = 48;
  } finally {
    loading.value = false;
  }
};

const generateMockBooks = (): Book[] => {
  const books = [
    '深入理解Java虚拟机',
    'Spring实战第5版',
    'Vue.js设计与实现',
    'Python编程',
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
    '深入浅出Node.js',
    '计算机网络：自顶向下方法',
    '操作系统概念',
    '编译原理'
  ];
  const authors = ['周志明', 'Craig Walls', '霍春阳', 'Eric Matthes', 'Thomas H. Cormen'];

  return Array.from({ length: 20 }, (_, i) => ({
    id: `book-${i + 1}`,
    bookName: books[i % books.length],
    author: authors[i % authors.length],
    coverImage: '',
    description: '这是一本关于编程技术的经典书籍，涵盖了核心知识点和最佳实践。',
    categoryName: ['文学', '科技', '历史', '经济'][i % 4],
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

// 事件
const handleSearch = () => {
  pageNum.value = 1;
  loadBookList();
};

const handleReset = () => {
  filterCategory.value = null;
  sortBy.value = 'readCount';
  filterRating.value = 0;
  pageNum.value = 1;
  loadBookList();
};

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

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

// 监听路由变化
watch(
  () => route.query,
  () => {
    if (route.query.keyword) {
      loadBookList();
    }
  }
);

onMounted(() => {
  loadBookList();
});
</script>

<template>
  <div class="book-list">
    <!-- 筛选栏 -->
    <NCard class="filter-bar" :bordered="false">
      <div class="filter-row">
        <div class="filter-item">
          <span class="filter-label">分类：</span>
          <NSelect
            v-model:value="filterCategory"
            :options="categoryOptions"
            placeholder="全部分类"
            clearable
            style="width: 160px"
          />
        </div>
        <div class="filter-item">
          <span class="filter-label">排序：</span>
          <NSelect v-model:value="sortBy" :options="sortOptions" style="width: 140px" />
        </div>
        <div class="filter-item">
          <span class="filter-label">评分：</span>
          <NRate v-model:value="filterRating" allow-half />
        </div>
        <NButton type="primary" @click="handleSearch">筛选</NButton>
        <NButton @click="handleReset">重置</NButton>
      </div>
    </NCard>

    <!-- 图书列表 -->
    <div class="list-content">
      <div class="list-header">
        <span class="total-count">
          共找到
          <strong>{{ total }}</strong>
          本图书
        </span>
        <div class="view-toggle">
          <NButtonGroup>
            <NButton :type="viewMode === 'grid' ? 'primary' : 'default'" @click="viewMode = 'grid'">
              <template #icon>
                <NIcon aria-hidden="true"><GridIcon /></NIcon>
              </template>
            </NButton>
            <NButton :type="viewMode === 'list' ? 'primary' : 'default'" @click="viewMode = 'list'">
              <template #icon>
                <NIcon aria-hidden="true"><ListIcon /></NIcon>
              </template>
            </NButton>
          </NButtonGroup>
        </div>
      </div>

      <!-- 网格视图 -->
      <div v-if="viewMode === 'grid'" class="book-grid">
        <BookCard v-for="book in bookList" :key="book.id" :book="book" @click="goToDetail(book.id)" />
        <NEmpty v-if="bookList.length === 0 && !loading" description="暂无数据" />
      </div>

      <!-- 列表视图 -->
      <div v-else class="book-list-view">
        <div
          v-for="book in bookList"
          :key="book.id"
          class="list-item"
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
            <p class="item-desc">{{ book.description || '暂无简介' }}</p>
            <div class="item-meta">
              <span class="meta-item">
                <NIcon aria-hidden="true"><StarIcon /></NIcon>
                {{ formatRating(book.rating) }}
              </span>
              <span class="meta-item">
                <NIcon aria-hidden="true"><EyeIcon /></NIcon>
                {{ formatCount(book.readCount) }}
              </span>
              <span class="meta-item">
                <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                {{ formatCount(book.favoriteCount) }}
              </span>
              <NTag v-if="book.categoryName" size="small" type="info">{{ book.categoryName }}</NTag>
            </div>
          </div>
          <div class="item-action">
            <NButton type="primary" size="small">立即阅读</NButton>
            <NButton size="small">收藏</NButton>
          </div>
        </div>
        <NEmpty v-if="bookList.length === 0 && !loading" description="暂无数据" />
      </div>

      <!-- 加载状态 -->
      <div v-if="loading" class="loading-container">
        <NSpin size="large" />
        <span>加载中...</span>
      </div>

      <!-- 分页 -->
      <div v-if="total > 0" class="pagination-wrapper">
        <NPagination
          v-model:page="pageNum"
          :page-size="pageSize"
          :page-sizes="[12, 24, 36, 48]"
          :total="total"
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.book-list {
  min-height: 100vh;
  background: var(--hover-bg-color);
  padding: 20px 0;
}

.filter-bar {
  border-radius: 12px;
  margin-bottom: 20px;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 14px;
  color: #666;
}

.list-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 24px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.total-count {
  font-size: 14px;
  color: #666;
}

.total-count strong {
  color: #667eea;
  font-size: 16px;
}

/* 网格视图 */
.book-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

/* 列表视图 */
.book-list-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.list-item {
  display: flex;
  gap: 20px;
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

.list-item:hover {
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
  margin: 0 0 8px;
}

.item-author {
  font-size: 13px;
  color: #667eea;
  margin: 0 0 8px;
}

.item-desc {
  font-size: 13px;
  color: #999;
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
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

.item-action {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
}

.loading-container {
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
@media (max-width: 1024px) {
  .book-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .book-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .filter-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .list-item {
    flex-direction: column;
  }

  .item-cover {
    width: 100%;
    height: 200px;
  }

  .item-action {
    flex-direction: row;
  }
}
</style>
