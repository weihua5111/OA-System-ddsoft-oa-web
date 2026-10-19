/** * 企业微信 - 统一 SVG 图标组件 * 现代线性风格，统一 1.5px stroke, 24x24 viewBox */
<script setup lang="ts">
import { computed } from 'vue';
import { icons } from '../icons';

// 20261019-chenweihua：图标内容来自本地 icons.ts 硬编码的静态 SVG 字符串，
// 非用户输入，无 XSS 风险，无需走 sanitizeRichTextHtml。
// 之前对孤立 <path> 调 DOMPurify 会被当作未知 HTML 标签剥离（DOMPurify 只在
// <svg> 命名空间上下文内放行 SVG 子元素），导致所有图标渲染为空。
const props = withDefaults(
  defineProps<{
    name: string;
    size?: number | string;
    color?: string;
    strokeWidth?: number;
  }>(),
  {
    size: 20,
    color: '',
    strokeWidth: 1.5
  }
);

const svgContent = computed(() => {
  const icon = icons[props.name];
  if (!icon) return '';
  return icon;
});

const style = computed(() => {
  const s = typeof props.size === 'number' ? `${props.size}px` : props.size;
  // color 走 style（CSS 上下文），这样传 'rgb(var(--primary-color))' 这类 CSS 变量才能被解析，
  // 且切换系统主题色时能实时联动。若放 :stroke attribute 上，var() 不解析 → 图标颜色直接失效。
  return {
    width: s,
    height: s,
    color: props.color || 'currentColor'
  };
});
</script>

<template>
  <svg
    v-if="svgContent"
    :style="style"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="wecom-icon"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    v-html="svgContent"
  />
  <span v-else class="icon-fallback" :style="style">?</span>
</template>

<style scoped>
.wecom-icon {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
}
.icon-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
}
</style>
