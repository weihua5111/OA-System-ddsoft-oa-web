<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NCarousel, NEmpty } from 'naive-ui';

const props = defineProps<{
  list: AppItem[];
  autoplay?: boolean;
}>();

const emit = defineEmits<{
  (e: 'getApp', item: AppItem): void;
}>();

defineOptions({
  name: 'DetailCarousel'
});

interface AppItem {
  id: string | number;
  appName?: string;
  name?: string;
  appNoun?: string;
  webIcon?: string;
  num?: number;
}

const carouselRef = ref<InstanceType<typeof NCarousel> | null>(null);
const windowWidth = ref(1920);

// 计算每页显示的应用数量
const itemsPerPage = computed(() => {
  const width = windowWidth.value;
  if (width >= 1600) return 6;
  if (width >= 1200) return 5;
  if (width >= 900) return 4;
  if (width >= 600) return 3;
  return 2;
});

// 将列表分页
const pages = computed(() => {
  const result: AppItem[][] = [];
  const perPage = itemsPerPage.value;
  props.list.forEach((item, index) => {
    const pageIndex = Math.floor(index / perPage);
    if (!result[pageIndex]) {
      result[pageIndex] = [];
    }
    result[pageIndex].push(item);
  });
  return result;
});

function handleAppClick(item: AppItem) {
  emit('getApp', item);
}

function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placeholder.com/54';
}

// 20260822-性能优化：resize 监听从匿名箭头函数改为具名函数，
// 原写法无法 removeEventListener，组件反复挂载/卸载会在 window 上累积回调（内存泄漏）。
function handleWindowResize() {
  windowWidth.value = window.innerWidth;
}

onMounted(() => {
  windowWidth.value = window.innerWidth;
  window.addEventListener('resize', handleWindowResize);
});

// 20260822-性能优化：卸载时成对移除 resize 监听
onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize);
});
</script>

<template>
  <div class="detail-carousel">
    <NCarousel
      v-if="pages.length > 0"
      ref="carouselRef"
      :autoplay="autoplay"
      :interval="3000"
      :show-arrow="pages.length > 1"
      :show-dots="pages.length > 1"
      dot-type="line"
      dot-placement="bottom"
      slides-per-view="auto"
      :space-between="16"
    >
      <div v-for="(page, pageIndex) in pages" :key="pageIndex" class="carousel-page">
        <div
          v-for="item in page"
          :key="item.id"
          class="app-card"
          role="button"
          tabindex="0"
          @click="handleAppClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          >
          <NCard :bordered="true" class="app-item" content-style="padding: 12px 16px; height: 98px; padding-top: 8px">
            <div class="app-content">
              <div class="app-left">
                <NBadge :value="item.num || 0" :max="99">
                  <NAvatar
                    :size="54"
                    :src="item.webIcon"
                    shape="square"
                    fallback-src="https://placeholder.com/54"
                    @error="onAvatarError"
                  />
                </NBadge>
              </div>
              <div class="app-right">
                <div class="app-name omit">
                  {{ item.appName || item.name || '' }}
                </div>
                <div class="app-noun omit">
                  {{ item.appNoun || '' }}
                </div>
              </div>
            </div>
          </NCard>
        </div>
      </div>
    </NCarousel>
    <NEmpty v-else description="暂无数据" class="empty-state" />
  </div>
</template>

<style scoped>
.detail-carousel {
  width: 100%;
}

.carousel-page {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 8px 0;
}

.app-card {
  flex: 0 0 calc(16.666% - 14px);
  max-width: calc(16.666% - 14px);
  cursor: pointer;
}

.app-card:hover .app-item {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.app-content {
  display: flex;
  align-items: flex-start;
}

.app-left {
  flex-shrink: 0;
}

.app-right {
  margin-left: 16px;
  flex: 1;
  min-width: 0;
  padding-top: 8px;
}

.app-name {
  font-size: 16px;
  color: var(--text-1);
  font-weight: 500;
  margin-bottom: 4px;
}

.app-noun {
  font-size: 14px;
  color: #9a9a9a;
  height: 20px;
}

.omit {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}

.empty-state {
  padding: 48px 0;
}

:deep(.n-carousel) {
  padding-bottom: 24px;
}

:deep(.n-carousel .n-carousel-arrow) {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 50%;
}

:deep(.n-carousel .n-carousel-arrow:hover) {
  background: rgba(0, 0, 0, 0.5);
}

:deep(.n-carousel .n-carousel-dots) {
  bottom: 0;
}
</style>
