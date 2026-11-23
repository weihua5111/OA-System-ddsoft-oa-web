<script setup lang="ts">
import { computed, ref } from 'vue';
import type { CarouselInstance } from 'element-plus';
import { safeOpenUrl } from '@/utils/safeUrl';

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
    title?: string;
    images?: CarouselImage[];
    autoplay?: boolean;
    interval?: number;
    type?: 'default' | 'card';
    arrow?: 'always' | 'hover' | 'never';
    indicatorPosition?: '' | 'outside' | 'none';
    showThumbnails?: boolean;
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true }),
    title: '图片轮播',
    images: () => [
      {
        id: 1,
        title: '企业年度会议盛况',
        description: '2024年度总结大会圆满召开，回顾过去一年的发展成果，展望新一年的战略规划。',
        image:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="%23667eea"/><text x="400" y="200" text-anchor="middle" font-size="48" fill="white">年度会议</text><text x="400" y="250" text-anchor="middle" font-size="24" fill="white" opacity="0.8">2024</text></svg>',
        category: '公司动态',
        date: '2024-04-15',
        views: 1234
      },
      {
        id: 2,
        title: '团队拓展训练',
        description: '市场部团队前往郊外开展为期两天的拓展训练，增强团队凝聚力。',
        image:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="%23764ba2"/><text x="400" y="200" text-anchor="middle" font-size="48" fill="white">团队拓展</text><text x="400" y="250" text-anchor="middle" font-size="24" fill="white" opacity="0.8">训练营</text></svg>',
        category: '团队活动',
        date: '2024-04-10',
        views: 856
      },
      {
        id: 3,
        title: '新产品发布会',
        description: '公司最新产品正式发布，引领行业技术创新潮流。',
        image:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="%234facfe"/><text x="400" y="200" text-anchor="middle" font-size="48" fill="white">产品发布</text><text x="400" y="250" text-anchor="middle" font-size="24" fill="white" opacity="0.8">新品上市</text></svg>',
        category: '产品发布',
        date: '2024-04-05',
        views: 2341
      },
      {
        id: 4,
        title: '客户答谢晚宴',
        description: '举办年度客户答谢晚宴，感谢合作伙伴一直以来的支持与信任。',
        image:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="%2300f2fe"/><text x="400" y="200" text-anchor="middle" font-size="48" fill="white">答谢晚宴</text><text x="400" y="250" text-anchor="middle" font-size="24" fill="white" opacity="0.8">感谢有您</text></svg>',
        category: '客户活动',
        date: '2024-03-28',
        views: 967
      }
    ],
    autoplay: true,
    interval: 4000,
    type: 'default',
    arrow: 'hover',
    indicatorPosition: '',
    showThumbnails: true
  }
);

interface CarouselImage {
  id: number;
  title: string;
  description: string;
  image: string;
  thumbnail?: string;
  category?: string;
  date?: string;
  views?: number;
  link?: string;
}

const carouselRef = ref<CarouselInstance>();
const currentIndex = ref(0);

const handleChange = (index: number) => {
  currentIndex.value = index;
};

const prevSlide = () => {
  carouselRef.value?.prev();
};

const nextSlide = () => {
  carouselRef.value?.next();
};

const goToSlide = (index: number) => {
  carouselRef.value?.setActiveItem(index);
};

const handleClick = (item: CarouselImage) => {
  if (item.link) {
    // 20261112-chenweihua：link 来自设计器保存的后台配置，javascript:/data: 载荷点击即执行，打开前过协议白名单
    if (!safeOpenUrl(item.link)) console.warn('链接不安全，已拦截', item.link);
  }
};
</script>

<template>
  <div class="carousel-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || title }}</span>
      <div class="slide-counter">
        <span class="current">{{ currentIndex + 1 }}</span>
        <span class="total">/ {{ images.length }}</span>
      </div>
    </div>
    <div class="panel-content">
      <ElCarousel
        ref="carouselRef"
        :interval="interval"
        :autoplay="autoplay"
        :type="type"
        :arrow="arrow"
        :indicator-position="indicatorPosition"
        height="280px"
        class="image-carousel"
        @change="handleChange"
      >
        <ElCarouselItem v-for="item in images" :key="item.id">
          <div
            class="carousel-slide"
            role="button"
            tabindex="0"
            @click="handleClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="slide-image">
              <img :src="item.image" :alt="item.title" />
              <div class="slide-overlay"></div>
            </div>
            <div class="slide-info">
              <div v-if="item.category" class="slide-category">{{ item.category }}</div>
              <h3 class="slide-title">{{ item.title }}</h3>
              <p class="slide-desc">{{ item.description }}</p>
              <div class="slide-meta">
                <span class="meta-date">{{ item.date }}</span>
                <span class="meta-views">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {{ item.views }}
                </span>
              </div>
            </div>
          </div>
        </ElCarouselItem>
      </ElCarousel>

      <div v-if="showThumbnails" class="carousel-thumbnails">
        <div
          v-for="(item, index) in images"
          :key="'thumb-' + item.id"
          class="thumbnail"
          :class="{ active: index === currentIndex }"
          role="button"
          tabindex="0"
          @click="goToSlide(index)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <img :src="item.thumbnail || item.image" :alt="item.title" />
          <div class="thumbnail-overlay"></div>
        </div>
      </div>

      <div class="carousel-controls">
        <div
          class="control-btn prev"
          role="button"
          tabindex="0"
          @click="prevSlide"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </div>
        <div
          class="control-btn next"
          role="button"
          tabindex="0"
          @click="nextSlide"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.carousel-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.slide-counter {
  font-size: 14px;

  .current {
    font-size: 18px;
    font-weight: 600;
    color: #667eea;
  }

  .total {
    color: #999;
  }
}

.panel-content {
  padding: 16px;
  position: relative;
}

.image-carousel {
  overflow: hidden;

  :deep(.el-carousel__item) {
  }
}

.carousel-slide {
  width: 100%;
  height: 100%;
  position: relative;
  cursor: pointer;
  overflow: hidden;
}

.slide-image {
  width: 100%;
  height: 100%;
  position: relative;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.3s;
  }

  &:hover img {
    transform: scale(1.05);
  }
}

.slide-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, transparent 50%);
}

.slide-info {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 24px;
  color: #fff;
}

.slide-category {
  display: inline-block;
  padding: 4px 12px;
  background: rgba(102, 126, 234, 0.9);
  font-size: 12px;
  margin-bottom: 8px;
}

.slide-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 8px;
  line-height: 1.4;
}

.slide-desc {
  font-size: 14px;
  opacity: 0.9;
  margin: 0 0 12px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.slide-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  opacity: 0.8;
}

.meta-views {
  display: flex;
  align-items: center;
  gap: 4px;
}

.carousel-thumbnails {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  overflow-x: auto;
  padding-bottom: 8px;
}

.thumbnail {
  width: 80px;
  height: 60px;
  flex-shrink: 0;
  overflow: hidden;
  cursor: pointer;
  position: relative;
  opacity: 0.6;
  transition: all 0.2s;

  &:hover {
    opacity: 0.8;
  }

  &.active {
    opacity: 1;
    box-shadow: 0 0 0 3px #667eea;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.thumbnail-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.2);
}

.carousel-controls {
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  padding: 0 8px;
  transform: translateY(-50%);
  pointer-events: none;
}

.control-btn {
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  transition: all 0.2s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);

  &:hover {
    background: rgb(var(--container-bg-color, 255 255 255));
    transform: scale(1.1);
  }
}
</style>
