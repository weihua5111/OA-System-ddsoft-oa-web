<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { Icon } from '@iconify/vue';
import localSvgIconIds from 'virtual:svg-icons-names';
import { iconifyBundleVersion } from '@/utils/iconify-bundle';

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
  'ic',
  // 20261030-chenweihua：菜单管理里可选的图标源，缺了它会让连字符写法解析不出集合前缀，
  // 图标只能落到占位图。必须与 scripts/gen-local-icons.mjs 的 COLLECTIONS 同步，
  // 否则解析得出来却不在离线包里，生产（无 /iconify-api 反代）依旧不显示
  'icon-park-outline'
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

/**
 * 20261030-chenweihua：裸图标名 → 本地雪碧图。
 *
 * 现象：pnpm dev 下菜单图标都正常，部署到生产（dynamic 路由模式）后整片空白。
 * 根因：生产菜单/路由的图标名来自后端 sys_menu.icon，存的是 RuoYi 时代的裸名
 * （chart、tree-table、logininfor 这类不含集合前缀的名字）。Iconify 只认「集合:图标」，
 * 裸名解析不出集合，@iconify/vue 发一次无效请求后什么都不渲染；dev 走的是 static 模式，
 * 图标取自前端 elegant 路由自己的 meta（都带前缀），所以本地看不出问题。
 *
 * 修法：src/assets/svg-icon/menu 下本来就按同一套裸名备好了 88 个 SVG，vite-plugin-svg-icons
 * 构建期把它们打成「本地前缀-子目录名-文件名」的雪碧图，并用 virtual:svg-icons-names
 * 虚拟模块导出全部 id。这里据此查表：优先 menu 子目录，再查根目录，命中就渲染本地 SVG。
 * 好处是不改数据库、不依赖 Iconify 网络（内网/离线也能显示）、不增加包体，
 * 以后菜单里配任何已在 svg-icon 目录存在的名字都自动生效。
 *
 *  写注释时不要留下「只由字母数字冒号连字符组成」的完整图标名整词：UnoCSS 会把注释
 * 当源码扫描，这种整词会被 preset-icons 认领，结果要么多一段无用 CSS，要么刷
 * failed to load icon 告警（svg-icon 顶部的归一化注释有同样的告诫）。
 */
/** 构建期扫出的全部本地雪碧图 id（形如 icon-local 前缀 + menu-chart / chart / no-icon） */
const LOCAL_SPRITE_IDS = new Set(localSvgIconIds);

/** 裸名里没有对应本地 SVG、又必须显示出来的，指向 Iconify 离线包里的标准名 */
const BARE_NAME_TO_ICONIFY: Record<string, string> = {
  folder: 'mdi:folder-outline'
};

/** 归一化后的 Iconify 图标名；空串表示这个名字 Iconify 用不了，应当渲染本地雪碧图 */
const iconifyIcon = computed(() => {
  if (!props.icon) return '';

  const name = normalizeIconName(props.icon);

  // 已带集合前缀（标准写法），原样交给 Iconify
  if (name.includes(':')) return name;

  // 裸名只有配了兜底才能给 Iconify，否则它注定解析失败，不如不发无效请求
  return BARE_NAME_TO_ICONIFY[name] ?? '';
});

/** 要渲染的本地雪碧图名（不含前缀）；空串表示本次走 Iconify 渲染 */
const localSpriteName = computed(() => {
  if (props.localIcon) return props.localIcon;
  if (iconifyIcon.value) return '';

  const { VITE_ICON_LOCAL_PREFIX: prefix } = import.meta.env;
  const name = normalizeIconName(props.icon ?? '');

  for (const suffix of [`menu-${name}`, name]) {
    if (suffix && LOCAL_SPRITE_IDS.has(`${prefix}-${suffix}`)) return suffix;
  }

  // 裸名查不到本地 SVG（含 RuoYi 表示「不配图标」的 # 占位）时给占位图，避免整行空白
  return 'no-icon';
});

const bindAttrs = computed<{ class: string; style: string }>(() => ({
  class: (attrs.class as string) || '',
  style: (attrs.style as string) || ''
}));

const symbolId = computed(() => {
  const { VITE_ICON_LOCAL_PREFIX: prefix } = import.meta.env;

  return `#${prefix}-${localSpriteName.value || 'no-icon'}`;
});

/** If localIcon is passed (or the icon is a bare name that has a local svg), render it */
const renderLocalIcon = computed(() => Boolean(localSpriteName.value));
</script>

<template>
  <template v-if="renderLocalIcon">
    <svg aria-hidden="true" width="1em" height="1em" v-bind="bindAttrs">
      <use :xlink:href="symbolId" fill="currentColor" />
    </svg>
  </template>
  <template v-else>
    <Icon v-if="iconifyIcon" :key="iconifyBundleVersion" :icon="iconifyIcon" v-bind="bindAttrs" aria-hidden="true" />
  </template>
</template>

<style scoped></style>
