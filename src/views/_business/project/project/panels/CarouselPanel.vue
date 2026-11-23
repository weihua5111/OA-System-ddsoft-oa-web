<script setup lang="ts">
/**
 * 轮播图面板组件
 * j前端参考: carouselApp.vue, carouseApp.vue, carouse.vue
 *
 * 功能说明：
 * 1. 轮播图展示
 * 2. 自动播放
 * 3. 手动切换
 * 4. 指示器
 * 5. 点击跳转
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { NCard, NCarousel, useMessage } from 'naive-ui';
import PanelContainer from '../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({
    interval: 3000,
    height: 180,
    showDots: true,
    showArrow: false
  }),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const currentIndex = ref(0);

interface CarouselItem {
  id: string;
  url: string;
  title: string;
  linkUrl?: string;
}

/**
 * 轮播图Mock数据
 */
const carouselItems: CarouselItem[] = [
  {
    id: '1',
    url: 'https://picsum.photos/800/300?random=1',
    title: '欢迎使用企业管理系统',
    linkUrl: '/article/1'
  },
  {
    id: '2',
    url: 'https://picsum.photos/800/300?random=2',
    title: '新功能上线通知',
    linkUrl: '/article/2'
  },
  {
    id: '3',
    url: 'https://picsum.photos/800/300?random=3',
    title: '系统升级公告',
    linkUrl: '/article/3'
  }
];

/**
 * 图片加载失败处理
 */
function handleImageError(e: Event, item: CarouselItem) {
  const img = e.target as HTMLImageElement;
  img.src = '/image/default-banner.jpg';
}

/**
 * 跳转到详情
 */
function goToDetail(item: CarouselItem) {
  if (item.linkUrl) {
    window.open(item.linkUrl, '_blank');
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  message.success('刷新成功');
  emit('refresh');
}

/**
 * 切换轮播图
 */
function handleCarouselChange(index: number) {
  currentIndex.value = index;
}

onMounted(() => {
  // 组件挂载后自动开始轮播
});
</script>

<template>
  <div class="carousel-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px; overflow: hidden">
      <NCarousel
        :interval="config.interval || 3000"
        dot-placement="bottom"
        trigger="hover"
        autoplay
        :show-arrow="config.showArrow || false"
        :show-dots="config.showDots !== false"
        @update:current-index="handleCarouselChange"
      >
        <div
          v-for="item in carouselItems"
          :key="item.id"
          class="carousel-item"
          role="button"
          tabindex="0"
          @click="goToDetail(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <img :src="item.url" :alt="item.title" @error="e => handleImageError(e, item)" />
          <div v-if="item.title" class="carousel-caption">
            <span class="carousel-title">{{ item.title }}</span>
          </div>
        </div>
      </NCarousel>
    </NCard>
  </div>
</template>

<style scoped>
.carousel-panel {
  width: 100%;
  height: 100%;
}

.carousel-item {
  position: relative;
  height: v-bind('config.height ? config.height + "px" : "180px"');
  cursor: pointer;
  overflow: hidden;
}

.carousel-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.carousel-item:hover img {
  transform: scale(1.02);
}

.carousel-caption {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 40px 16px 12px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
  color: #fff;
}

.carousel-title {
  font-size: 14px;
  font-weight: 500;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 自定义指示器样式 */
:deep(.n-carousel__dots) {
  bottom: 12px;
}

:deep(.n-carousel__dots-item) {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

:deep(.n-carousel__dots-item--active) {
  background: rgb(var(--container-bg-color));
  width: 20px;
  border-radius: 4px;
}

:deep(.n-carousel__dots-item:hover:not(.n-carousel__dots-item--active)) {
  background: rgba(255, 255, 255, 0.8);
}

:deep(.n-carousel__arrow) {
  background: rgba(0, 0, 0, 0.4);
  border-radius: 4px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

:deep(.n-carousel__arrow:hover) {
  background: rgba(0, 0, 0, 0.6);
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-card__content) {
  padding: 0;
}
</style>
