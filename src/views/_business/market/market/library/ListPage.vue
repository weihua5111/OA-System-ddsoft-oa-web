<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NButtonGroup,
  NCard,
  NEmpty,
  NIcon,
  NPagination,
  NRate,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchLibraryBookList, fetchLibraryCategoryList } from '@/service/api/market';
import BookCard from './BookCard.vue';
import BookFilter from './BookFilter.vue';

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
  createTime?: string;
}

interface Category {
  id: string;
  name: string;
  count?: number;
  children?: Category[];
}

const router = useRouter();
const route = useRoute();
const message = useMessage();

const activeCategoryId = ref('all');
const sortBy = ref('readCount');
const viewMode = ref<'grid' | 'list'>('grid');

const bookList = ref<Book[]>([]);
const loading = ref(false);
const pageNum = ref(1);
const pageSize = ref(20);
const total = ref(0);

// 筛选参数
const filterParams = ref<any>({});

const categoryTree = ref<Category[]>([
  {
    id: 'all',
    name: '全部图书',
    count: 10258,
    children: [
      { id: 'literature', name: '文学', count: 2156 },
      { id: 'tech', name: '科技', count: 1892 },
      { id: 'history', name: '历史', count: 1654 },
      { id: 'economy', name: '经济', count: 1432 }
    ]
  },
  {
    id: 'education',
    name: '教育',
    count: 1256,
    children: [
      { id: 'pedagogy', name: '教育学', count: 456 },
      { id: 'psychology', name: '心理学', count: 398 },
      { id: 'language', name: '语言学', count: 402 }
    ]
  },
  {
    id: 'law',
    name: '法律',
    count: 892
  },
  {
    id: 'art',
    name: '艺术',
    count: 976,
    children: [
      { id: 'painting', name: '绘画', count: 234 },
      { id: 'music', name: '音乐', count: 198 },
      { id: 'film', name: '影视', count: 156 }
    ]
  }
]);

const sortTabs = [
  { label: '综合', value: 'readCount' },
  { label: '热度', value: 'readCount' },
  { label: '评分', value: 'rating' },
  { label: '最新', value: 'createTime' }
];

const currentCategoryName = computed(() => {
  const findCategory = (categories: Category[], id: string): string | null => {
    for (const cat of categories) {
      if (cat.id === id) return cat.name;
      if (cat.children) {
        const found = findCategory(cat.children, id);
        if (found) return found;
      }
    }
    return null;
  };
  return findCategory(categoryTree.value, activeCategoryId.value) || '全部图书';
});

const loadBookList = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pageNum.value,
      pageSize: pageSize.value,
      ...filterParams.value
    };
    if (activeCategoryId.value !== 'all') {
      params.categoryId = activeCategoryId.value;
    }
    params.sortBy = sortBy.value;

    const res = await fetchLibraryBookList(params);
    if (res && res.list) {
      bookList.value = res.list;
      total.value = res.total;
    } else {
      bookList.value = generateMockBooks();
      total.value = 40;
    }
  } catch (error) {
    bookList.value = generateMockBooks();
    total.value = 40;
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
    '红楼梦',
    '西游记',
    '三国演义',
    '水浒传'
  ];
  const authors = ['周志明', 'Craig Walls', '霍春阳', '曹雪芹', '吴承恩', '罗贯中', '施耐庵'];

  return Array.from({ length: 12 }, (_, i) => ({
    id: `book-${i + 1}`,
    bookName: books[i % books.length],
    author: authors[i % authors.length],
    coverImage: '',
    description: '这是一本经典著作，涵盖了丰富的知识内容，适合各层次读者学习参考。',
    categoryName: currentCategoryName.value,
    rating: 4 + Math.random(),
    readCount: 1000 + Math.floor(Math.random() * 10000),
    favoriteCount: 100 + Math.floor(Math.random() * 1000),
    createTime: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString()
  }));
};

const isNewBook = (createTime?: string) => {
  if (!createTime) return false;
  const days = (Date.now() - new Date(createTime).getTime()) / (1000 * 60 * 60 * 24);
  return days <= 30;
};

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const handleCategoryClick = (category: Category) => {
  activeCategoryId.value = category.id;
  pageNum.value = 1;
  loadBookList();
};

const handleSortChange = (value: string) => {
  sortBy.value = value;
  pageNum.value = 1;
  loadBookList();
};

const handleFilterChange = (filters: any) => {
  filterParams.value = filters;
  pageNum.value = 1;
  loadBookList();
};

