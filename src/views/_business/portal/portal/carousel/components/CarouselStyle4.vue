<script setup lang="ts">
/**
 * 样式4：图文网格
 * 图片在上文字在下的卡片
 */
import { computed } from 'vue';
import { NImage } from 'naive-ui';
import { $t } from '@/locales';
import type { CarouselImageItem } from './carouselTypes';

const props = defineProps<{
  images: CarouselImageItem[];
  gridColumns?: number;
}>();

const emit = defineEmits<{
  (e: 'click', item: CarouselImageItem): void;
}>();

const effectiveColumns = computed(() => {
  const settingCols = props.gridColumns || 5;
  const imageCount = props.images.length;
  if (imageCount > 0 && imageCount < settingCols) {
    return imageCount;
  }
  return settingCols;
});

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
  <div class="carousel-style4">
    <div
      v-if="images.length > 0"
      class="grid-layout"
      :style="{ gridTemplateColumns: `repeat(${effectiveColumns}, 1fr)` }"
    >
      <div
        v-for="item in images"
        :key="item.id"
        class="style-4-item"
        role="button"
        tabindex="0"
        @click="handleImageClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="img-wrapper">
          <NImage :src="getImageUrl(item.url)" object-fit="cover" class="item-image" preview-disabled />
        </div>
        <div v-if="item.showDescription && item.description" class="text-content">
          <div class="desc-text">{{ item.description }}</div>
        </div>
      </div>
    </div>

    <!-- 无图片时显示占位 -->
    <div v-else class="empty-placeholder">
      <span>{{ $t('portal.carousel.noCarouselImage') }}</span>
    </div>
  </div>
</template>

<style scoped>
.carousel-style4 {
  width: 100%;
  height: 100%;
  position: relative;
}

.grid-layout {
  display: grid;
  gap: 12px;
  padding: 12px;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  overflow-y: auto;
}

.style-4-item {
  position: relative;
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  height: 100%;
}

.style-4-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.img-wrapper {
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: var(--surface-bg-color);
  flex-shrink: 0;
}

.item-image {
  width: 100%;
  height: 100%;
}

.text-content {
  padding: 12px;
  background: rgb(var(--container-bg-color));
  flex: 1;
  display: flex;
  flex-direction: column;
}

.desc-text {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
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

/* 20261112-chenweihua：.desc-text 的 #333 是浅色专用近黑文字，暗色卡片底（容器色）上几乎不可读，
   这里只追加暗色覆盖，亮色保持原字面量不变。图片渐变遮罩+白字属于"压图浅字"设计，不动。 */
html.dark .desc-text {
  color: var(--text-1);
}
</style>
