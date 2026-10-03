<script setup lang="ts">
/**
 * 轮播图预览组件。
 *
 * 设计要点：
 * 1. 支持4种轮播样式：通栏轮播、多图网格、普通轮播、图文网格。
 * 2. styleId、图片集合、播放参数变更后必须立即反映到预览，因此通过 styleKey 让目标样式组件在
 *    styleId 变化时强制重建，避免 NCarousel 旧实例残留上一种样式的轮播状态。
 */
import { computed } from 'vue';
import CarouselStyle1 from './CarouselStyle1.vue';
import CarouselStyle2 from './CarouselStyle2.vue';
import CarouselStyle3 from './CarouselStyle3.vue';
import CarouselStyle4 from './CarouselStyle4.vue';
import type { CarouselDisplayConfig, CarouselImageItem } from './carouselTypes';

const props = withDefaults(
  defineProps<{
    config: CarouselDisplayConfig;
    width?: number;
    height?: number | string;
  }>(),
  {
    width: 800,
    height: 400
  }
);

const emit = defineEmits<{
  (e: 'click', item: CarouselImageItem): void;
}>();

const images = computed(() => props.config.images || []);
const playSettings = computed(() => props.config.playSettings);
const gridColumns = computed(() => props.config.gridColumns || 5);
const styleId = computed(() => props.config.styleId || '1');
// 切换样式时强制重建目标样式组件，确保上一种样式的轮播状态被清除。
const styleKey = computed(() => `${styleId.value}`);

function handleClick(item: CarouselImageItem) {
  emit('click', item);
}
</script>

<template>
  <div class="carousel-viewer" :class="`style-${styleId}`">
    <!-- 样式1：通栏轮播 -->
    <CarouselStyle1
      v-if="styleId === '1'"
      :key="styleKey"
      :images="images"
      :play-settings="playSettings"
      :height="height"
      @click="handleClick"
    />

    <!-- 样式2：多图网格 -->
    <CarouselStyle2
      v-else-if="styleId === '2'"
      :key="styleKey"
      :images="images"
      :grid-columns="gridColumns"
      @click="handleClick"
    />

    <!-- 样式3：普通轮播 -->
    <CarouselStyle3
      v-else-if="styleId === '3'"
      :key="styleKey"
      :images="images"
      :play-settings="playSettings"
      :height="height"
      @click="handleClick"
    />

    <!-- 样式4：图文网格 -->
    <CarouselStyle4
      v-else-if="styleId === '4'"
      :key="styleKey"
      :images="images"
      :grid-columns="gridColumns"
      @click="handleClick"
    />

    <!-- 默认：通栏轮播 -->
    <CarouselStyle1
      v-else
      :key="styleKey"
      :images="images"
      :play-settings="playSettings"
      :height="height"
      @click="handleClick"
    />
  </div>
</template>

<style scoped>
.carousel-viewer {
  width: 100%;
  height: 100%;
  background: transparent;
}
</style>
