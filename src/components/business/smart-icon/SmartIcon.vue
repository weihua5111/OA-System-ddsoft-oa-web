<script setup lang="ts">
/**
 * 20260830-陈伟华-智能图标组件
 *
 * 统一渲染三种类型的图标：
 *  1. 普通图片 URL（含 http/https、/upload/ 路径、本地上传）
 *  2. iconify://name#color  在线图标（@iconify/vue 渲染）
 *  3. library://url          图标库图标（图片 URL）
 *
 * Props:
 *  - icon: string | MenuIconConfig
 *  - size: number (默认 48)。当不传 size 时，图标占满父容器（width/height:100%）
 *  - fallback: string  无图标时的占位文字
 */
import { type CSSProperties, computed } from 'vue';
import { Icon } from '@iconify/vue';
import type { MenuIconConfig } from '@/components/business/menu-icon-uploader/MenuIconUploader.vue';

const props = defineProps<{
  icon?: string | MenuIconConfig;
  size?: number;
  fallback?: string;
  /** 20260915-chenweihua-跟随父级文字色（菜单选中/悬停）；仅对 iconify/矢量有效 */
  inheritColor?: boolean;
}>();

const emit = defineEmits<{
  (e: 'error'): void;
}>();

const resolved = computed(() => {
  const v = props.icon;
  if (!v) return { type: 'none' as const };

  // 如果是对象，直接使用
  if (typeof v !== 'string') {
    if (v.type === 'iconify') {
      return {
        type: 'iconify' as const,
        name: v.iconifyName || '',
        color: props.inheritColor ? 'currentColor' : v.color || '#333333'
      };
    }
    if (v.type === 'library' || v.type === 'upload') {
      return { type: 'img' as const, url: normalizeUrl(v.url) };
    }
    return { type: 'none' as const };
  }

  const s = v.trim();
  if (!s) return { type: 'none' as const };

  // 在线图标前缀
  if (s.startsWith('iconify://')) {
    const rest = s.slice('iconify://'.length).trim();
    // 20261028-陈伟华-自定义颜色丢失修复：序列化格式是 `name#color`，
    // 而 color 自身带前导 '#'（如 #FF0000），落库实为 `mdi:home##FF0000`。
    // 原实现 rest.split('#') 把颜色切成空串 → 永远回落到默认 #333333。
    // 只按第一个 '#' 切分（iconify 图标名只含 ':' 和 '-'，不含 '#'），
    // 其余整体作颜色并补齐前导 '#'，同时兼容历史"颜色不带 #"的单井号写法。
    const sep = rest.indexOf('#');
    const name = sep === -1 ? rest : rest.slice(0, sep);
    const rawColor = sep === -1 ? '' : rest.slice(sep + 1);
    let color = '#333333';
    // 只对"纯十六进制且不带前导 #"的历史写法补 '#'；
    // `#RRGGBB`、`#RRGGBBAA`、以及 NColorPicker 开了 alpha 后产出的 `rgba(...)` 一律原样保留，
    // 否则会被拼成 `#rgba(...)` 这种非法颜色，图标直接不显示。
    if (rawColor) color = /^[0-9a-f]{3,8}$/i.test(rawColor) ? `#${rawColor}` : rawColor;
    return {
      type: 'iconify' as const,
      name,
      color: props.inheritColor ? 'currentColor' : color
    };
  }

  // 图标库前缀
  if (s.startsWith('library://')) {
    const url = s.slice('library://'.length);
    return { type: 'img' as const, url: normalizeUrl(url) };
  }

  // 20261105-chenweihua-兼容历史「裸 iconify 图标名」：早期数据（如 sys_app_classify.icon 里的
  // mdi:cart、material-symbols:approval）没写 iconify:// 前缀，落到下面的"普通路径"分支会被
  // 当成图片地址渲染成 <img src="/mdi:cart">（裂图）。判定极严格：整串只能是「图标集前缀:图标名」，
  // 字符集不含 '/'、'.'，因此 /upload/a.png、https://…、grid 这类值一律走原分支，行为不变。
  if (/^[a-z][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/.test(s)) {
    return {
      type: 'iconify' as const,
      name: s,
      color: props.inheritColor ? 'currentColor' : '#333333'
    };
  }

  // 普通路径
  return { type: 'img' as const, url: normalizeUrl(s) };
});

function normalizeUrl(path?: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const normalized = path.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

/** 尺寸样式 */
const imgStyle = computed<CSSProperties>(() => {
  if (props.size) {
    return { width: `${props.size}px`, height: `${props.size}px`, objectFit: 'contain' };
  }
  return { width: '100%', height: '100%', objectFit: 'contain' };
});

const iconifyStyle = computed(() => {
  if (props.size) {
    return { width: `${props.size}px`, height: `${props.size}px` };
  }
  return { width: '100%', height: '100%' };
});
</script>

<template>
  <!-- 图片类型：普通上传/图标库；加载失败向外抛 error，由调用方决定是否卸图标位 -->
  <img
    v-if="resolved.type === 'img' && resolved.url"
    :src="resolved.url"
    :style="imgStyle"
    :alt="fallback || 'icon'"
    @error="emit('error')"
  />

  <!-- iconify 在线图标 -->
  <div v-else-if="resolved.type === 'iconify' && resolved.name" class="iconify-wrap" :style="{ color: resolved.color }">
    <Icon :icon="resolved.name" :width="size || '100%'" :height="size || '100%'" aria-hidden="true" />
  </div>

  <!-- 无图标占位 -->
  <div
    v-else
    class="no-icon-placeholder"
    :style="{ width: size ? `${size}px` : '100%', height: size ? `${size}px` : '100%' }"
  >
    {{ fallback || '' }}
  </div>
</template>

<style scoped>
.iconify-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.no-icon-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 6px;
  color: var(--text-3);
  font-size: 12px;
}
</style>

<style>
/* @iconify/vue 动态生成的 SVG 元素不携带 scoped 属性，必须用全局样式 */
.iconify-wrap svg {
  color: inherit;
  fill: currentColor;
}
.iconify-wrap svg path,
.iconify-wrap svg circle,
.iconify-wrap svg rect,
.iconify-wrap svg polygon,
.iconify-wrap svg * {
  fill: currentColor !important;
}
</style>
