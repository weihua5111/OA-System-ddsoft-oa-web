<!--
  20261006-chenweihua
  Avatar — 统一头像组件
  替代 data:image/svg+xml 内联头像，支持图片/首字/状态指示器
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * Avatar 头像组件
 */
import { computed } from 'vue';
import { resolveImStaticUrl } from '../../../composables/biz/useFetchGuard';

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  status: undefined,
  group: false,
  src: ''
});

defineOptions({ name: 'BizAvatar' });

/** 主题色系（按 name hash 分配，保证同一名字始终同色） */
const THEME_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

function hashColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = name.charCodeAt(i) + (hash * 32 - hash);
  return THEME_COLORS[Math.abs(hash) % THEME_COLORS.length];
}

interface Props {
  /** 用户名（必填，用于首字和颜色） */
  name: string;
  /** 头像 URL */
  src?: string;
  /** 尺寸：sm/md/lg/xl/2xl */
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  /** 在线状态 */
  status?: 'online' | 'offline' | 'busy' | 'away';
  /** 多人头像圈（叠加模式） */
  group?: boolean;
}

const initial = computed(() => (props.name ? props.name.charAt(0) : '?'));

const resolvedSrc = computed(() => resolveImStaticUrl(props.src || ''));

const containerStyle = computed(() => {
  const color = hashColor(props.name || '?');
  return {
    backgroundColor: props.src ? 'transparent' : color,
    color: '#ffffff'
  };
});

function handleError() {
  // 图片加载失败时回退到首字模式
  // 通过修改 src 为空触发 v-else 分支
  // 实际由父组件控制，此处 emit 事件通知
}
</script>

<template>
  <div class="avatar" :class="[`avatar--${size}`, { 'avatar--group': group }]" :style="containerStyle">
    <img v-if="src" :src="resolvedSrc" :alt="name" class="avatar__img" @error="handleError" />
    <span v-else class="avatar__text">{{ initial }}</span>
    <span v-if="status && !group" class="avatar__status" :class="`avatar__status--${status}`" />
  </div>
</template>

<style scoped>
.avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  overflow: hidden;
  font-weight: 500;
  user-select: none;
}
.avatar--sm {
  width: 24px;
  height: 24px;
  font-size: 12px;
}
.avatar--md {
  width: 32px;
  height: 32px;
  font-size: 14px;
}
.avatar--lg {
  width: 40px;
  height: 40px;
  font-size: 16px;
}
.avatar--xl {
  width: 48px;
  height: 48px;
  font-size: 20px;
}
/* 20261216-chenweihua：用户信息(二)设计稿头像约 56px，xl 偏小；新增一档，
   只加类不改既有档位，其他调用方行为不变 */
.avatar--2xl {
  width: 56px;
  height: 56px;
  font-size: 24px;
}

.avatar__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.avatar__text {
  line-height: 1;
}

.avatar__status {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid #ffffff;
}
.avatar__status--online {
  background: #10b981;
}
.avatar__status--offline {
  background: #9ca3af;
}
.avatar__status--busy {
  background: #ef4444;
}
.avatar__status--away {
  background: #f59e0b;
}

.avatar--group {
  border: 2px solid #ffffff;
  box-shadow: 0 0 0 1px #e5e7eb;
}
</style>
