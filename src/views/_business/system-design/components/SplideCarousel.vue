/** * 轮播图组件 * 基于 Splide.js 的现代化轮播组件 */
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import '@splidejs/splide/dist/css/splide.min.css';

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  perPage: 1,
  autoplay: true,
  interval: 3000,
  loop: true,
  arrows: true,
  dots: true,
  height: '280px',
  borderRadius: '12px'
});

const emit = defineEmits<{
  (e: 'click', item: CarouselItem, index: number): void;
}>();

defineOptions({ name: 'SplideCarousel' });

interface Props {
  /** 轮播数据列表 */
  list?: CarouselItem[];
  /** 每页显示数量 */
  perPage?: number;
  /** 是否自动播放 */
  autoplay?: boolean;
  /** 自动播放间隔（毫秒） */
  interval?: number;
  /** 是否循环 */
  loop?: boolean;
  /** 是否显示箭头 */
  arrows?: boolean;
  /** 是否显示指示器 */
  dots?: boolean;
  /** 高度 */
  height?: string;
  /** 圆角 */
  borderRadius?: string;
}

interface CarouselItem {
  id?: string | number;
  image: string;
  link?: string;
  title?: string;
}

const carouselRef = ref<HTMLDivElement | null>(null);
const currentIndex = ref(0);
const splideInstance = ref<any>(null);

const carouselItems = computed(() => {
  return props.list.map((item, index) => ({
    ...item,
    _index: index
  }));
});

async function initSplide() {
  const container = carouselRef.value;
  if (!container || typeof window === 'undefined') return;

  try {
    const Splide = (await import('@splidejs/splide')).default;

    if (splideInstance.value) {
      splideInstance.value.destroy();
    }

    splideInstance.value = new Splide(container, {
      perPage: props.perPage,
      autoplay: props.autoplay,
      interval: props.interval,
      rewind: !props.loop,
      loop: props.loop,
      arrows: props.arrows,
      pagination: props.dots,
      gap: 10,
      on: {
        active: (slide: any) => {
          currentIndex.value = slide.index;
        }
      }
    });

    splideInstance.value.mount();
  } catch (error) {
    console.error('Failed to initialize Splide:', error);
  }
}

function handleItemClick(item: CarouselItem) {
  if (item.link) {
    window.open(item.link, '_blank');
  }
  emit('click', item, item._index || 0);
}

function goTo(index: number) {
  if (splideInstance.value) {
    splideInstance.value.go(index);
  }
}

function goPrev() {
  if (splideInstance.value) {
    splideInstance.value.go('-');
  }
}

function goNext() {
  if (splideInstance.value) {
    splideInstance.value.go('+');
  }
}

function handleImageError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/api/images/placeholder.png';
}

watch(
  () => props.list,
  () => {
    nextTick(() => {
      initSplide();
    });
  },
  { deep: true }
);

onMounted(() => {
  initSplide();
});

onUnmounted(() => {
  if (splideInstance.value) {
    splideInstance.value.destroy();
  }
});

defineExpose({
  goTo,
  goPrev,
  goNext
});
</script>

<template>
  <div
    class="splide-carousel"
    :style="{
      height: height,
      borderRadius: borderRadius
    }"
  >
    <div ref="carouselRef" class="splide">
      <div class="splide__track">
        <ul class="splide__list">
          <li
            v-for="(item, index) in carouselItems"
            :key="item.id || index"
            class="splide__slide"
            @click="handleItemClick(item)"
          >
            <img
              :src="item.image"
              :alt="item.title || `Slide ${index + 1}`"
              class="carousel-image"
              @error="handleImageError"
            />
            <div v-if="item.title" class="carousel-title">{{ item.title }}</div>
          </li>
        </ul>
      </div>
      <div v-if="arrows" class="splide__arrows">
        <button class="splide__arrow splide__arrow--prev" @click="goPrev">
          <icon-material-symbols:chevron-left class="text-2xl" />
        </button>
        <button class="splide__arrow splide__arrow--next" @click="goNext">
          <icon-material-symbols:chevron-right class="text-2xl" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.splide-carousel {
  position: relative;
  overflow: hidden;
  background: var(--hover-bg-color);
}

.splide {
  height: 100%;

  :deep(.splide__slide) {
    cursor: pointer;
  }

  :deep(.splide__list) {
    height: 100%;
  }

  :deep(.splide__track) {
    height: 100%;
  }
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.carousel-title {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}

.splide__arrow {
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.8);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    background: rgb(var(--container-bg-color));
    transform: scale(1.1);
  }
}

.splide__arrow--prev {
  left: 10px;
}

.splide__arrow--next {
  right: 10px;
}
</style>
