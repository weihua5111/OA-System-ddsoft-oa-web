<script setup lang="ts">
/**
 * 骨架屏页面组件
 * 防止 CLS (Cumulative Layout Shift)，遵循 08-前端性能优化规范.md v2.0.0
 */
import { computed } from 'vue';
import Skeleton from './skeleton.vue';

interface Props {
  /** 是否显示骨架屏 */
  loading: boolean;
  /** 骨架屏行数 */
  rows?: number;
  /** 是否显示头像骨架 */
  showAvatar?: boolean;
  /** 是否显示操作按钮骨架 */
  showActions?: boolean;
  /** 骨架屏高度 */
  skeletonHeight?: string;
}

const props = withDefaults(defineProps<Props>(), {
  rows: 4,
  showAvatar: false,
  showActions: false,
  skeletonHeight: '16px'
});

// 生成行列表
const rowList = computed(() => Array.from({ length: props.rows }, (_, i) => i));
</script>

<template>
  <div v-if="loading" class="skeleton-page">
    <!-- 卡片骨架屏 -->
    <div class="skeleton-card">
      <!-- 头部骨架 -->
      <div class="skeleton-card__header">
        <Skeleton v-if="showAvatar" type="circle" :height="'40px'" :width="'40px'" />
        <div class="skeleton-card__header-content">
          <Skeleton type="text" :height="'14px'" width="60%" />
          <Skeleton type="text" :height="'12px'" width="40%" />
        </div>
      </div>

      <!-- 内容骨架 -->
      <div class="skeleton-card__body">
        <Skeleton
          v-for="(_, index) in rowList"
          :key="index"
          type="text"
          :height="skeletonHeight"
          :width="index === rowList.length - 1 ? '70%' : '100%'"
        />
      </div>

      <!-- 操作按钮骨架 -->
      <div v-if="showActions" class="skeleton-card__footer">
        <Skeleton type="rect" height="32px" width="80px" border-radius="4px" />
        <Skeleton type="rect" height="32px" width="80px" border-radius="4px" />
      </div>
    </div>
  </div>

  <!-- 真实内容占位 -->
  <slot v-else />
</template>

<style scoped>
.skeleton-page {
  width: 100%;
}

.skeleton-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.skeleton-card__header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.skeleton-card__header-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.skeleton-card__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skeleton-card__footer {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
