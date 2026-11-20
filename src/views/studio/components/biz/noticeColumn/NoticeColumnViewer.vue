<!--
  20261006-chenweihua
  NoticeColumnViewer — 公告栏/通知列
  轮播/列表双模式展示公告
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * NoticeColumnViewer — 公告栏
 */
import { computed } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import CarouselBase from '../shared/CarouselBase.vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { resolveBizList } from '../../../core/data/bizData';

interface Notice {
  id: string;
  title: string;
  type?: 'urgent' | 'normal' | 'info';
  tag?: string;
  date?: string;
  url?: string;
}

interface Props {
  config: BusinessComponentConfig & {
    mode?: 'carousel' | 'list';
    notices?: Notice[];
  };
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 300
});

defineEmits<{
  (e: 'more', action: unknown): void;
}>();

const mode = computed(() => props.config.mode || 'list');
// 20261013-chenweihua：带类型守卫，避免配置写坏时把非数组丢给渲染层。
const notices = computed(() => resolveBizList<Notice>(props.config, 'notices'));

const carouselSlides = computed(() =>
  notices.value.map(n => ({
    title: n.title,
    type: n.type || 'normal',
    tagText: n.tag || '通知'
  }))
);

function handleClick(notice: Notice) {
  if (notice.url) window.open(notice.url, '_blank');
}
</script>

<template>
  <div class="notice-column-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <PanelHeader
      :title="config.title || '通知公告'"
      :show-title="config.showBuiltinTitle"
      :more="config.builtinMore"
      @more="$emit('more', $event)"
    />

    <!-- 轮播模式 -->
    <CarouselBase
      v-if="mode === 'carousel' && notices.length"
      :slides="carouselSlides"
      :interval="4000"
      :show-arrows="false"
      :show-indicators="true"
      :loop="true"
    >
      <template #default="{ slide }">
        <div class="notice-column-viewer__carousel-item">
          <span class="notice-column-viewer__tag" :class="`notice-column-viewer__tag--${slide.type}`">
            {{ slide.tagText }}
          </span>
          <span class="notice-column-viewer__text">{{ slide.title }}</span>
        </div>
      </template>
    </CarouselBase>

    <!-- 列表模式 -->
    <div v-else class="notice-column-viewer__list">
      <div v-for="notice in notices" :key="notice.id" class="notice-column-viewer__item" @click="handleClick(notice)">
        <span class="notice-column-viewer__tag" :class="`notice-column-viewer__tag--${notice.type}`">
          {{ notice.tag || '通知' }}
        </span>
        <span class="notice-column-viewer__title">{{ notice.title }}</span>
        <span class="notice-column-viewer__date">{{ notice.date }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.notice-column-viewer {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.notice-column-viewer__carousel-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  height: 100%;
}
.notice-column-viewer__list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 16px 16px;
}
.notice-column-viewer__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #f9fafb;
  cursor: pointer;
}
.notice-column-viewer__item:last-child {
  border-bottom: none;
}
.notice-column-viewer__tag {
  flex-shrink: 0;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 4px;
}
.notice-column-viewer__tag--urgent {
  color: #ef4444;
  background: #fee2e2;
}
.notice-column-viewer__tag--normal {
  color: #3b82f6;
  background: #dbeafe;
}
.notice-column-viewer__tag--info {
  color: #10b981;
  background: #d1fae5;
}
.notice-column-viewer__title {
  flex: 1;
  font-size: 14px;
  color: #374151;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notice-column-viewer__text {
  flex: 1;
  font-size: 14px;
  color: #374151;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notice-column-viewer__date {
  flex-shrink: 0;
  font-size: 12px;
  color: #9ca3af;
}
</style>
