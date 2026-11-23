<script setup lang="ts">
/**
 * 样式2：多图网格
 * 可配置列数的网格展示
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
  <div class="carousel-style2">
    <div
      v-if="images.length > 0"
      class="grid-layout"
      :style="{ gridTemplateColumns: `repeat(${effectiveColumns}, 1fr)` }"
    >
      <div
        v-for="item in images"
        :key="item.id"
        class="grid-item"
        role="button"
        tabindex="0"
        @click="handleImageClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NImage :src="getImageUrl(item.url)" object-fit="cover" class="grid-image" preview-disabled />
        <div v-if="item.showDescription && item.description" class="grid-item-mask">
          <div class="grid-item-title">{{ item.description }}</div>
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
.carousel-style2 {
  width: 100%;
  height: 100%;
  position: relative;
}

.grid-layout {
  display: grid;
  gap: 8px;
  padding: 8px;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  overflow-y: auto;
}

.grid-item {
  position: relative;
  cursor: pointer;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-bg-color);
  aspect-ratio: 16 / 10;
}

.grid-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.grid-image {
  width: 100%;
  height: 100%;
}

.grid-item-mask {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 8px;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.7), transparent);
  color: #fff;
  box-sizing: border-box;
}

.grid-item-title {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
</style>
