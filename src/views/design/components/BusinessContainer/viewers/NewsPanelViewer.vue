<script setup lang="ts">
import { ref } from 'vue';
import { View } from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true, text: '更多', openMode: 'newWindow' })
  }
);

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};

interface Banner {
  id: number;
  title: string;
  tag: string;
  time: string;
  color1: string;
  color2: string;
}

interface News {
  id: number;
  title: string;
  source: string;
  time: string;
  views: number;
  cover?: string;
}

const banners = ref<Banner[]>([
  {
    id: 1,
    title: '公司2024年度战略规划发布',
    tag: '公司要闻',
    time: '2024-04-15',
    color1: '#667eea',
    color2: '#764ba2'
  },
  { id: 2, title: '新产品研发取得重大突破', tag: '科技动态', time: '2024-04-14', color1: '#f093fb', color2: '#f5576c' },
  { id: 3, title: '2024年Q1季度业绩创新高', tag: '经营动态', time: '2024-04-13', color1: '#4facfe', color2: '#00f2fe' }
]);

const newsList = ref<News[]>([
  {
    id: 1,
    title: '人力资源部举办新员工入职培训',
    source: '人力资源部',
    time: '2小时前',
    views: 1256,
    cover:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><rect width="200" height="120" fill="%23667eea"/><text x="100" y="65" text-anchor="middle" font-size="24" fill="white">新闻封面</text></svg>'
  },
  { id: 2, title: '市场营销部召开季度工作总结会议', source: '市场营销部', time: '4小时前', views: 892 },
  { id: 3, title: '技术研发团队获得年度创新奖', source: '技术研发部', time: '6小时前', views: 2341 },
  { id: 4, title: '公司健身房正式开放使用', source: '行政部', time: '1天前', views: 567 },
  { id: 5, title: '财务部门完成年度审计工作', source: '财务部', time: '2天前', views: 423 }
]);

const handleClick = (news: News) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="news-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '新闻资讯' }}</span>
      <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
        {{ builtinMore?.text || '更多' }}
        <i class="el-icon-arrow-right"></i>
      </ElButton>
    </div>
    <div class="panel-content">
      <div class="carousel-wrapper">
        <ElCarousel :interval="5000" height="160px" indicator-position="outside" arrow="always">
          <ElCarouselItem v-for="banner in banners" :key="banner.id">
            <div
              class="banner-item"
              :style="{ background: `linear-gradient(135deg, ${banner.color1} 0%, ${banner.color2} 100%)` }"
            >
              <div class="banner-content">
                <div class="banner-tag">{{ banner.tag }}</div>
                <div class="banner-title">{{ banner.title }}</div>
                <div class="banner-time">{{ banner.time }}</div>
              </div>
            </div>
          </ElCarouselItem>
        </ElCarousel>
      </div>
      <div class="news-list">
        <div
          v-for="news in newsList"
          :key="news.id"
          class="news-item"
          role="button"
          tabindex="0"
          @click="handleClick(news)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <ElAvatar v-if="news.cover" :size="48" shape="square" :src="news.cover" class="news-cover" />
          <div class="news-info">
            <div class="news-title">{{ news.title }}</div>
            <div class="news-meta">
              <span class="news-source">{{ news.source }}</span>
              <span class="news-time">{{ news.time }}</span>
              <span class="news-views">
                <ElIcon><View /></ElIcon>
                {{ news.views }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.news-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.panel-content {
  padding: 12px 16px;
}
.carousel-wrapper {
  margin-bottom: 12px;
}
.banner-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  overflow: hidden;
}
.banner-content {
  text-align: center;
  color: #fff;
  padding: 20px;
}
.banner-tag {
  display: inline-block;
  padding: 4px 12px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 12px;
  margin-bottom: 8px;
}
.banner-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}
.banner-time {
  font-size: 12px;
  opacity: 0.8;
}
.news-list {
  max-height: 280px;
  overflow-y: auto;
}
.news-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}
.news-item:hover {
  background: #f9fafb;
}
.news-item:last-child {
  border-bottom: none;
}
.news-cover {
  flex-shrink: 0;
}
.news-info {
  flex: 1;
  min-width: 0;
}
.news-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.news-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
.news-views {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
