<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NCarousel, NIcon, NSpace } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    /** 应用列表 */
    list: AppItem[];
    /** 每页显示数量 */
    perPage?: number;
    /** 是否显示箭头 */
    arrows?: boolean;
    /** 是否自动播放 */
    autoplay?: boolean;
    /** 卡片宽度 */
    cardWidth?: string;
  }>(),
  {
    list: () => [],
    perPage: 7,
    arrows: true,
    autoplay: false,
    cardWidth: '345px'
  }
);

const emit = defineEmits<{
  (e: 'appClick', app: AppItem): void;
}>();

defineOptions({
  name: 'AppCarousel'
});

interface AppItem {
  id: string;
  appName?: string;
  name?: string;
  appNoun?: string;
  webIcon?: string;
  num?: number;
  [key: string]: any;
}

// 每页显示数量，根据屏幕宽度动态计算
const itemsPerPage = ref(props.perPage);

// 响应式计算每页数量
function calculateItemsPerPage() {
  const width = window.innerWidth;
  if (width >= 1920) {
    itemsPerPage.value = 8;
  } else if (width >= 1600) {
    itemsPerPage.value = 7;
  } else if (width >= 1200) {
    itemsPerPage.value = 5;
  } else {
    itemsPerPage.value = 4;
  }
}

// 页面数据
const pages = computed(() => {
  const result: AppItem[][] = [];
  props.list.forEach((item, index) => {
    const page = Math.floor(index / itemsPerPage.value);
    if (!result[page]) {
      result[page] = [];
    }
    result[page].push(item);
  });
  return result;
});

// 处理应用点击
function handleAppClick(app: AppItem) {
  emit('appClick', app);
}

// 获取应用名称
function getAppName(app: AppItem): string {
  return app.appName || app.name || '';
}

onMounted(() => {
  calculateItemsPerPage();
  window.addEventListener('resize', calculateItemsPerPage);
});

onUnmounted(() => {
  window.removeEventListener('resize', calculateItemsPerPage);
});
</script>

<template>
  <div class="app-carousel">
    <NCarousel
      :arrows="arrows"
      :autoplay="autoplay"
      :interval="3000"
      dot-placement="bottom"
      :show-arrow="arrows"
      transition-name="slide-left"
      :transition-props="{ name: 'carousel' }"
    >
      <div v-for="(page, pageIndex) in pages" :key="pageIndex" class="carousel-page">
        <div
          v-for="app in page"
          :key="app.id"
          class="app-item"
          :style="{ width: cardWidth }"
          role="button"
          tabindex="0"
          @click="handleAppClick(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NCard
            :bordered="true"
            hoverable
            :content-style="{ padding: '15px 25px', height: '98px', paddingTop: '8px' }"
            class="app-card"
          >
            <div class="app-content">
              <div class="app-left">
                <NBadge :value="app.num || 0" :max="99">
                  <NAvatar :size="54" :src="app.webIcon" shape="square" fallback-src="https://placeholder.com/54" />
                </NBadge>
              </div>
              <div class="app-right">
                <div class="app-name omit">
                  <Nellipsis :tooltip="false">
                    {{ getAppName(app) }}
                  </Nellipsis>
                </div>
                <div class="app-noun omit">
                  {{ app.appNoun || '' }}
                </div>
              </div>
            </div>
          </NCard>
        </div>
      </div>
    </NCarousel>
  </div>
</template>

<style scoped>
.app-carousel {
  width: 100%;
}

.carousel-page {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 16px 0;
}

.app-item {
  flex-shrink: 0;
  cursor: pointer;
}

.app-card {
  border-radius: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.app-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.app-content {
  display: flex;
  align-items: flex-start;
  gap: 24px;
}

.app-left {
  flex-shrink: 0;
}

.app-right {
  flex: 1;
  min-width: 0;
  padding-top: 8px;
}

.app-name {
  font-size: 18px;
  color: var(--text-1);
  margin-bottom: 8px;
}

.app-noun {
  font-size: 14px;
  color: #b9b9b9;
}

.omit {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

:deep(.n-carousel) {
  width: 100%;
}

:deep(.n-carousel__slides) {
  padding-bottom: 20px;
}

:deep(.n-carousel .carousel-left),
:deep(.n-carousel .carousel-right) {
  width: 32px;
  height: 32px;
  font-size: 32px;
  color: rgba(0, 0, 0, 0.3);
  background: none;
  opacity: 0.6;
  transition: opacity 0.2s;
}

:deep(.n-carousel .carousel-left:hover),
:deep(.n-carousel .carousel-right:hover) {
  opacity: 1;
  color: var(--n-primary-color);
}

:deep(.n-carousel .carousel-left) {
  left: 10px;
}

:deep(.n-carousel .carousel-right) {
  right: 10px;
}

:deep(.n-carousel__dots) {
  bottom: -5px;
}

:deep(.n-carousel__dot) {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #c8deff;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

:deep(.n-carousel__dot--active) {
  width: 20px;
  border-radius: 4px;
  background: #70a2ff;
}
</style>
