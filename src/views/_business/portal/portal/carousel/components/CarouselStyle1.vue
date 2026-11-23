<script setup lang="ts">
/**
 * 样式1：通栏轮播。
 * 适合单张大图展示，配置变更时需要立即重建组件以刷新轮播状态。
 */
import { ref } from 'vue';
import { NCarousel, NCarouselItem, NImage } from 'naive-ui';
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
  <div class="carousel-style1">
    <NCarousel
      :autoplay="playSettings.autoPlay"
      :interval="playSettings.displayTime * 1000"
      :show-arrow="true"
      :show-dots="true"
      dot-type="line"
      effect="slide"
      :style="{ '--transition-speed': playSettings.transitionSpeed + 's' }"
      class="custom-transition"
      @current-index-change="handleChange"
    >
      <NCarouselItem v-for="item in images" :key="item.id">
        <div
          class="carousel-item-content"
          :style="{ height: typeof height === 'number' ? `${height}px` : height }"
          role="button"
          tabindex="0"
          @click="handleImageClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          >
          <NImage :src="getImageUrl(item.url)" object-fit="cover" class="carousel-image" preview-disabled />
          <div v-if="item.showDescription && item.description" class="carousel-desc">
            {{ item.description }}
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
.carousel-style1 {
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
}

.carousel-image {
  width: 100%;
  height: 100%;
}

.carousel-desc {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 12px 20px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
  color: #fff;
  font-size: 14px;
  box-sizing: border-box;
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
}

/* 自定义过渡速度 */
.custom-transition {
  --transition-speed: 0.8s;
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

:deep(.n-carousel__dots) {
  bottom: 12px;
}

:deep(.n-carousel__dots .n-carousel__dot) {
  width: 24px;
  height: 4px;
  border-radius: 2px;
}
</style>
