<!--
  20261006-chenweihua
  CarouselViewer — 轮播图（四种样式全对齐）
  carousel: 横向轮播 / grid: 多图并排 / list: 图文列表 / cards: 图文卡片(style4)
  复用 CarouselBase 共享组件
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * CarouselViewer — 轮播图四种样式全对齐
 */
import { computed } from 'vue';
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
import CarouselBase from '../shared/CarouselBase.vue';
import { resolveImStaticUrl } from '../../../composables/biz/useFetchGuard';
import type { CarouselConfig } from '../../../types/business';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';

interface Props {
  config: CarouselConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 250
});

const effectiveStyle = computed(() => props.config.style || 'carousel');
// 20261013-chenweihua：带类型守卫，配置写坏时不再把非数组丢给 map。
const images = computed(() => resolveBizList<NonNullable<CarouselConfig['images']>[number]>(props.config, 'images'));
// 20261013-chenweihua：原 `(config.interval || 3) * 1000`。
// `||` 把 0 当「没配」⇒ 用户配 0（CarouselBase 里 0 的语义是「不自动轮播」，
// 见 CarouselBase.vue:87 的 `interval > 0` 守卫）却被顶成 3 秒，配置形同虚设。
const interval = computed(() => (resolveBizValue(props.config, 'interval', { mock: 3 }) ?? 3) * 1000);

const slides = computed(() =>
  images.value.map(img => ({
    image: img.src,
    title: img.title,
    link: img.link,
    openMode: img.openMode || 'newWindow'
  }))
);

const gridStyle = computed(() => {
  const cols = props.config.gridColumns || Math.min(images.value.length, 4);
  return { gridTemplateColumns: `repeat(${cols}, 1fr)` };
});

const cardsGridStyle = computed(() => {
  const cols = props.config.gridColumns || Math.min(images.value.length, 3);
  return { gridTemplateColumns: `repeat(${cols}, 1fr)` };
});

function handleClick(item: { link?: string; openMode?: string }) {
  if (!item.link) return;
  // 20261112-chenweihua：link 是页面配置数据，javascript: 点击即同源执行（审计 M10 同源收口）
  if (item.openMode === 'new' || item.openMode === 'newWindow') {
    if (!safeOpenUrl(item.link)) console.warn('链接不安全，已拦截', item.link);
  } else {
    const safe = resolveSafeUrl(item.link);
    if (safe) window.location.href = safe;
    else console.warn('链接不安全，已拦截', item.link);
  }
}

function handleImgError(e: Event) {
  (e.target as HTMLImageElement).style.display = 'none';
}
</script>

<template>
  <div class="carousel-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 样式 carousel：横向轮播 -->
    <CarouselBase
      v-if="effectiveStyle === 'carousel'"
      :slides="slides"
      :interval="interval"
      :show-arrows="true"
      :show-indicators="true"
      :loop="true"
    >
      <template #default="{ slide }">
        <a class="carousel-viewer__link" :href="slide.link || '#'" @click.prevent="handleClick(slide)">
          <img
            :src="resolveImStaticUrl(slide.image || '')"
            :alt="slide.title || ''"
            class="carousel-viewer__img"
            loading="lazy"
            @error="handleImgError"
          />
          <div v-if="slide.title" class="carousel-viewer__caption">
            <h5>{{ slide.title }}</h5>
          </div>
        </a>
      </template>
    </CarouselBase>

    <!-- 样式 grid：多图并排 -->
    <div v-else-if="effectiveStyle === 'grid'" class="carousel-viewer__grid" :style="gridStyle">
      <a
        v-for="(item, index) in images"
        :key="item.id || index"
        class="carousel-viewer__grid-item"
        :href="item.link || '#'"
        @click.prevent="handleClick(item)"
      >
        <img :src="resolveImStaticUrl(item.src)" loading="lazy" @error="handleImgError" />
        <span v-if="item.title">{{ item.title }}</span>
      </a>
    </div>

    <!-- 样式 list：图文列表 -->
    <div v-else-if="effectiveStyle === 'list'" class="carousel-viewer__list">
      <a
        v-for="(item, index) in images"
        :key="item.id || index"
        class="carousel-viewer__list-item"
        :href="item.link || '#'"
        @click.prevent="handleClick(item)"
      >
        <img :src="resolveImStaticUrl(item.src)" loading="lazy" @error="handleImgError" />
        <div class="carousel-viewer__list-info">
          <h5>{{ item.title }}</h5>
          <p v-if="item.showDescription !== false && item.description">{{ item.description }}</p>
        </div>
      </a>
    </div>

    <!-- 样式 cards：图文卡片（style4，图片在上/文字在下） -->
    <div v-else-if="effectiveStyle === 'cards'" class="carousel-viewer__cards" :style="cardsGridStyle">
      <a
        v-for="(item, index) in images"
        :key="item.id || index"
        class="carousel-viewer__card"
        :href="item.link || '#'"
        @click.prevent="handleClick(item)"
      >
        <div class="carousel-viewer__card-img">
          <img :src="resolveImStaticUrl(item.src)" loading="lazy" @error="handleImgError" />
        </div>
        <div
          v-if="item.title || (item.showDescription !== false && item.description)"
          class="carousel-viewer__card-body"
        >
          <h5 v-if="item.title">{{ item.title }}</h5>
          <p v-if="item.showDescription !== false && item.description">{{ item.description }}</p>
        </div>
      </a>
    </div>
  </div>
</template>

<style scoped>
.carousel-viewer {
  width: 100%;
  height: 100%;
  border-radius: 8px;
  overflow: hidden;
}

/* === carousel === */
.carousel-viewer__link {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
}
.carousel-viewer__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.carousel-viewer__caption {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
}
.carousel-viewer__caption h5 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

/* === grid === */
.carousel-viewer__grid {
  display: grid;
  gap: 8px;
  padding: 12px;
}
.carousel-viewer__grid-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-decoration: none;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
}
.carousel-viewer__grid-item img {
  width: 100%;
  aspect-ratio: 16/9;
  object-fit: cover;
}
.carousel-viewer__grid-item span {
  font-size: 12px;
  color: #374151;
  padding: 0 4px 4px;
}

/* === list === */
.carousel-viewer__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}
.carousel-viewer__list-item {
  display: flex;
  gap: 12px;
  padding: 8px;
  text-decoration: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
}
.carousel-viewer__list-item:hover {
  background: #f9fafb;
}
.carousel-viewer__list-item img {
  width: 80px;
  height: 60px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
}
.carousel-viewer__list-info h5 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 500;
  color: #111827;
}
.carousel-viewer__list-info p {
  margin: 0;
  font-size: 12px;
  color: #6b7280;
}

/* === cards (style4) === */
.carousel-viewer__cards {
  display: grid;
  gap: 12px;
  padding: 12px;
}
.carousel-viewer__card {
  display: flex;
  flex-direction: column;
  text-decoration: none;
  border-radius: 8px;
  overflow: hidden;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}
.carousel-viewer__card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.carousel-viewer__card-img {
  width: 100%;
  aspect-ratio: 16/9;
  overflow: hidden;
  background: var(--fill-2, rgb(247, 248, 250));
}
.carousel-viewer__card-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.carousel-viewer__card-body {
  padding: 10px 12px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.carousel-viewer__card-body h5 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.carousel-viewer__card-body p {
  margin: 0;
  font-size: 12px;
  color: #6b7280;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
