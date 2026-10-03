<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPagination,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  type BookCategory,
  type BookItem,
  type EditorRecommend,
  type HotSearchWord,
  fetchBookCategories,
  fetchBookList,
  fetchEditorRecommend,
  fetchHotSearchWords
} from './api';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const activeCategory = ref('all');
const activeSort = ref('rating');
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);
const bookList = ref<BookItem[]>([]);
const categoryList = ref<BookCategory[]>([]);
const editorRecommend = ref<EditorRecommend[]>([]);
const hotSearchWords = ref<HotSearchWord[]>([]);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

onMounted(() => {
  loadBookList();
  loadCategories();
  loadHotSearch();
  loadEditorRecommend();
});

const loadBookList = async () => {
  loading.value = true;
  try {
    const res = await fetchBookList({
      keyword: searchKeyword.value,
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      sortBy: activeSort.value as 'rating' | 'hot' | 'new' | 'favorite',
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      bookList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载图书列表失败');
  } finally {
    loading.value = false;
  }
};

const loadCategories = async () => {
  try {
    const res = await fetchBookCategories();
    categoryList.value = res;
  } catch (error) {
    categoryList.value = [
      { id: 'all', name: '全部', count: 100 },
      { id: 'programming', name: '编程开发', count: 45 },
      { id: 'database', name: '数据库', count: 20 },
      { id: 'algorithm', name: '算法架构', count: 15 },
      { id: 'devops', name: '运维部署', count: 10 },
      { id: 'product', name: '产品设计', count: 10 }
    ];
  }
};

const loadHotSearch = async () => {
  try {
    const res = await fetchHotSearchWords(6);
    hotSearchWords.value = res;
  } catch (error) {
    hotSearchWords.value = [
      { id: 1, keyword: 'Java', count: 1256 },
      { id: 2, keyword: 'Spring', count: 1089 },
      { id: 3, keyword: 'Vue', count: 956 },
      { id: 4, keyword: '分布式', count: 823 },
      { id: 5, keyword: '微服务', count: 756 },
      { id: 6, keyword: 'Python', count: 698 }
    ];
  }
};

const loadEditorRecommend = async () => {
  try {
    const res = await fetchEditorRecommend(3);
    editorRecommend.value = res;
  } catch (error) {
    editorRecommend.value = [
      { id: '1', bookName: '深入理解Java虚拟机', author: '周志明', coverUrl: '' },
      { id: '2', bookName: 'Spring实战', author: 'Craig Walls', coverUrl: '' },
      { id: '3', bookName: 'Vue.js设计与实现', author: '霍春阳', coverUrl: '' }
    ];
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadBookList();
};

const handleHotSearch = (keyword: string) => {
  searchKeyword.value = keyword;
  handleSearch();
};

const handleCategoryChange = (categoryId: string | number) => {
  activeCategory.value = String(categoryId);
  pageNo.value = 1;
  loadBookList();
};

const handleSortChange = (sort: string) => {
  activeSort.value = sort;
  pageNo.value = 1;
  loadBookList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadBookList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToBookDetail = (id: string) => {
  router.push(`/library/book/detail/${id}`);
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<template>
  <div class="library-container">
    <!-- 搜索区域 -->
    <div class="library-header">
      <h2>知识图书馆</h2>
      <div class="search-bar">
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

    <!-- 热门搜索 -->
    <div class="hot-search">
      <span class="hot-title">热门搜索:</span>
      <NTag
        v-for="word in hotSearchWords"
        :key="word.id"
        :bordered="false"
        class="hot-tag"
        @click="handleHotSearch(word.keyword)"
      >
        {{ word.keyword }}
      </NTag>
    </div>

    <NGrid :cols="4" :x-gap="24" :y-gap="24">
      <!-- 左侧边栏 -->
      <NGi :span="1">
        <!-- 图书分类 -->
        <NCard class="sidebar-card" title="图书分类">
          <div class="category-list">
            <div
              v-for="item in categoryList"
              :key="item.id"
              class="category-item"
              :class="[{ active: activeCategory === item.id }]"
              role="button"
              tabindex="0"
              @click="handleCategoryChange(item.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <span>{{ item.name }}</span>
              <span class="count">({{ item.count }})</span>
            </div>
          </div>
        </NCard>

        <!-- 主编推荐 -->
        <NCard class="sidebar-card" title="主编推荐" style="margin-top: 16px">
          <div class="recommend-list">
            <div
              v-for="book in editorRecommend"
              :key="book.id"
              class="recommend-item"
              role="button"
              tabindex="0"
              @click="goToBookDetail(book.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <img :src="book.coverUrl || '/placeholder.png'" class="recommend-cover" alt="" />
              <div class="recommend-info">
                <div class="recommend-name">{{ book.bookName }}</div>
                <div class="recommend-author">{{ book.author }}</div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧内容 -->
      <NGi :span="3">
        <!-- 排行榜标签 -->
        <NTabs v-model:value="activeSort" type="line" class="rank-tabs" @update:value="handleSortChange">
          <NTabPane name="rating" tab="好评榜" />
          <NTabPane name="hot" tab="热门榜" />
          <NTabPane name="new" tab="新品榜" />
          <NTabPane name="favorite" tab="收藏榜" />
        </NTabs>

        <!-- 图书列表 -->
        <div v-loading="loading" class="book-list">
          <NEmpty v-if="!loading && bookList.length === 0" description="暂无图书" />
          <div v-else class="book-grid">
            <NCard v-for="item in bookList" :key="item.id" class="book-card" hoverable @click="goToBookDetail(item.id)">
              <div class="book-cover">
                <img :src="item.coverUrl || '/placeholder.png'" :alt="item.bookName" />
              </div>
              <div class="book-info">
                <h4 class="book-name">{{ item.bookName }}</h4>
                <div class="book-author">{{ item.author }}</div>
                <div class="book-desc">{{ item.description }}</div>
                <div class="book-stats">
                  <span>
                    <NIcon aria-hidden="true"><EyeIcon /></NIcon>
                    {{ item.readCount || 0 }}
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><HeartIcon /></NIcon>
                    {{ item.favoriteCount || 0 }}
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><StarIcon /></NIcon>
                    {{ formatRating(item.rating) }}
                  </span>
                </div>
              </div>
            </NCard>
          </div>
        </div>

        <!-- 分页 -->
        <div v-if="totalCount > 0" class="pagination">
          <NPagination
            v-model:page="pageNo"
            :page-count="totalPages"
            :page-slot="7"
            show-quick-jumper
            @update:page="handlePageChange"
          />
        </div>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.library-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.library-header {
  text-align: center;
  margin-bottom: 24px;
}

.library-header h2 {
  font-size: 28px;
  margin: 0 0 20px 0;
  color: #333;
}

.search-bar {
  display: flex;
  gap: 12px;
  max-width: 600px;
  margin: 0 auto;
}

.hot-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.hot-title {
  font-size: 14px;
  color: #999;
}

.hot-tag {
  cursor: pointer;
}

.sidebar-card {
  border-radius: 8px;
  position: sticky;
  top: 20px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-item {
  display: flex;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 6px;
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
  background: var(--hover-bg-color);
}

.category-item.active {
  background: #e6f4ff;
  color: #1890ff;
}

.category-item .count {
  font-size: 12px;
  color: #999;
}

.recommend-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.recommend-item {
  display: flex;
  gap: 12px;
  cursor: pointer;
  transition: opacity 0.3s;
}

.recommend-item:hover {
  opacity: 0.8;
}

.recommend-cover {
  width: 50px;
  height: 70px;
  object-fit: cover;
  border-radius: 4px;
}

.recommend-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.recommend-author {
  font-size: 12px;
  color: #999;
}

.rank-tabs {
  margin-bottom: 20px;
}

.book-list {
  min-height: 400px;
}

.book-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 20px;
}

.book-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 8px;
  overflow: hidden;
}

.book-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.book-cover {
  aspect-ratio: 3/4;
  overflow: hidden;
  border-radius: 6px;
  margin-bottom: 12px;
}

.book-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.book-name {
  font-size: 15px;
  font-weight: 500;
  color: #333;
  margin: 0 0 6px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-author {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}

.book-desc {
  font-size: 12px;
  color: #666;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  margin-bottom: 8px;
}

.book-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}

.book-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>
