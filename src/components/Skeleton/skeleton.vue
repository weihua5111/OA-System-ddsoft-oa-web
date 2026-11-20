<script setup lang="ts">
/**
 * 骨架屏组件
 * 防止 CLS (Cumulative Layout Shift)
 * 遵循 08-前端性能优化规范.md v2.0.0 第 2.2 章
 */
import { computed } from 'vue';

interface Props {
  /** 骨架屏高度 */
  height?: string;
  /** 骨架屏宽度 */
  width?: string;
  /** 圆角 */
  borderRadius?: string;
  /** 是否显示动画 */
  animated?: boolean;
  /** 骨架类型：text | circle | rect | card */
  type?: 'text' | 'circle' | 'rect' | 'card';
}

const props = withDefaults(defineProps<Props>(), {
  height: '20px',
  width: '100%',
  borderRadius: '4px',
  animated: true,
  type: 'rect'
});

const skeletonStyle = computed(() => {
  const baseStyle = {
    height: props.height,
    width: props.width,
    borderRadius: props.borderRadius
  };

  if (props.type === 'circle') {
    return {
      ...baseStyle,
      width: props.height,
      borderRadius: '50%'
    };
  }

  if (props.type === 'text') {
    return {
      ...baseStyle,
      height: '16px',
      width: '100%',
      borderRadius: '4px'
    };
  }

  return baseStyle;
});

const animationClass = computed(() => (props.animated ? 'skeleton-animated' : ''));
</script>

<template>
  <div class="skeleton" :class="animationClass" :style="skeletonStyle" />
</template>

<style scoped>
.skeleton {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
}

/**
 * 20261120-chenweihua：暗色骨架。
 * 原来只有亮色渐变，暗色主题下全站每处骨架屏都是一块发亮的水泥灰
 * （加载中的页面尤其明显）。这里按暗色令牌重给一版同向渐变，亮色分支原样保留。
 */
html.dark .skeleton {
  background: linear-gradient(90deg, rgb(58, 58, 60) 25%, rgb(72, 72, 74) 50%, rgb(58, 58, 60) 75%);
  background-size: 200% 100%;
}

.skeleton-animated {
  animation: skeleton-shimmer 1.5s infinite;
}

@keyframes skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>
