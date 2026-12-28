<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 导航 / 其他类组件渲染器：menu（NMenu）/ carousel（NCarousel 通用轮播）。
 * 业务侧 biz-carousel 保留不动；本组件为通用轮播。
 */
import { computed, ref, watch } from 'vue';
import { NCarousel, NMenu } from 'naive-ui';
import type { ComponentSchema } from '../../types/schema';
import { carouselView, menuView } from '../../core/ui/read';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
}>();

defineOptions({ name: 'StudioB2LayoutKit' });

function viewOf<T>(read: (source: Record<string, unknown> | undefined) => T) {
  return computed<T>(() => {
    void props.revision;
    return read(props.node?.props);
  });
}

const menu = viewOf(menuView);
const carousel = viewOf(carouselView);

const menuValue = ref(menu.value.value);
watch(menu, value => {
  menuValue.value = value.value;
});

function onMenuUpdate(value: string | number) {
  menuValue.value = String(value);
}

const menuOptions = computed(() => menu.value.options);
</script>

<template>
  <div class="studio-basic-ui__pane studio-b2-layout-kit">
    <div v-if="node.type === 'menu'" class="studio-b2-layout-kit__menu">
      <NMenu
        :options="menuOptions"
        :value="menuValue"
        :mode="menu.mode"
        :collapsed="menu.collapsed"
        :indent="menu.indent"
        :responsive="false"
        @update:value="onMenuUpdate"
      />
    </div>
    <NCarousel
      v-else-if="node.type === 'carousel'"
      class="studio-b2-layout-kit__carousel"
      :autoplay="carousel.autoplay"
      :interval="carousel.interval"
      :show-arrow="carousel.showArrow"
      :show-dots="carousel.showDots"
      :dot-placement="carousel.dotPlacement"
      :effect="carousel.effect"
      :loop="carousel.loop"
    >
      <div v-for="(item, index) in carousel.items" :key="index" class="studio-b2-layout-kit__slide">
        <span class="studio-b2-layout-kit__slide-text">{{ item }}</span>
      </div>
    </NCarousel>
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 4px;
  overflow: hidden;
}

.studio-b2-layout-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
}

.studio-b2-layout-kit__menu {
  width: 100%;
  overflow: auto;
}

.studio-b2-layout-kit__carousel {
  width: 100%;
  height: 100%;
  min-height: 120px;
}

.studio-b2-layout-kit__slide {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 120px;
  padding: 12px;
  font-size: 16px;
  color: #1f2937;
  background: #e0e7ff;
  border-radius: 6px;
}

.studio-b2-layout-kit__slide:nth-child(even) {
  background: #dbeafe;
}

.studio-b2-layout-kit__slide-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
