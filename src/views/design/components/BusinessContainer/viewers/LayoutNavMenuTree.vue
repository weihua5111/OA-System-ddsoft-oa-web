<script lang="ts" setup>
/**
 * 20260914-chenweihua-递归渲染 el-sub-menu / el-menu-item（含图标）
 * 20260915-chenweihua-仅有效图标才渲染；加载失败立即卸掉，不留破图占位
 */
import { ref } from 'vue';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';

export interface LayoutNavNode {
  id: string;
  name: string;
  target: string;
  /** 菜单图标：URL / iconify:// / library:// / Font Awesome class */
  icon?: string;
  /** 简述：副名称1 等 */
  intro?: string;
  children?: LayoutNavNode[];
}

withDefaults(
  defineProps<{
    items: LayoutNavNode[];
    /** 弹出层 class，用于挂载自定义背景等样式 */
    popperClass?: string;
  }>(),
  { popperClass: 'lc-layout-nav-popup' }
);

defineOptions({ name: 'LayoutNavMenuTree' });

/** 加载失败的节点，不再占图标位 */
const iconFailed = ref<Record<string, boolean>>({});

function markIconFailed(id: string) {
  if (iconFailed.value[id]) return;
  iconFailed.value = { ...iconFailed.value, [id]: true };
}

function canShowIcon(item: LayoutNavNode): boolean {
  const s = (item.icon || '').trim();
  if (!s || iconFailed.value[item.id]) return false;
  return isFaIcon(s) || isSmartIconValue(s);
}

/** Font Awesome 类名 */
function isFaIcon(icon: string): boolean {
  const s = (icon || '').trim();
  if (!s) return false;
  if (/^(https?:|data:|blob:|iconify:\/\/|library:\/\/)/i.test(s)) return false;
  if (s.startsWith('/') || s.includes('/') || /\.(png|jpe?g|gif|svg|webp)(\?|$)/i.test(s)) return false;
  return /\bfa[srb]?\b/i.test(s) || /^fa-/i.test(s);
}

/** 可走 SmartIcon 的值（协议 / 上传路径 / 图片后缀）；裸名如 #、Element 图标名不算 */
function isSmartIconValue(icon: string): boolean {
  const s = (icon || '').trim();
  if (!s) return false;
  const compact = s.replace(/\s+/g, '').toLowerCase();
  if (['null', 'undefined', 'none', 'empty', '#', '-', '0'].includes(compact)) return false;
  if (/^(https?:|data:|blob:|iconify:\/\/|library:\/\/)/i.test(s)) return true;
  if (/\/(upload|userfiles)\//i.test(s) || /^\/api\/(upload|userfiles)\//i.test(s)) return true;
  if (/\.(png|jpe?g|gif|svg|webp|ico)(\?|#|$)/i.test(s)) return true;
  return false;
}
</script>

<template>
  <template v-for="item in items" :key="item.id">
    <ElSubMenu v-if="item.children?.length" :index="item.id" :popper-class="popperClass">
      <template #title>
        <span v-if="canShowIcon(item)" class="lc-nav-node-icon" aria-hidden="true">
          <i v-if="isFaIcon(item.icon!)" :class="item.icon" />
          <SmartIcon v-else :icon="item.icon" inherit-color @error="markIconFailed(item.id)" />
        </span>
        <span>{{ item.name }}</span>
      </template>
      <LayoutNavMenuTree :items="item.children" :popper-class="popperClass" />
    </ElSubMenu>
    <ElMenuItem v-else :index="item.id">
      <span v-if="canShowIcon(item)" class="lc-nav-node-icon" aria-hidden="true">
        <i v-if="isFaIcon(item.icon!)" :class="item.icon" />
        <SmartIcon v-else :icon="item.icon" inherit-color @error="markIconFailed(item.id)" />
      </span>
      <span>{{ item.name }}</span>
    </ElMenuItem>
  </template>
</template>

<style scoped>
/* 20260915-chenweihua-仅有效图标才占位；矢量图标色跟随菜单文字 */
.lc-nav-node-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--lc-menu-icon-size, 16px);
  height: var(--lc-menu-icon-size, 16px);
  margin-right: 8px;
  flex-shrink: 0;
  vertical-align: middle;
  line-height: 1;
  overflow: hidden;
  color: inherit;
}

.lc-nav-node-icon :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.lc-nav-node-icon :deep(.iconify-wrap),
.lc-nav-node-icon :deep(svg) {
  width: 100%;
  height: 100%;
  color: inherit !important;
  fill: currentColor;
}

.lc-nav-node-icon > i {
  font-size: var(--lc-menu-icon-size, 16px);
  line-height: 1;
  width: 1em;
  height: 1em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: inherit;
}
</style>
