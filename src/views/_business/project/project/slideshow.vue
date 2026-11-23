<script setup lang="ts">
/**
 * 图片轮播视图
 * j前端参考: slideshow.vue, carouselApp.vue
 *
 * 功能说明：
 * 1. 图片轮播展示
 * 2. 轮播控制
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCard, NIcon, useMessage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline } from '@vicons/ionicons5';

const message = useMessage();

const currentIndex = ref(0);
const images = ref([
  { id: '1', url: 'https://picsum.photos/800/400?random=1', title: '图片1' },
  { id: '2', url: 'https://picsum.photos/800/400?random=2', title: '图片2' },
  { id: '3', url: 'https://picsum.photos/800/400?random=3', title: '图片3' }
]);
const timer = ref<ReturnType<typeof setInterval> | null>(null);

/**
 * 上一张
 */
function prev() {
  if (currentIndex.value > 0) {
    currentIndex.value--;
  } else {
    currentIndex.value = images.value.length - 1;
  }
}

/**
 * 下一张
 */
function next() {
  if (currentIndex.value < images.value.length - 1) {
    currentIndex.value++;
  } else {
    currentIndex.value = 0;
  }
}

/**
 * 跳转到指定图片
 */
function goTo(index: number) {
  currentIndex.value = index;
}

/**
 * 开始自动播放
 */
function startAutoPlay() {
  timer.value = setInterval(() => {
    next();
  }, 3000);
}

/**
 * 停止自动播放
 */
function stopAutoPlay() {
  if (timer.value) {
    clearInterval(timer.value);
    timer.value = null;
  }
}

onMounted(() => {
  startAutoPlay();
});

onBeforeUnmount(() => {
  stopAutoPlay();
});
</script>

<template>
  <div class="slideshow-view">
    <NCard :bordered="false" style="border-radius: 8px">
      <div class="carousel-container" @mouseenter="stopAutoPlay" @mouseleave="startAutoPlay">
        <!-- 图片列表 -->
        <div class="carousel-track">
          <div
            v-for="(img, index) in images"
            :key="img.id"
            class="carousel-slide"
            :class="[{ active: index === currentIndex }]"
          >
            <img :src="img.url" :alt="img.title" />
            <div class="slide-title">{{ img.title }}</div>
          </div>
        </div>

        <!-- 左右箭头 -->
        <button class="carousel-btn prev" @click="prev">
          <NIcon :component="ChevronBackOutline" :size="24" aria-hidden="true" />
        </button>
        <button class="carousel-btn next" @click="next">
          <NIcon :component="ChevronForwardOutline" :size="24" aria-hidden="true" />
        </button>

        <!-- 指示器 -->
        <div class="carousel-indicators">
          <span
            v-for="(_, index) in images"
            :key="index"
            class="indicator"
            :class="[{ active: index === currentIndex }]"
            role="button"
            tabindex="0"
            @click="goTo(index)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          ></span>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.slideshow-view {
  padding: 16px;
}

.carousel-container {
  position: relative;
  width: 100%;
  height: 400px;
  overflow: hidden;
  border-radius: 8px;
}

.carousel-track {
  position: relative;
  width: 100%;
  height: 100%;
}

.carousel-slide {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.5s ease;
}

.carousel-slide.active {
  opacity: 1;
}

.carousel-slide img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.slide-title {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
  font-size: 16px;
  font-weight: 500;
}

.carousel-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.carousel-btn:hover {
  background: rgba(0, 0, 0, 0.7);
}

.carousel-btn.prev {
  left: 16px;
}

.carousel-btn.next {
  right: 16px;
}

.carousel-indicators {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
}

.indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.indicator.active {
  background: rgb(var(--container-bg-color));
  transform: scale(1.2);
}
</style>
