<script setup lang="ts">
/**
 * 右键菜单 - 全局右键上下文菜单渲染器
 *
 * 设计：
 * - 注入到 base-layout，监听 document 的 contextmenu 事件
 * - 当用户在"生效页面"右键时，阻止浏览器默认菜单，展示自定义菜单
 * - 菜单项来源：
 *     1. 默认菜单项（主页/刷新/前进/后退/锁屏/复制/粘贴/退出）—— 每项有独立开关
 *     2. 数据源项（自定义 URL 项 / 菜单来源项）
 * - 点击菜单项执行对应功能或跳转 URL
 * - 点击外部 / 按 Escape 关闭菜单
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { safeOpenUrl } from '@/utils/safeUrl';
import { useContextMenuConfigList } from './context-menu-storage';
import {
  type ContextMenuConfig,
  type ContextMenuCustomSource,
  type ContextMenuItem,
  type ContextMenuMenuSource,
  DEFAULT_MENU_ICONS,
  type DefaultMenuItem,
  type DefaultMenuItemKey,
  ensureDefaultMenu
} from './context-menu-types';

/** 菜单 mock 数据（前端预研，等接 /menu-admin/home 时替换为真实数据） */
function mockMenuLookup(_menuTier: string, _nodeIds: (string | number)[]): ContextMenuItem[] {
  return _nodeIds.map(id => ({
    id: String(id),
    icon: '',
    text: `菜单项 ${id}`,
    url: `/menu/${id}`,
    sourceType: 'menu'
  }));
}

/** 根据当前路径判断配置是否生效 */
function isConfigActiveOnPath(cfg: ContextMenuConfig, currentPath: string): boolean {
  if (!cfg.enabled) return false;
  const scope = cfg.pageScope;
  if (scope.mode === 'all') return true;
  if (scope.urls.some(u => u && currentPath.startsWith(u.trim()))) return true;
  if (scope.menuNodeIds.length > 0 && scope.menuNodeIds.some(id => currentPath.includes(`/${id}`))) {
    return true;
  }
  return false;
}

/** 排除列表（不显示右键菜单的路由） */
const EXCLUDED_ROUTES = ['/svc/basic', '/svc/basic-copy'];

const authStore = useAuthStore();
const configList = useContextMenuConfigList();

/** 当前路由路径 */
const currentPath = ref(typeof window !== 'undefined' ? window.location.pathname : '/');

/** 菜单显隐与位置 */
const menuVisible = ref(false);
const menuX = ref(0);
const menuY = ref(0);

/** 合并后的菜单项（渲染用） */
interface MergedItem {
  id: string;
  icon: string;
  text: string;
  /** 默认菜单项的功能键（仅默认项有） */
  actionKey?: DefaultMenuItemKey;
  /** 跳转 URL（仅数据源项有） */
  url?: string;
}

/** 合并后的菜单项列表 */
const mergedItems = ref<MergedItem[]>([]);

/** 同步路径 */
function syncPath() {
  currentPath.value = window.location.pathname;
}

/** 关闭菜单 */
function closeMenu() {
  menuVisible.value = false;
}

/** 收集当前页面生效的所有配置，合并菜单项 */
function buildMergedItems(): MergedItem[] {
  const items: MergedItem[] = [];
  const activeConfigs = configList.value.filter(cfg => {
    if (EXCLUDED_ROUTES.some(r => currentPath.value.startsWith(r))) return false;
    ensureDefaultMenu(cfg);
    return isConfigActiveOnPath(cfg, currentPath.value);
  });

  for (const cfg of activeConfigs) {
    // 1. 默认菜单项
    if (cfg.defaultMenu?.enabled) {
      for (const di of cfg.defaultMenu.items) {
        if (di.enabled) {
          items.push({
            id: `default_${cfg.id}_${di.key}`,
            icon: di.icon,
            text: di.label,
            actionKey: di.key
          });
        }
      }
    }

    // 2. 数据源项
    if (cfg.dataSource.type === 'custom') {
      const src = cfg.dataSource as ContextMenuCustomSource;
      for (const ci of src.items) {
        items.push({
          id: `custom_${cfg.id}_${ci.id}`,
          icon: ci.icon,
          text: ci.text,
          url: ci.url
        });
      }
    } else {
      const src = cfg.dataSource as ContextMenuMenuSource;
      const menuItems = mockMenuLookup(src.menuTier, src.menuNodeIds);
      for (const ci of menuItems) {
        items.push({
          id: `menu_${cfg.id}_${ci.id}`,
          icon: ci.icon,
          text: ci.text,
          url: ci.url
        });
      }
    }
  }

  return items;
}

/** contextmenu 事件处理 */
function onContextMenu(e: MouseEvent) {
  const items = buildMergedItems();
  if (items.length === 0) return;

  // 有配置项时阻止浏览器默认右键菜单
  e.preventDefault();
  mergedItems.value = items;

  // 定位菜单（防止超出视口）
  const menuWidth = 200;
  const menuHeight = items.length * 36 + 16;
  let x = e.clientX;
  let y = e.clientY;
  if (x + menuWidth > window.innerWidth) x = window.innerWidth - menuWidth - 8;
  if (y + menuHeight > window.innerHeight) y = window.innerHeight - menuHeight - 8;
  menuX.value = x;
  menuY.value = y;
  menuVisible.value = true;
}

