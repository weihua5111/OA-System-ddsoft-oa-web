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
import { computed } from 'vue';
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
    const rest = s.slice('iconify://'.length);
    const [name, color] = rest.split('#');
    return {
      type: 'iconify' as const,
      name: name || '',
      color: props.inheritColor ? 'currentColor' : color || '#333333'
    };
  }

  // 图标库前缀
  if (s.startsWith('library://')) {
    const url = s.slice('library://'.length);
    return { type: 'img' as const, url: normalizeUrl(url) };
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
const imgStyle = computed(() => {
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
  background: #f5f5f5;
  border-radius: 6px;
  color: #999;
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
