<script setup lang="ts">
/**
 * GlassCard — 玻璃拟态卡片组件
 *
 * 功能：
 * - 封装毛玻璃效果（backdrop-filter: blur(12px)）
 * - 自动检测浏览器支持，不支持时降级为半透明纯色
 * - 支持亮/暗双主题
 * - 可选圆角、内边距、宽度等自定义属性
 * - 不依赖任何第三方库，纯 CSS + Vue3 组合式 API
 *
 * 用法：
 * <GlassCard>
 *   <p>内容</p>
 * </GlassCard>
 *
 * <GlassCard :dark="true" :blur="8" radius="20px">
 *   <p>暗色模式，自定义模糊度和圆角</p>
 * </GlassCard>
 *
 * 20260831-陈伟华-初始版本
 */
import { type CSSProperties, computed } from 'vue';
import { useGlassTheme } from '@/hooks/business/useGlassTheme';

const props = withDefaults(defineProps<Props>(), {
  dark: false,
  blur: 12,
  radius: '16px',
  padding: '24px',
  width: undefined
});

defineOptions({
  name: 'GlassCard'
});

interface Props {
  /** 是否暗色模式 */
  dark?: boolean;
  /** 模糊半径（px），默认 12 */
  blur?: number;
  /** 圆角（CSS 值），默认 16px */
  radius?: string;
  /** 内边距（CSS 值），默认 24px */
  padding?: string;
  /** 自定义宽度 */
  width?: string;
}

const { glassStyle } = useGlassTheme(props.dark);

/** 合并用户自定义属性和玻璃效果 */
const cardStyle = computed<CSSProperties>(() => ({
  ...glassStyle.value,
  borderRadius: props.radius,
  padding: props.padding,
  ...(props.width ? { width: props.width } : {})
}));
</script>

<template>
  <div class="glass-card" :style="cardStyle">
    <slot />
  </div>
</template>

<style scoped>
.glass-card {
  /* 确保子元素超出时被圆角裁切 */
  overflow: hidden;
  /* 平滑过渡，主题切换时更自然 */
  transition:
    background 0.3s ease,
    box-shadow 0.3s ease,
    border-color 0.3s ease;
}
</style>
