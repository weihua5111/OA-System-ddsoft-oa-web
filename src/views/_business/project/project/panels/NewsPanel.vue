<script setup lang="ts">
/**
 * 新闻面板组件
 * j前端参考: ByTheNews.vue
 * 
 * 布局说明：
 * - 左侧：绿色背景新闻卡片（标题、内容摘要、作者信息）
 * - 右侧：轮播图展示
 */
import { ref, onMounted, computed } from 'vue';
import { 
  NCarousel, NButton, NIcon, NScrollbar,
  NAvatar, NTag
} from 'naive-ui';
;
import PanelContainer from '../components/PanelContainer.vue';
import { mockNewsList } from './mock-data';
import type { NewsArticle } from './mock-data';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({
    categoryId: '',
    pageSize: 10,
    showMore: true,
    columnTitle: '社区新闻'
  }),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const loading = ref(false);
const newsList = ref<NewsArticle[]>([]);

// 使用Mock数据
const useMockData = ref(true);

// 当前展示的新闻（从列表取第一条）
const featuredNews = computed(() => newsList.value[0] || null);

// 轮播图列表（使用列表中前4条新闻的封面）
const carouselItems = computed(() => {
  return newsList.value.slice(0, 4).map((item, index) => ({
    id: item.id,
    src: item.coverImage ? `/api${item.coverImage}` : `/image/banner${index + 1}.jpg`,
    title: item.title
  }));
});

/**
 * 获取封面图URL
 */
function getCoverUrl(coverImage: string | undefined): string {
  if (!coverImage) return '/image/default-cover.jpg';
  return `/api${coverImage}`;
}

/**
 * 加载新闻列表
 */
async function loadNewsList() {
  loading.value = true;
  
  try {
    if (useMockData.value) {
      newsList.value = mockNewsList.slice(0, props.config.pageSize || 10);
    } else {
      // 真实API调用
      const res = await fetchNewsList({ 
        pageSize: props.config.pageSize || 10 
      });
      if (res?.data) {
        newsList.value = res.data;
      }
    }
  } catch (error) {
    console.error('加载新闻列表失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 查看详情
 */
function goToDetail(article: NewsArticle) {
  window.open(`/article/${article.id}`, '_blank');
}

/**
 * 跳转新闻列表
 */
function goToNews() {
  window.open('/news/list', '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  loadNewsList();
  emit('refresh');
}

/**
 * 格式化日期
 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '';
  return dateStr.slice(5, 10);
}

onMounted(() => {
  loadNewsList();
});
</script>

<template>
  <PanelContainer 
    :title="config.columnTitle || '社区新闻'" 
    icon="i-carbon-news" 
    :loading="loading" 
    @refresh="handleRefresh"
  >
    <template #header-actions>
      <NButton quaternary circle size="tiny" @click="goToNews">
        <template #icon>
          <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <div class="news-panel">
      <div class="news-content-wrapper">
        <!-- 左侧：绿色背景新闻卡片 -->
        <div 
          class="featured-news-card" 
          :class="{ 'has-data': featuredNews }"
          @click="featuredNews && goToDetail(featuredNews)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <div class="news-inner">
            <!-- 标题 -->
            <div class="news-title">
              {{ featuredNews?.title || '暂无新闻' }}
            </div>
            <div class="news-divider"></div>
            <!-- 内容摘要 -->
            <div class="news-content">
              {{ featuredNews?.summary || '新闻内容加载中...' }}
            </div>
            <!-- 作者信息 -->
            <div class="news-author">
              <span class="author-name">
                {{ featuredNews?.author?.name || '华仔' }}.
              </span>
              <span class="author-views">
                阅读：{{ featuredNews?.viewCount || 6666 }}
              </span>
            </div>
          </div>
        </div>

        <!-- 右侧：轮播图 -->
        <div class="carousel-section">
          <NCarousel 
            :interval="4000" 
            :show-arrow="true" 
            :show-dots="true"
            autoplay
            effect="card"
            :slides-per-view="1"
          >
            <div 
              v-for="(img, index) in carouselItems" 
              :key="img.id || index"
              class="carousel-item"
              @click="goToDetail(newsList.find(n => n.id === img.id)!)"
            >
              <img 
                :src="img.src || `/image/banner${index + 1}.jpg`" 
                :alt="'新闻图片' + (index + 1)" 
              />
            </div>
          </NCarousel>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.news-panel {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
}

.news-content-wrapper {
  display: flex;
  gap: 0;
  height: 301px;
}

/* 左侧绿色背景新闻卡片 - 完全对齐j前端 */
.featured-news-card {
  width: 32%;
  min-width: 200px;
  max-width: 280px;
  background: #58bc58;
  border-radius: 0;
  cursor: pointer;
  transition: opacity 0.3s ease;
  display: flex;
  flex-direction: column;
}

.featured-news-card:hover {
  opacity: 0.9;
}

.news-inner {
  padding: 20px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* 标题样式 - 对齐j前端 */
.news-title {
  font-size: 18px;
  color: #fff;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 分隔线 - 对齐j前端 */
.news-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.3);
  margin: 16px 0;
}

/* 内容样式 - 对齐j前端 */
.news-content {
  font-size: 12px;
  color: #fff;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  flex: 1;
}

/* 作者信息 - 对齐j前端 */
.news-author {
  text-align: center;
  padding-top: 20px;
  font-size: 12px;
  color: #fff;
}

.author-name {
  margin-right: 8px;
}

.author-views {
  color: rgba(255, 255, 255, 0.9);
}

/* 右侧轮播图 - 对齐j前端 */
.carousel-section {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

/* 轮播图样式 - 对齐j前端 */
.carousel-item {
  position: relative;
  height: 301px;
  cursor: pointer;
}

.carousel-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 轮播图指示器样式 */
:deep(.n-carousel .n-carousel-arrow) {
  background: rgba(0, 0, 0, 0.4);
  border-radius: 4px;
}

:deep(.n-carousel .n-carousel-arrow:hover) {
  background: rgba(0, 0, 0, 0.6);
}

/* 轮播图底部指示器 */
:deep(.ant-carousel .slick-slide) {
  text-align: center;
  height: 301px;
  line-height: 160px;
  background: #364d79;
  overflow: hidden;
}

:deep(.ant-carousel .slick-slide h3) {
  color: #fff;
}
</style>
