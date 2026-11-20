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
<script setup lang="ts">
import { type Component, computed } from 'vue';
/*
 * 20261120-chenweihua：按名精确引入，替代 `import * as CarbonIcons from '@vicons/carbon'`。
 *
 * 【原写法的问题】CarbonIcon 在 main.ts 里被 app.component 全局注册，属于首屏入口依赖；
 * 而命名空间导入 + 运行期 `lib[raw]` 动态取属性，Rollup 无法判断用到哪些成员，
 * 于是把 @vicons/carbon 整包（1000+ 个图标模块、原始体积约 2.1MB）全部打进入口 chunk。
 * 这些图标首屏一个都用不到，却要下载、解析、注册，是首屏变慢的主要来源之一。
 *
 * 【改法】只显式引入全库实际使用到的图标，Rollup 可正常 tree-shake。
 * 新增图标时在下面 import 与 iconMap 各补一行即可；遗漏时组件会渲染占位符 "?"，
 * 便于一眼发现，不会再静默整包膨胀。
 */
import {
  Add,
  Application,
  At,
  Calendar,
  ChartLine,
  ChevronDown,
  ChevronRight,
  Close,
  Copy,
  Crop,
  Document,
  Download,
  Edit,
  FaceActivated,
  Image,
  Location,
  Maximize,
  Microphone,
  OverflowMenuHorizontal,
  Phone,
  Pin,
  Search,
  Send,
  Star,
  StopFilled,
  Task,
  Time,
  TrashCan,
  Video
} from '@vicons/carbon';

const props = withDefaults(defineProps<Props>(), {
  size: 18,
  color: undefined,
  depth: undefined
});

interface Props {
  name: string;
  size?: number | string;
  color?: string;
  depth?: 1 | 2 | 3 | 4 | 5;
}

/**
 * kebab-case 名称 -> 图标组件。
 * 键统一用 carbon 官方名的小写连字符形式（与 UnoCSS 的 i-carbon-xxx 完全一致），
 * 调用方传 "search" / "i-carbon-search" / "Search" 都能命中。
 */
const iconMap: Record<string, Component> = {
  add: Add,
  application: Application,
  at: At,
  calendar: Calendar,
  'chart-line': ChartLine,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  close: Close,
  copy: Copy,
  crop: Crop,
  document: Document,
  download: Download,
  edit: Edit,
  'face-activated': FaceActivated,
  image: Image,
  location: Location,
  maximize: Maximize,
  microphone: Microphone,
  'overflow-menu-horizontal': OverflowMenuHorizontal,
  phone: Phone,
  pin: Pin,
  search: Search,
  send: Send,
  star: Star,
  'stop-filled': StopFilled,
  task: Task,
  time: Time,
  'trash-can': TrashCan,
  video: Video
};

/**
 * 把调用方传入的名称归一成 kebab-case：
 * 去掉 i-carbon- 前缀，"FaceActivated" -> "face-activated"，"face_activated" -> "face-activated"。
 */
function toKebab(name: string): string {
  return name
    .replace(/^i-carbon-/, '')
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();
}

const resolvedIcon = computed(() => {
  const key = toKebab(props.name);
  return key ? iconMap[key] || null : null;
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

<template>
  <component :is="resolvedIcon" v-if="resolvedIcon" :style="iconStyle" />
  <span v-else :style="iconStyle" class="carbon-icon-placeholder">?</span>
</template>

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
