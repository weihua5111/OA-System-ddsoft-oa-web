<!--
  20261006-chenweihua
  CarouselBannerViewer — 轮播横幅
  复用 CarouselBase + 支持渐变背景
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * CarouselBannerViewer — 轮播横幅
 */
import { computed } from 'vue';
import CarouselBase from '../shared/CarouselBase.vue';
import { openLink, resolveImStaticUrl } from '../../../composables/biz/useFetchGuard';
import type { CarouselConfig } from '../../../types/business';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';

interface Props {
  config: CarouselConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 800,
  height: 300
});

// 20261013-chenweihua：同 CarouselViewer，`||` 会把 0（关闭自动轮播）顶成 5。
const interval = computed(() => (resolveBizValue(props.config, 'interval', { mock: 5 }) ?? 5) * 1000);

const bannerSlides = computed(() =>
  // 20261013-chenweihua：带类型守卫，配置写坏时不再把非数组丢给 map。
  resolveBizList<NonNullable<CarouselConfig['images']>[number]>(props.config, 'images').map(img => ({
    image: img.src,
    title: img.title,
    description: img.description,
    link: img.link,
    gradient: img.gradient
  }))
);

function handleImgError(e: Event) {
  (e.target as HTMLImageElement).style.display = 'none';
}
</script>

<template>
  <div class="carousel-banner-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <CarouselBase :slides="bannerSlides" :interval="interval" :show-arrows="true" :show-indicators="true" :loop="true">
      <template #default="{ slide }">
        <div class="carousel-banner-viewer__slide" :style="slide.gradient ? { background: slide.gradient } : {}">
          <div class="carousel-banner-viewer__content">
            <h3 v-if="slide.title">{{ slide.title }}</h3>
            <p v-if="slide.description">{{ slide.description }}</p>
            <button
              v-if="slide.link"
              type="button"
              class="carousel-banner-viewer__btn"
              @click="openLink(slide.link, 'newWindow')"
            >
              查看详情
            </button>
          </div>
          <img v-if="slide.image" :src="resolveImStaticUrl(slide.image)" loading="lazy" @error="handleImgError" />
        </div>
      </template>
    </CarouselBase>
  </div>
</template>

<style scoped>
.carousel-banner-viewer {
  width: 100%;
  height: 100%;
  border-radius: 12px;
  overflow: hidden;
}
.carousel-banner-viewer__slide {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  padding: 40px 60px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}
.carousel-banner-viewer__content {
  flex: 1;
  max-width: 50%;
}
.carousel-banner-viewer__content h3 {
  margin: 0 0 12px;
  font-size: 28px;
  font-weight: 700;
}
.carousel-banner-viewer__content p {
  margin: 0 0 24px;
  font-size: 16px;
  opacity: 0.9;
  line-height: 1.6;
}
.carousel-banner-viewer__btn {
  padding: 10px 24px;
  font-size: 14px;
  color: #667eea;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  transition: transform 0.15s;
}
.carousel-banner-viewer__btn:hover {
  transform: translateY(-2px);
}
.carousel-banner-viewer__slide img {
  max-width: 40%;
  max-height: 80%;
  object-fit: contain;
}
</style>