/** 点击外部关闭菜单 */
function onDocumentClick(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.closest('.cm-context-menu')) return;
  closeMenu();
}

/** Escape 关闭菜单 */
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeMenu();
}

/** 执行默认菜单项功能 */
function executeDefaultAction(key: DefaultMenuItemKey) {
  closeMenu();
  switch (key) {
    case 'home':
      history.pushState({}, '', '/');
      window.dispatchEvent(new Event('cm-context-menu-path-change'));
      window.dispatchEvent(new Event('popstate'));
      break;
    case 'refresh':
      window.location.reload();
      break;
    case 'forward':
      history.forward();
      break;
    case 'back':
      history.back();
      break;
    case 'lock':
      // 锁屏：派发自定义事件，由锁屏组件监听处理
      window.dispatchEvent(new CustomEvent('app-lock-screen'));
      break;
    case 'copy':
      // 复制：执行浏览器原生复制（复制当前选中文本）
      document.execCommand('copy');
      break;
    case 'paste':
      // 粘贴：尝试从剪贴板读取并插入到焦点元素
      pasteFromClipboard();
      break;
    case 'exit':
      // 退出：调用 authStore 登出
      authStore.logout?.();
      break;
  }
}

/** 从剪贴板粘贴文本到当前焦点元素 */
async function pasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      const start = active.selectionStart ?? active.value.length;
      const end = active.selectionEnd ?? active.value.length;
      active.value = active.value.slice(0, start) + text + active.value.slice(end);
      active.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      // 非 input/textarea，尝试 execCommand
      document.execCommand('insertText', false, text);
    }
  } catch {
    // 剪贴板权限被拒绝时静默失败
  }
}

/** 点击数据源项（URL 跳转） */
function clickUrlItem(url: string) {
  closeMenu();
  if (!url || !url.trim()) return;
  if (url.startsWith('http')) {
    // 20261112-chenweihua：url 来自后台右键菜单配置，前缀判断挡不住 javascript: 变体，打开前过协议白名单
    if (!safeOpenUrl(url)) console.warn('链接不安全，已拦截', url);
  } else {
    history.pushState({}, '', url);
    window.dispatchEvent(new Event('cm-context-menu-path-change'));
    window.dispatchEvent(new Event('popstate'));
  }
}

/** 点击菜单项 */
function onItemClick(item: MergedItem) {
  if (item.actionKey) {
    executeDefaultAction(item.actionKey);
  } else if (item.url) {
    clickUrlItem(item.url);
  }
}

/** 计算默认项的图标 SVG */
function getDefaultIconSvg(key: DefaultMenuItemKey): string {
  return DEFAULT_MENU_ICONS[key] || '';
}

onMounted(() => {
  window.addEventListener('popstate', syncPath);
  window.addEventListener('cm-context-menu-path-change', syncPath);
  document.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('popstate', syncPath);
  window.removeEventListener('cm-context-menu-path-change', syncPath);
  document.removeEventListener('contextmenu', onContextMenu);
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onKeydown);
});

/** 监听配置变化时关闭菜单 */
watch(configList, () => {
  closeMenu();
});
</script>

<template>
  <!-- 右键自定义菜单（fixed 定位，跟随鼠标） -->
  <div v-if="menuVisible" class="cm-context-menu" :style="{ top: menuY + 'px', left: menuX + 'px' }">
    <div
      v-for="item in mergedItems"
      :key="item.id"
      class="cm-context-item"
      role="button"
      tabindex="0"
      @click="onItemClick(item)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <!-- 图标：自定义上传 > 默认 SVG > 首字符 -->
      <img v-if="item.icon" :src="item.icon" class="cm-context-icon-img" alt="" />
      <svg
        v-else-if="item.actionKey"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="cm-context-icon-svg"
        v-html="sanitizeRichTextHtml(getDefaultIconSvg(item.actionKey))"
      ></svg>
      <span v-else class="cm-context-icon-text">{{ item.text.charAt(0) }}</span>
      <span class="cm-context-text">{{ item.text }}</span>
    </div>
  </div>
</template>

<style scoped>
/* 右键菜单容器 */
.cm-context-menu {
  position: fixed;
  z-index: 9999;
  min-width: 160px;
  max-width: 240px;
  padding: 6px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.15);
  border: 1px solid #eef0f5;
  animation: cmMenuIn 0.12s ease-out;
}
@keyframes cmMenuIn {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* 菜单项 */
.cm-context-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-1);
  white-space: nowrap;
  transition: background 0.12s ease;
}
.cm-context-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

/* 图标样式 */
.cm-context-icon-img {
  width: 16px;
  height: 16px;
  object-fit: contain;
  flex-shrink: 0;
}
.cm-context-icon-svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  color: var(--text-2);
}
.cm-context-item:hover .cm-context-icon-svg {
  color: rgb(var(--primary-color));
}
.cm-context-icon-text {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  color: #fff;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cm-context-text {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
