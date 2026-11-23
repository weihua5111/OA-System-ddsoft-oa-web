<script setup lang="ts">
/**
 * 新闻面板组件变体2
 *
 * 功能说明：
 * 1. 新闻列表展示（多列布局）
 * 2. 热点新闻排行展示
 * 3. 支持点击查看详情
 * 4. 支持"更多"链接跳转
 *
 * j前端参考：
 * - 旧tr/src/views/project/ByTheNews.vue (热点新闻+轮播图布局)
 * - 旧tr/src/views/project/ByTheNewsTwo.vue (排行列表+轮播图布局)
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NCarousel, NEmpty, NIcon, NSpin, NTag } from 'naive-ui';
import { EllipsisVerticalOutline, FlameOutline } from '@vicons/ionicons5';
import { fetchNewsCategoryList, fetchNewsList } from '@/service/api/project';
import type { NewsArticle, NewsCategory } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const newsList = ref<NewsArticle[]>([]);
const categoryList = ref<NewsCategory[]>([]);
const activeCategory = ref<string>('');
const carouselImages = ref<Array<{ src: string; id: string }>>([]);
const showCarousel = ref(true);

// 计算热点新闻（前5条）
const hotNews = computed(() => newsList.value.slice(0, 5));

// 常规新闻列表
const regularNews = computed(() => newsList.value.slice(5));

/**
 * 获取封面图URL
 */
function getCoverUrl(coverImage: string | undefined): string {
  if (!coverImage) return '/image/default-cover.jpg';
  return `/api${coverImage}`;
}

/**
 * 加载新闻分类
 */
async function loadCategory() {
  try {
    const res = await fetchNewsCategoryList();
    if (res?.data) {
      categoryList.value = res.data;
    }
  } catch (error) {
    console.error('加载分类失败:', error);
  }
}

/**
 * 加载新闻列表
 */
