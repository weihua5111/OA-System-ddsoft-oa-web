<script lang="ts" setup>
import { computed } from 'vue';
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
import type { CarouselConfig, CarouselImage } from '@/views/design/types/businessContainer';

const props = defineProps<{
  config: CarouselConfig;
  width: number;
  height: number;
}>();

// 不限制图表数量
const validImages = computed(() => {
  return props.config.images || [];
});

// 样式2/4每行图片数量
const gridColumns = computed(() => {
  const settingCols = props.config.gridColumns || 5;
  const imageCount = validImages.value.length;

  // 如果图片数量大于0个且小于设置的列数，则使用图片数量作为列数，实现平均占位
  // 例如：设置5列，但只有2张图，则按2列显示，各占50%
  if (imageCount > 0 && imageCount < settingCols) {
    return imageCount;
  }

  return settingCols;
});

const handleItemClick = (item: CarouselImage) => {
  if (!item.link) return;

  // 20261112-chenweihua：link 来自设计器保存的后台配置，javascript:/data: 载荷点击即执行，跳转前过协议白名单
  if (item.openMode === 'new') {
    if (!safeOpenUrl(item.link)) console.warn('链接不安全，已拦截', item.link);
  } else {
    const safe = resolveSafeUrl(item.link);
    if (safe) window.location.href = safe;
    else console.warn('链接不安全，已拦截', item.link);
  }
};
</script>

<template>
  <div class="carousel-viewer" :class="`style-${config.styleId}`">
    <!-- 样式1：横向轮播 (Standard) -->
    <ElCarousel
      v-if="config.styleId === '1'"
      :interval="config.playSettings.displayTime * 1000"
      :autoplay="config.playSettings.autoPlay"
      :height="height + 'px'"
      indicator-position="outside"
      arrow="hover"
      class="custom-transition"
      :style="{ '--transition-speed': config.playSettings.transitionSpeed + 's' }"
    >
      <ElCarouselItem v-for="item in validImages" :key="item.id">
        <div
          class="carousel-item-content"
          role="button"
          tabindex="0"
          @click="handleItemClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <img :src="item.url" :alt="item.description" />
          <div v-if="item.showDescription && item.description" class="carousel-desc">
            {{ item.description }}
          </div>
        </div>
      </ElCarouselItem>
    </ElCarousel>

    <!-- 样式2：多图并排(Grid - 支持多行，可配置每行图片数量) -->
    <div
      v-else-if="config.styleId === '2'"
      class="grid-layout"
      :style="{ gridTemplateColumns: `repeat(${gridColumns}, 1fr)` }"
    >
      <div
        v-for="item in validImages"
        :key="item.id"
        class="grid-item"
        role="button"
        tabindex="0"
        @click="handleItemClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <img :src="item.url" :alt="item.description" />
        <div v-if="item.showDescription && item.description" class="grid-item-mask">
          <div class="grid-item-title">{{ item.description }}</div>
        </div>
      </div>
    </div>

    <!-- 样式4：图文网格(图片在上，文字在下) -->
    <div
      v-else-if="config.styleId === '4'"
      class="grid-layout"
      :style="{ gridTemplateColumns: `repeat(${gridColumns}, 1fr)` }"
    >
      <div
        v-for="item in validImages"
        :key="item.id"
        class="style-4-item"
        role="button"
        tabindex="0"
        @click="handleItemClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="img-wrapper">
          <img :src="item.url" :alt="item.description" />
        </div>
        <div v-if="item.showDescription && item.description" class="text-content">
          <div class="desc-text">{{ item.description }}</div>
        </div>
      </div>
    </div>

    <!-- 样式3：普通轮播-不显示底部指示器，始终显示箭头 -->
    <ElCarousel
      v-else-if="config.styleId === '3'"
      :interval="config.playSettings.displayTime * 1000"
      :autoplay="config.playSettings.autoPlay"
      :height="height + 'px'"
      indicator-position="none"
      arrow="always"
    >
      <ElCarouselItem v-for="item in validImages" :key="item.id">
        <div
          class="carousel-item-content card-style"
          role="button"
          tabindex="0"
          @click="handleItemClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <img :src="item.url" :alt="item.description" />
          <div v-if="item.showDescription && item.description" class="card-overlay">
            <h3>{{ item.description }}</h3>
            <ElButton v-if="item.link" type="primary" size="small" round class="action-btn">点击了解</ElButton>
          </div>
        </div>
      </ElCarouselItem>
    </ElCarousel>
  </div>
</template>

<style lang="scss" scoped>
.carousel-viewer {
  width: 100%;
  height: 100%;
  background: transparent; // 透明背景，使用容器背景色
}

.carousel-item-content {
  width: 100%;
  height: 100%;
  position: relative;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent; // 透明背景

  img {
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
  }
}

.carousel-desc {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 8px 16px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 14px;
}

/* Style 2: Grid - 使用 CSS Grid 支持多行 */
.grid-layout {
  --grid-columns: 5; /* 默认每行5列 */
  display: grid;
  grid-template-columns: repeat(var(--grid-columns), 1fr);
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
  border-radius: 4px;
  overflow: hidden;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  transition: transform 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent; // 透明背景
  aspect-ratio: 16 / 10; /* 保持图片比例 */

  &:hover {
    transform: translateY(-2px);
  }

  img {
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
  }
}

.grid-item-mask {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 8px;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.7), transparent);
  color: #fff;
}

.grid-item-title {
  font-size: 14px;
  font-weight: bold;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Style 3: Card */
.card-style {
  border-radius: 8px;
  overflow: hidden;

  .card-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.2);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    opacity: 0;
    transition: opacity 0.3s;

    h3 {
      color: #fff;
      margin-bottom: 12px;
      font-size: 18px;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
    }
  }

  &:hover .card-overlay {
    opacity: 1;
  }
}

/* Style 4: Image Top, Text Bottom */
.style-4-item {
  position: relative;
  cursor: pointer;
  border-radius: 4px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  height: 100%;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  }

  .img-wrapper {
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: var(--fill-2, rgb(247, 248, 250));
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .text-content {
    padding: 12px;
    background: rgb(var(--container-bg-color, 255 255 255));
    flex: 1;
    display: flex;
    flex-direction: column;

    .desc-text {
      font-size: 15px;
      color: var(--text-1, rgb(26, 26, 26));
      font-weight: 600;
      line-height: 1.5;

      /* 最多两行 */
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
  }
}
</style>

<style lang="scss">
/* Override Element Plus transition speed */
.custom-transition .el-carousel__item {
  transition: transform var(--transition-speed, 0.8s) ease-in-out !important;
}
</style>