const handlePageChange = (page: number) => {
  pageNum.value = page;
  loadBookList();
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

const goHome = () => {
  router.push('/market/library');
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};

watch(
  () => route.query.category,
  category => {
    if (category) {
      activeCategoryId.value = category as string;
      loadBookList();
    }
  },
  { immediate: true }
);

onMounted(() => {
  loadBookList();
});
</script>

<template>
  <div class="list-page">
    <div class="page-container">
      <!-- 左侧分类树 -->
      <aside class="sidebar">
        <NCard class="category-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <span class="icon">📂</span>
              <span>分类目录</span>
            </div>
          </template>
          <div class="category-tree">
            <div v-for="category in categoryTree" :key="category.id" class="category-node">
              <div
                class="category-item"
                :class="[{ active: activeCategoryId === category.id }]"
                role="button"
                tabindex="0"
                @click="handleCategoryClick(category)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <span class="category-name">{{ category.name }}</span>
                <span class="category-count">{{ category.count }}</span>
              </div>
              <div v-if="category.children && category.children.length" class="sub-categories">
                <div
                  v-for="sub in category.children"
                  :key="sub.id"
                  class="sub-item"
                  :class="[{ active: activeCategoryId === sub.id }]"
                  role="button"
                  tabindex="0"
                  @click="handleCategoryClick(sub)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  {{ sub.name }}
                </div>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 筛选组件 -->
        <BookFilter @filter="handleFilterChange" />
      </aside>

      <!-- 右侧内容 -->
      <main class="main-content">
        <!-- 面包屑 -->
        <div class="breadcrumb">
          <NBreadcrumb>
            <NBreadcrumbItem @click="goHome">图书馆</NBreadcrumbItem>
            <NBreadcrumbItem>{{ currentCategoryName }}</NBreadcrumbItem>
          </NBreadcrumb>
        </div>

        <!-- 排序和视图 -->
        <div class="content-header">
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
          <div class="view-controls">
            <span class="total">共 {{ total }} 本</span>
            <NButtonGroup size="small">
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

        <!-- 图书网格 -->
        <div v-if="viewMode === 'grid'" class="book-grid">
          <BookCard v-for="book in bookList" :key="book.id" :book="book" @click="goToDetail(book.id)" />
        </div>

        <!-- 图书列表 -->
        <div v-else class="book-list">
          <div
            v-for="book in bookList"
            :key="book.id"
            class="book-item"
            role="button"
            tabindex="0"
            @click="goToDetail(book.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="book-cover">
              <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
              <div v-if="isNewBook(book.createTime)" class="book-tag">新书</div>
            </div>
            <div class="book-info">
              <h3 class="book-title">{{ book.bookName }}</h3>
              <p class="book-author">{{ book.author || '未知作者' }}</p>
              <div class="book-rating">
                <NRate :value="book.rating || 0" readonly size="small" />
                <span class="rating-value">{{ formatRating(book.rating) }}</span>
              </div>
              <p class="book-desc">{{ book.description || '暂无简介' }}</p>
              <div class="book-meta">
                <span>
                  <NIcon aria-hidden="true"><EyeIcon /></NIcon>
                  {{ formatCount(book.readCount) }}
                </span>
                <span>
                  <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                  {{ formatCount(book.favoriteCount) }}
                </span>
                <NTag v-if="book.categoryName" size="small" type="info">{{ book.categoryName }}</NTag>
              </div>
            </div>
            <div class="book-actions">
              <NButton type="primary" block @click.stop="handleRead(book.id)">立即阅读</NButton>
              <NButton block @click.stop="handleFavorite(book)">收藏</NButton>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <NEmpty v-if="bookList.length === 0 && !loading" description="暂无图书" />

        <!-- 加载状态 -->
        <div v-if="loading" class="loading-wrapper">
          <NSpin size="large" />
        </div>

        <!-- 分页 -->
        <div v-if="total > 0" class="pagination-wrapper">
          <NPagination v-model:page="pageNum" :page-size="pageSize" :total="total" @update:page="handlePageChange" />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.list-page {
  min-height: 100vh;
  padding: 20px 0;
}

.page-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  display: flex;
  gap: 24px;
}

.sidebar {
  width: 280px;
  flex-shrink: 0;
}

.category-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}

.icon {
  font-size: 20px;
}

.category-tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-node {
  margin-bottom: 8px;
}

.category-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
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

.category-item:hover {
  background: var(--hover-bg-color);
}

.category-item.active {
  background: #667eea;
  color: #fff;
}

.category-name {
  font-size: 14px;
}

.category-count {
  font-size: 12px;
  color: #999;
}

.category-item.active .category-count {
  color: rgba(255, 255, 255, 0.8);
}

.sub-categories {
  margin-left: 24px;
  margin-top: 4px;
}

.sub-item {
  padding: 8px 12px;
  font-size: 13px;
  color: #666;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.sub-item:hover {
  background: var(--hover-bg-color);
  color: #667eea;
}

.sub-item.active {
  background: #e8eaff;
  color: #667eea;
}

.main-content {
  flex: 1;
  min-width: 0;
}

.breadcrumb {
  margin-bottom: 16px;
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgb(var(--container-bg-color));
  padding: 16px 20px;
  border-radius: 12px;
  margin-bottom: 20px;
}

.sort-tabs {
  display: flex;
  gap: 8px;
}

.sort-tab {
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 14px;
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

.view-controls {
  display: flex;
  align-items: center;
  gap: 16px;
}

.total {
  font-size: 14px;
  color: #999;
}

/* 网格视图 */
.book-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

/* 列表视图 */
.book-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.book-item {
  display: flex;
  gap: 20px;
  padding: 20px;
  background: rgb(var(--container-bg-color));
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

.book-item:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.book-cover {
  position: relative;
  width: 120px;
  height: 160px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  background: #e6e6e6;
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
  padding: 2px 8px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  font-size: 11px;
  border-radius: 4px;
}

.book-info {
  flex: 1;
  min-width: 0;
}

.book-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin: 0 0 8px;
}

.book-author {
  font-size: 14px;
  color: #667eea;
  margin: 0 0 8px;
}

.book-rating {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.rating-value {
  font-size: 14px;
  color: #ff9800;
  font-weight: 500;
}

.book-desc {
  font-size: 13px;
  color: #666;
  margin: 0 0 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.6;
}

.book-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.book-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.book-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
  width: 100px;
}

.loading-wrapper {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}

/* 响应式 */
@media (max-width: 1024px) {
  .page-container {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
  }

  .book-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .book-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .book-item {
    flex-direction: column;
  }

  .book-cover {
    width: 100%;
    height: 200px;
  }

  .book-actions {
    flex-direction: row;
    width: 100%;
  }
}
</style>
