<!--
  CarbonIcon - 通用 Carbon 图标组件（方案 B）
  ----------------------------------------------------------------------
  解决 UnoCSS preset-icons 在 dev 环境下偶发图标不显示的问题。
  该组件**完全脱离 UnoCSS / iconify mask 机制**，直接使用 @vicons/carbon
  包里的 Vue 组件渲染真正的 <svg>，稳定可靠，不依赖网络图标 API。

  注意：本组件**不使用 NIcon 包装**，因为 naive-ui NButton 会自动将子元素包入 NIcon，
  若子元素本身已使用 NIcon 将导致 "don't wrap n-icon inside n-icon" 警告。
  因此这里直接渲染图标 Vue 组件，保持与 NButton 的兼容性。

  用法（与 UnoCSS i-carbon-* 等价）：
    <CarbonIcon name="search" :size="18" />
    <CarbonIcon name="face-activated" :size="18" />
    <CarbonIcon name="stop-filled" :size="20" />
-->
<template>
  <component :is="resolvedIcon" v-if="resolvedIcon" :style="iconStyle" />
  <span v-else :style="iconStyle" class="carbon-icon-placeholder">?</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import * as CarbonIcons from '@vicons/carbon';

// 把 kebab-case 转为 PascalCase，例如 "face-activated" -> "FaceActivated"
function toPascal(name: string): string {
  return name
    .split(/[-_]/)
    .filter(Boolean)
    .map(s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
    .join('');
}

interface Props {
  name: string;
  size?: number | string;
  color?: string;
  depth?: 1 | 2 | 3 | 4 | 5;
}

const props = withDefaults(defineProps<Props>(), {
  size: 18,
  color: undefined,
  depth: undefined
});

const resolvedIcon = computed(() => {
  // 用户可能传入 "i-carbon-search" 或 "search" 或 "Search"，统一归一
  const raw = props.name.replace(/^i-carbon-/, '').trim();
  if (!raw) return null;

  // 先按用户原名查，再按 PascalCase 查
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lib = CarbonIcons as Record<string, any>;
  return lib[raw] || lib[toPascal(raw)] || null;
});

// 直接应用样式，不走 NIcon（避免双重嵌套警告）
const iconStyle = computed(() => ({
  fontSize: typeof props.size === 'number' ? `${props.size}px` : props.size,
  color: props.color,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: typeof props.size === 'number' ? `${props.size}px` : props.size,
  height: typeof props.size === 'number' ? `${props.size}px` : props.size
}));
</script>

<style scoped>
.carbon-icon-placeholder {
  display: inline-block;
  width: 1em;
  height: 1em;
  line-height: 1;
  text-align: center;
  opacity: 0.4;
  font-size: 0.85em;
}
</style>
