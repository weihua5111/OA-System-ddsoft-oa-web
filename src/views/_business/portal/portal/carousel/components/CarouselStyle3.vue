<script setup lang="ts">
/**
 * 样式3：普通轮播
 * 无指示器+卡片样式，始终显示箭头
 */
import { ref } from 'vue';
import { NButton, NCarousel, NCarouselItem, NImage } from 'naive-ui';
import { $t } from '@/locales';
import type { CarouselImageItem, PlaySettings } from './carouselTypes';

const props = defineProps<{
  images: CarouselImageItem[];
  playSettings: PlaySettings;
  height?: number | string;
}>();

const emit = defineEmits<{
  (e: 'click', item: CarouselImageItem): void;
}>();

const currentIndex = ref(0);

function handleImageClick(item: CarouselImageItem) {
  emit('click', item);
  if (item.link) {
    if (item.openMode === 'new') {
      window.open(item.link, '_blank');
    } else {
      window.location.href = item.link;
    }
  }
}

function handleChange(index: number) {
  currentIndex.value = index;
}

/**
 * 统一附件 fileHref 由后端静态映射直接暴露，前端只补根路径。
 * 绝不能拼接 /api，否则会变成后端找不到的静态资源地址。
 */
function getImageUrl(url: string) {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  return url.startsWith('/') ? url : `/${url}`;
}
</script>

<template>
  <div class="carousel-style3">
    <NCarousel
      :autoplay="playSettings.autoPlay"
      :interval="playSettings.displayTime * 1000"
      :show-arrow="true"
      :show-dots="false"
      effect="slide"
      @current-index-change="handleChange"
    >
      <NCarouselItem v-for="item in images" :key="item.id">
        <div
          class="carousel-item-content card-style"
          :style="{ height: typeof height === 'number' ? `${height}px` : height }"
          role="button"
          tabindex="0"
          @click="handleImageClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          >
          <NImage :src="getImageUrl(item.url)" object-fit="cover" class="carousel-image" preview-disabled />
          <div v-if="item.showDescription && item.description" class="card-overlay">
            <h3>{{ item.description }}</h3>
            <NButton v-if="item.link" type="primary" size="small" round class="action-btn">
              {{ $t('portal.carousel.learnMore') }}
            </NButton>
          </div>
        </div>
      </NCarouselItem>
    </NCarousel>

    <!-- 无图片时显示占位 -->
    <div v-if="images.length === 0" class="empty-placeholder">
      <span>{{ $t('portal.carousel.noCarouselImage') }}</span>
    </div>
  </div>
</template>

<style scoped>
.carousel-style3 {
  width: 100%;
  height: 100%;
  position: relative;
}

.carousel-item-content {
  width: 100%;
  height: 100%;
  position: relative;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 8px;
}

.carousel-image {
  width: 100%;
  height: 100%;
}

.card-style {
  border-radius: 8px;
}

.card-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  opacity: 0;
  transition: opacity 0.3s;
}

.card-style:hover .card-overlay {
  opacity: 1;
}

.card-overlay h3 {
  color: #fff;
  margin-bottom: 16px;
  font-size: 20px;
  font-weight: 600;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
}

.action-btn {
  background: rgba(255, 255, 255, 0.9);
  color: var(--text-1);
  border: none;
}

.action-btn:hover {
  background: rgb(var(--container-bg-color));
}

.empty-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-bg-color);
  color: var(--text-3);
  font-size: 14px;
  border-radius: 8px;
}

:deep(.n-carousel) {
  height: 100%;
}

:deep(.n-carousel__slides) {
  height: 100%;
}

:deep(.n-carousel__slide) {
  height: 100%;
}
</style>
