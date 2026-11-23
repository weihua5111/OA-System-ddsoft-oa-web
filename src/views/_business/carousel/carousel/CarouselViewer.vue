<script setup lang="ts">
/**
 * 轮播图预览组件
 * FlowEngine 工具与配置模块
 * 功能：展示轮播图预览效果
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NCarousel, NCarouselItem, NIcon, NImage } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    /** 轮播图数据 */
    data?: CarouselItem[];
    /** 是否自动播放 */
    autoplay?: boolean;
    /** 切换间隔(毫秒) */
    interval?: number;
    /** 高度 */
    height?: number | string;
    /** 是否显示指示器 */
    showDots?: boolean;
    /** 是否显示箭头 */
    showArrow?: boolean;
  }>(),
  {
    data: () => [],
    autoplay: true,
    interval: 4000,
    height: 400,
    showDots: true,
    showArrow: true
  }
);

const emit = defineEmits<{
  (e: 'click', item: CarouselItem): void;
}>();

defineOptions({ name: 'CarouselViewer' });

interface CarouselItem {
  id: number | string;
  title?: string;
  coverUrl?: string;
  url?: string;
  linkUrl?: string;
}

// 当前索引
const currentIndex = ref(0);

/** 点击轮播项 */
function handleClick(item: CarouselItem) {
  emit('click', item);
  if (item.linkUrl) {
    window.open(item.linkUrl, '_blank');
  }
}

/** 切换回调 */
function handleChange(index: number) {
  currentIndex.value = index;
}

/** 获取图片URL */
function getImageUrl(item: CarouselItem) {
  return item.coverUrl || item.url || '';
}
</script>

<template>
  <div class="carousel-viewer">
    <NCard :bordered="false" padding="0" class="viewer-card">
      <NCarousel
        :autoplay="autoplay"
        :interval="interval"
        :show-arrow="showArrow"
        :show-dots="showDots"
        effect="slide"
        @current-index-change="handleChange"
      >
        <NCarouselItem v-for="item in data" :key="item.id" class="carousel-item">
          <div
            class="carousel-content"
            :style="{ height: typeof height === 'number' ? `${height}px` : height }"
            role="button"
            tabindex="0"
            @click="handleClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            >
            <NImage :src="getImageUrl(item)" object-fit="cover" class="carousel-image" preview-disabled />
            <div v-if="item.title" class="carousel-overlay">
              <span class="carousel-title">{{ item.title }}</span>
            </div>
          </div>
        </NCarouselItem>
      </NCarousel>

      <!-- 缩略图导航 -->
      <div v-if="data.length > 1" class="thumbnail-nav">
        <div
          v-for="(item, index) in data"
          :key="item.id"
          class="thumbnail-item"
          :class="{ active: index === currentIndex }"
          @click="() => {}"
        >
          <img :src="getImageUrl(item)" :alt="item.title" />
        </div>
      </div>
    </NCard>

    <!-- 统计信息 -->
    <div v-if="data.length > 0" class="viewer-info">
      <span>共 {{ data.length }} 张轮播图</span>
      <span>当前第 {{ currentIndex + 1 }} 张</span>
    </div>
  </div>
</template>

<style scoped>
.carousel-viewer {
  width: 100%;
}

.viewer-card {
  border-radius: 8px;
  overflow: hidden;
}

.carousel-item {
  width: 100%;
}

.carousel-content {
  position: relative;
  width: 100%;
  cursor: pointer;
}

.carousel-image {
  width: 100%;
  height: 100%;
}

.carousel-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 20px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
}

.carousel-title {
  color: #fff;
  font-size: 18px;
  font-weight: 500;
}

.thumbnail-nav {
  display: flex;
  gap: 8px;
  padding: 12px;
  background: var(--hover-bg-color);
  overflow-x: auto;
}

.thumbnail-item {
  flex-shrink: 0;
  width: 80px;
  height: 50px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  opacity: 0.6;
  transition:
    opacity 0.2s,
    transform 0.2s;
  border: 2px solid transparent;
}

.thumbnail-item:hover {
  opacity: 0.9;
  transform: scale(1.05);
}

.thumbnail-item.active {
  opacity: 1;
  border-color: #667eea;
}

.thumbnail-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.viewer-info {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 0 0 8px 8px;
}
</style>