async function loadNewsList() {
  loading.value = true;

  try {
    const res = await fetchNewsList({
      categoryId: activeCategory.value || undefined,
      pageSize: 15
    });
    if (res?.data) {
      newsList.value = res.data;
      // 模拟轮播图数据（实际项目中从API获取）
      carouselImages.value = res.data.slice(0, 4).map((item, index) => ({
        id: item.id,
        src: item.coverImage ? `/api${item.coverImage}` : `/image/banner${index + 1}.jpg`
      }));
    }
  } catch (error) {
    console.error('加载新闻列表失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 分类切换
 */
function handleCategoryChange(categoryId: string) {
  activeCategory.value = categoryId;
  loadNewsList();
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
  loadCategory();
  emit('refresh');
}

/**
 * 格式化日期
 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '';
  return dateStr.slice(5, 10);
}

/**
 * 获取排名样式
 */
function getRankStyle(rank: number): Record<string, string> {
  if (rank === 1) return { background: '#ff4d4f', color: '#fff' };
  if (rank === 2) return { background: '#ff7a45', color: '#fff' };
  if (rank === 3) return { background: '#ffa940', color: '#fff' };
  return { background: '#f0f0f0', color: '#666' };
}

onMounted(() => {
  loadCategory();
  loadNewsList();
});
</script>

<template>
  <PanelContainer title="热点新闻" icon="i-mdi-newspaper" :loading="loading" @refresh="handleRefresh">
    <template #header-actions>
      <NButton quaternary circle size="tiny" @click="goToNews">
        <template #icon>
          <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <div class="news-panel2">
      <NSpin :show="loading">
        <!-- 左侧：热点新闻排行 -->
        <div class="hot-news-section">
          <div class="section-header">
            <NIcon :component="FlameOutline" class="section-icon" aria-hidden="true" />
            <span>热点新闻</span>
          </div>

          <NEmpty v-if="hotNews.length === 0" description="暂无热点新闻" size="small" />

          <div v-else class="hot-news-list">
            <div
              v-for="(item, index) in hotNews"
              :key="item.id"
              class="hot-news-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="rank-number" :style="getRankStyle(index + 1)">
                {{ index + 1 }}
              </div>
              <div class="hot-content">
                <div class="hot-title">{{ item.title }}</div>
                <div class="hot-meta">
                  <span class="hot-views">
                    <i class="i-carbon-view"></i>
                    {{ item.viewCount || 0 }}
                  </span>
                  <span class="hot-date">{{ formatDate(item.createTime) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：轮播图 + 新闻列表 -->
        <div class="news-main-section">
          <!-- 轮播图 -->
          <div v-if="showCarousel && carouselImages.length > 0" class="carousel-container">
            <NCarousel :interval="4000" :show-arrow="true" :show-dots="true" autoplay effect="card">
              <div
                v-for="img in carouselImages"
                :key="img.id"
                class="carousel-item"
                @click="goToDetail(newsList.find(n => n.id === img.id)!)"
              >
                <img :src="img.src" alt="新闻图片" />
                <div class="carousel-caption">
                  {{ newsList.find(n => n.id === img.id)?.title || '' }}
                </div>
              </div>
            </NCarousel>
          </div>

          <!-- 新闻列表 -->
          <div class="news-list-section">
            <NEmpty v-if="regularNews.length === 0" description="暂无更多新闻" size="small" />

            <div v-else class="news-list">
              <div
                v-for="item in regularNews"
                :key="item.id"
                class="news-item"
                role="button"
                tabindex="0"
                @click="goToDetail(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div v-if="item.coverImage" class="news-cover">
                  <img :src="getCoverUrl(item.coverImage)" alt="封面" />
                </div>
                <div class="news-content">
                  <div class="news-title">{{ item.title }}</div>
                  <div class="news-meta">
                    <NTag v-if="item.category" size="small" type="info">
                      {{ item.category.name }}
                    </NTag>
                    <span class="news-date">{{ formatDate(item.createTime) }}</span>
                    <span class="news-views">
                      <i class="i-carbon-view"></i>
                      {{ item.viewCount || 0 }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 更多按钮 -->
            <div class="more-btn-container">
              <NButton type="primary" text @click="goToNews">
                查看更多
                <template #icon>
                  <NIcon :component="ChevronRightOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>
        </div>
      </NSpin>
    </div>
  </PanelContainer>
</template>

<style scoped>
.news-panel2 {
  display: flex;
  gap: 16px;
  padding: 16px;
  min-height: 350px;
}

/* 热点新闻区域 */
.hot-news-section {
  width: 200px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 2px solid rgb(var(--primary-color));
}

.section-icon {
  color: #ff4d4f;
  font-size: 18px;
}

.hot-news-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hot-news-item {
  display: flex;
  gap: 10px;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.hot-news-item:hover {
  background-color: var(--hover-bg-color);
}

.rank-number {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

.hot-content {
  flex: 1;
  min-width: 0;
}

.hot-title {
  font-size: 13px;
  color: var(--text-1);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.hot-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-3);
  margin-top: 4px;
}

.hot-views {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* 新闻主体区域 */
.news-main-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

/* 轮播图 */
.carousel-container {
  height: 160px;
  border-radius: 8px;
  overflow: hidden;
}

.carousel-item {
  position: relative;
  height: 160px;
  cursor: pointer;
}

.carousel-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carousel-caption {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px 12px 8px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:deep(.n-carousel .n-carousel-arrow) {
  background: rgba(0, 0, 0, 0.4);
}

:deep(.n-carousel .n-carousel-arrow:hover) {
  background: rgba(0, 0, 0, 0.6);
}

/* 新闻列表 */
.news-list-section {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
}

.news-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.news-item {
  display: flex;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.news-item:hover {
  background-color: var(--hover-bg-color);
}

.news-cover {
  width: 60px;
  height: 45px;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
}

.news-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.news-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.news-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-3);
  margin-top: 4px;
}

.news-date {
  color: var(--text-3);
}

.news-views {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* 更多按钮 */
.more-btn-container {
  text-align: center;
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
  margin-top: 8px;
}
</style>
