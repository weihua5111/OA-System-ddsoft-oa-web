<!--
  20261006-chenweihua
  CarouselBase — 统一轮播封装
  合并 slideshow/carouselPanel/noticeColumn 三套轮播范式
  支持：图片/内容轮播、缩略图、指示器、自动播放、懒加载
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * CarouselBase 轮播封装
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { resolveImStaticUrl } from '../../../composables/biz/useFetchGuard';

export interface CarouselSlide {
  /** 图片地址 */
  image?: string;
  /** 缩略图 */
  thumbnail?: string;
  /** 标题 */
  title?: string;
  /** 描述 */
  description?: string;
  /** 链接 */
  link?: string;
  /** 打开方式 */
  openMode?: 'newWindow' | 'current';
  /** 渐变背景（CarouselBanner 样式） */
  gradient?: string;
  /** 标签类型（NoticeColumn） */
  type?: string;
  /** 标签文案（NoticeColumn） */
  tagText?: string;
}

interface Props {
  slides: CarouselSlide[];
  /** 自动播放间隔(ms)，0=不自动 */
  interval?: number;
  /** 显示箭头 */
  showArrows?: boolean;
  /** 显示指示器 */
  showIndicators?: boolean;
  /** 显示计数器 */
  showCounter?: boolean;
  /** 显示缩略图 */
  showThumbnails?: boolean;
  /** 循环播放 */
  loop?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  interval: 3000,
  showArrows: true,
  showIndicators: true,
  showCounter: false,
  showThumbnails: false,
  loop: true
});

const activeIndex = ref(0);
/** 20261009-chenweihua：自动播放定时器，组件卸载时自动清理 */
let timer: ReturnType<typeof setInterval> | null = null;

const trackStyle = computed(() => ({
  transform: `translateX(-${activeIndex.value * 100}%)`
}));

function goTo(index: number) {
  if (index < 0) {
    activeIndex.value = props.loop ? props.slides.length - 1 : 0;
  } else if (index >= props.slides.length) {
    activeIndex.value = props.loop ? 0 : props.slides.length - 1;
  } else {
    activeIndex.value = index;
  }
}

function next() {
  goTo(activeIndex.value + 1);
}
function prev() {
  goTo(activeIndex.value - 1);
}

function start() {
  if (props.interval > 0 && props.slides.length > 1) {
    timer = setInterval(next, props.interval);
  }
}

function stop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function pause() {
  stop();
}
function resume() {
  start();
}

function handleImageError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.style.display = 'none';
}

onMounted(start);
onUnmounted(stop);
</script>

<template>
  <div class="carousel-base" :class="{ 'carousel-base--thumbnails': showThumbnails }">
    <!-- 主轮播区 -->
    <div class="carousel-base__viewport" @mouseenter="pause" @mouseleave="resume">
      <button v-if="showArrows" class="carousel-base__arrow carousel-base__arrow--prev" type="button" @click="prev">
        <i class="i-lucide-chevron-left" />
      </button>

      <div class="carousel-base__track" :style="trackStyle">
        <div
          v-for="(slide, i) in slides"
          :key="i"
          class="carousel-base__slide"
          :class="{ 'is-active': i === activeIndex }"
        >
          <slot :slide="slide" :index="i" :active="i === activeIndex">
            <!-- 默认渲染：图片 -->
            <img
              v-if="slide.image"
              :src="resolveImStaticUrl(slide.image)"
              :alt="slide.title || ''"
              class="carousel-base__image"
              loading="lazy"
              @error="handleImageError"
            />
            <div v-if="slide.title || slide.description" class="carousel-base__caption">
              <h5 v-if="slide.title">{{ slide.title }}</h5>
              <p v-if="slide.description">{{ slide.description }}</p>
            </div>
          </slot>
        </div>
      </div>

      <button v-if="showArrows" class="carousel-base__arrow carousel-base__arrow--next" type="button" @click="next">
        <i class="i-lucide-chevron-right" />
      </button>

      <!-- 指示器 -->
      <div v-if="showIndicators" class="carousel-base__indicators">
        <button
          v-for="(_, i) in slides"
          :key="i"
          type="button"
          class="carousel-base__dot"
          :class="{ 'is-active': i === activeIndex }"
          @click="goTo(i)"
        />
      </div>

      <!-- 计数器 -->
      <div v-if="showCounter" class="carousel-base__counter">{{ activeIndex + 1 }} / {{ slides.length }}</div>
    </div>

    <!-- 缩略图 -->
    <div v-if="showThumbnails" class="carousel-base__thumbnails">
      <button
        v-for="(slide, i) in slides"
        :key="i"
        type="button"
        class="carousel-base__thumb"
        :class="{ 'is-active': i === activeIndex }"
        @click="goTo(i)"
      >
        <img
          v-if="slide.thumbnail || slide.image"
          :src="resolveImStaticUrl(slide.thumbnail || slide.image || '')"
          loading="lazy"
          @error="handleImageError"
        />
      </button>
    </div>
  </div>
</template>

<style scoped>
.carousel-base {
  position: relative;
  overflow: hidden;
}
.carousel-base__viewport {
  position: relative;
  overflow: hidden;
}
.carousel-base__track {
  display: flex;
  transition: transform 0.4s ease;
}
.carousel-base__slide {
  flex: 0 0 100%;
  min-height: 160px;
}
.carousel-base__image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.carousel-base__caption {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 12px 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
  color: #fff;
}
.carousel-base__caption h5 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
}
.carousel-base__caption p {
  margin: 0;
  font-size: 12px;
  opacity: 0.9;
}

.carousel-base__arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  background: rgba(255, 255, 255, 0.8);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
}
.carousel-base:hover .carousel-base__arrow {
  opacity: 1;
}
.carousel-base__arrow--prev {
  left: 8px;
}
.carousel-base__arrow--next {
  right: 8px;
}
.carousel-base__arrow:hover {
  background: rgb(var(--container-bg-color, 255 255 255));
}

.carousel-base__indicators {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  z-index: 2;
}
.carousel-base__dot {
  width: 8px;
  height: 8px;
  padding: 0;
  background: rgba(255, 255, 255, 0.5);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: background 0.2s;
}
.carousel-base__dot.is-active {
  background: rgb(var(--container-bg-color, 255 255 255));
}

.carousel-base__counter {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 2px 8px;
  font-size: 12px;
  color: #fff;
  background: rgba(0, 0, 0, 0.4);
  border-radius: 10px;
  z-index: 2;
}

.carousel-base__thumbnails {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  padding: 0 4px;
}
.carousel-base__thumb {
  flex: 1;
  max-width: 80px;
  aspect-ratio: 16/9;
  padding: 0;
  background: #f3f4f6;
  border: 2px solid transparent;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.2s;
}
.carousel-base__thumb.is-active {
  border-color: #2563eb;
}
.carousel-base__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
