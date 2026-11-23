<script setup lang="ts">
/**
 * 轮播图组件 - CarouselBanner.vue
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { NAvatar, NBadge } from 'naive-ui';
import type { AppListItem } from '../types';

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  autoplay: true,
  interval: 3000,
  slidesPerView: 4,
  loop: true
});

const emit = defineEmits<{
  appClick: [appId: string];
}>();

defineOptions({
  name: 'CarouselBanner'
});

interface Props {
  list?: AppListItem[];
  autoplay?: boolean;
  interval?: number;
  slidesPerView?: number | 'auto';
  loop?: boolean;
}

const currentIndex = ref(0);
const itemsPerPage = 15;

const pages = computed(() => {
  const result: AppListItem[][] = [];
  for (let i = 0; i < props.list.length; i += itemsPerPage) {
    result.push(props.list.slice(i, i + itemsPerPage));
  }
  return result;
});

const totalPages = computed(() => pages.value.length);

function handlePrev() {
  if (currentIndex.value > 0) {
    currentIndex.value--;
  } else if (props.loop) {
    currentIndex.value = totalPages.value - 1;
  }
}

function handleNext() {
  if (currentIndex.value < totalPages.value - 1) {
    currentIndex.value++;
  } else if (props.loop) {
    currentIndex.value = 0;
  }
}

function handleAppClick(item: AppListItem) {
  if (item.appId || item.id) {
    emit('appClick', item.appId || item.id || '');
  }
}
</script>

<template>
  <div class="carousel-banner">
    <!-- 箭头按钮 -->
    <div
      class="carousel-arrow carousel-arrow-left"
      role="button"
      tabindex="0"
      @click="handlePrev"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <icon-material-symbols-chevron-left />
    </div>

    <div class="carousel-content">
      <!-- 页面指示器 -->
      <div class="carousel-indicators">
        <span
          v-for="(_, index) in pages"
          :key="index"
          class="indicator"
          :class="{ active: index === currentIndex }"
          role="button"
          tabindex="0"
          @click="currentIndex = index"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        ></span>
      </div>

      <!-- 轮播内容 -->
      <div class="carousel-slides" :style="{ transform: `translateX(-${currentIndex * 100}%)` }">
        <div v-for="(page, pageIndex) in pages" :key="pageIndex" class="carousel-page">
          <div
            v-for="(item, itemIndex) in page"
            :key="itemIndex"
            class="carousel-item"
            :class="{ disabled: !item.appId && !item.id }"
            role="button"
            tabindex="0"
            @click="handleAppClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <template v-if="item.type === '1'">
              <NBadge v-if="item.num" :value="item.num" :max="99">
                <NAvatar v-if="item.icon" :size="42" :src="item.icon" :style="{ borderRadius: '8px' }" />
              </NBadge>
              <NAvatar v-else-if="item.icon" :size="42" :src="item.icon" :style="{ borderRadius: '8px' }" />
              <div
                class="item-label"
                :style="{
                  background: item.btnColor || 'transparent',
                  color: item.color || '#333'
                }"
              >
                {{ item.name }}
              </div>
            </template>

            <template v-else-if="item.type === '2'">
              <NBadge v-if="item.num" :value="item.num" :max="99">
                <NAvatar v-if="item.webIcon" :size="42" :src="`/api${item.webIcon}`" :style="{ borderRadius: '8px' }" />
              </NBadge>
              <NAvatar
                v-else-if="item.webIcon"
                :size="42"
                :src="`/api${item.webIcon}`"
                :style="{ borderRadius: '8px' }"
              />
              <div class="item-label" :style="{ color: item.color || '#333' }">
                {{ item.appName }}
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- 右箭头 -->
    <div
      class="carousel-arrow carousel-arrow-right"
      role="button"
      tabindex="0"
      @click="handleNext"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <icon-material-symbols-chevron-right />
    </div>
  </div>
</template>

<style scoped lang="scss">
.carousel-banner {
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 20px 40px;
}

.carousel-content {
  position: relative;
}

.carousel-indicators {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 10;
}

.indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #c8deff;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &.active {
    width: 24px;
    border-radius: 4px;
    background: #70a2ff;
  }
}

.carousel-slides {
  display: flex;
  transition: transform 0.5s ease;
}

.carousel-page {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: center;
  min-width: 100%;
}

.carousel-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition: transform 0.2s;

  &:hover:not(.disabled) {
    transform: translateY(-4px);
  }

  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.item-label {
  margin-top: 8px;
  font-size: 12px;
  text-align: center;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: 4px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  font-size: 20px;
  color: var(--text-2);

  &:hover {
    background: rgb(var(--container-bg-color));
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  }
}

.carousel-arrow-left {
  left: 0;
}

.carousel-arrow-right {
  right: 0;
}
</style>
