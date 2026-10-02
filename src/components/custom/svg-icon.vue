<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { Icon } from '@iconify/vue';

const props = defineProps<Props>();

defineOptions({ name: 'SvgIcon', inheritAttrs: false });

/**
 * Props
 *
 * - Support iconify and local svg icon
 * - If icon and localIcon are passed at the same time, localIcon will be rendered first
 */
interface Props {
  /** Iconify icon name */
  icon?: string;
  /** Local svg icon name */
  localIcon?: string;
}

const attrs = useAttrs();

/**
 * 20260822-性能优化-图标名归一化。
 *
 * 背景：路由/菜单数据中存在多种非标准图标写法，@iconify/vue 的 stringToIcon
 * 对"不含冒号"的名称会按第一个 '-' 切分，产生畸形解析：
 *   - 'i-ant-design-appstore-outlined' → prefix='i'（无效），发出 i.json 的无效请求
 *   - 'i-ion:chatbubbles-outline'      → 冒号写法不是合法集合，前缀会被解析成无效名
 *   - 'i-ant-design/project-outlined'  → 含 '/' 直接解析失败
 * 这些畸形名既导致图标显示不出来，又浪费运行时网络请求。
 * 这里统一转换为 Iconify 标准格式 'collection:name'（多词集合按最长匹配识别）。
 *
 * 注：上面带冒号的那个示例，不要把冒号前的部分单独成词再写一遍——UnoCSS 会把注释
 * 一起当源码扫描，那个词会被当成图标类名、触发 failed to load icon 告警。20261002-陈伟华
 */
/** 可识别的图标集合前缀（多词集合在前，保证最长匹配） */
const KNOWN_ICON_COLLECTIONS = [
  'material-symbols',
  'material-icon-theme',
  'simple-icons',
  'ant-design',
  'line-md',
  'hugeicons',
  'gridicons',
  'carbon',
  'lucide',
  'tabler',
  'fluent',
  'mdi',
  'ion',
  'uil',
  'quill',
  'ic'
];

function normalizeIconName(raw: string): string {
  let name = raw.trim();
  if (!name) return name;

  // 1) 去掉 UnoCSS 风格的 'i-' 前缀：'i-carbon-close' → 'carbon-close'
  if (name.startsWith('i-')) {
    name = name.slice(2);
  }
  // 2) 斜杠写法转冒号：'ant-design/project-outlined' → 'ant-design:project-outlined'
  if (name.includes('/')) {
    name = name.replace('/', ':');
  }
  // 3) 已含冒号视为标准格式（'mdi:apps'、'ion:chatbubbles-outline'）
  if (name.includes(':')) {
    return name;
  }
  // 4) 纯连字符写法按最长集合前缀识别：'ant-design-appstore-outlined' → 'ant-design:appstore-outlined'
  for (const collection of KNOWN_ICON_COLLECTIONS) {
    if (name.startsWith(`${collection}-`)) {
      return `${collection}:${name.slice(collection.length + 1)}`;
    }
  }
  return name;
}

/** 归一化后的 Iconify 图标名 */
const normalizedIcon = computed(() => (props.icon ? normalizeIconName(props.icon) : ''));

const bindAttrs = computed<{ class: string; style: string }>(() => ({
  class: (attrs.class as string) || '',
  style: (attrs.style as string) || ''
}));

const symbolId = computed(() => {
  const { VITE_ICON_LOCAL_PREFIX: prefix } = import.meta.env;

  const defaultLocalIcon = 'no-icon';

  const icon = props.localIcon || defaultLocalIcon;

  return `#${prefix}-${icon}`;
});

/** If localIcon is passed, render localIcon first */
const renderLocalIcon = computed(() => props.localIcon || !props.icon);
</script>

<template>
  <template v-if="renderLocalIcon">
    <svg aria-hidden="true" width="1em" height="1em" v-bind="bindAttrs">
      <use :xlink:href="symbolId" fill="currentColor" />
    </svg>
  </template>
  <template v-else>
    <Icon v-if="normalizedIcon" :icon="normalizedIcon" v-bind="bindAttrs" aria-hidden="true" />
  </template>
</template>

<style scoped></style>
