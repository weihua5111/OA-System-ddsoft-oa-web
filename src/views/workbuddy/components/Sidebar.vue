<script setup lang="ts">
/**
 * WorkAi 左侧导航栏组件
 * 包含：品牌标识、工具栏图标、导航菜单、会话列表、底部用户区
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import { Icon } from '@iconify/vue';
import { useUserStore } from '@/store';
import { SIDEBAR_NAV_ITEMS } from '../mock-data';
import type { SessionItem, SidebarNavItem } from '../types';
import { useSessionStore } from '../use-session-store';
import type { WorkbuddyView } from '../use-session-store';

const userStore = useUserStore();

/** 双向绑定：侧边栏收起状态（父组件 index.vue 传入） */
const collapsed = defineModel<boolean>('collapsed', { default: false });

/** 会话列表共享 store（渲染会话、右键置顶/删除、点击激活、视图切换） */
const {
  sessions,
  activeId,
  activeView,
  togglePin,
  renameSession,
  removeSession,
  setActive,
  closeActive,
  setView,
  setMode
} = useSessionStore();

/** 当前登录用户信息（userInfo.user 为后端用户对象，含 nickName/userName/avatar）
 *  20260819-修正：原先读取 userInfo.name/nickname/photo（字段不存在），回退成"用户/用"；改为读取 userInfo 字段 */
const userName = computed(() => userStore.userInfo?.nickname || userStore.userInfo?.username || '用户');
const userAvatar = computed(() => {
  const avatar = userStore.userInfo?.avatar;
  // 有头像返回图片路径，否则取姓名首字作为占位
  return avatar || userName.value.charAt(0) || 'U';
});
const isAvatarImage = computed(() => Boolean(userStore.userInfo.user?.avatar));

/** 导航 key → 主区视图映射（"常用模板"的 key 是 more，视图为 template） */
const NAV_VIEW_MAP: Record<string, WorkbuddyView> = {
  session: 'session',
  assistant: 'assistant',
  automation: 'automation',
  more: 'template'
};

/**
 * 导航项点击处理：切换主区视图（activeView）并联动主区模式（activeMode）
 * - 新建会话：切到会话视图 + 智能对话模式，并回到欢迎页
 * - 自动化：切到会话视图 + 智能任务模式（等价于点主区"智能任务"tab）
 * - 助理 / 常用模板：切到对应独立面板
 */
function handleNavClick(item: SidebarNavItem) {
  const view = NAV_VIEW_MAP[item.key] ?? 'session';
  setView(view);
  if (item.key === 'session') {
    closeActive();
    setMode('chat');
  } else if (item.key === 'automation') {
    setMode('smart-task');
  }
}

// ========== 会话右键菜单（置顶 / 删除 / 重命名） ==========

/** 右键菜单状态（显示位置与目标会话） */
const contextMenu = ref<{ x: number; y: number; session: SessionItem } | null>(null);

/**
 * 打开会话右键菜单
 * 模板已用 .prevent.stop 修饰符阻止浏览器默认行为与事件冒泡，
 * 这里再以 preventDefault + stopPropagation 双重防御，确保不弹出系统右键菜单。
 */
function openContextMenu(e: MouseEvent, session: SessionItem) {
  e.preventDefault();
  e.stopPropagation();
  contextMenu.value = { x: e.clientX, y: e.clientY, session };
  editingId.value = null; // 打开右键菜单时退出任何正在进行的重命名编辑
}

/** 关闭右键菜单 */
function closeContextMenu() {
  contextMenu.value = null;
}

/** 切换目标会话置顶并关闭菜单 */
function handleContextPin() {
  if (contextMenu.value) togglePin(contextMenu.value.session.id);
  closeContextMenu();
}

/** 删除目标会话并关闭菜单 */
function handleContextRemove() {
  if (contextMenu.value) removeSession(contextMenu.value.session.id);
  closeContextMenu();
}

/** 重命名：进入内联编辑态并关闭右键菜单 */
const editingId = ref<string | null>(null);
const editingText = ref('');

function handleContextRename() {
  const session = contextMenu.value?.session;
  if (!session) {
    closeContextMenu();
    return;
  }
  editingId.value = session.id;
  editingText.value = session.title;
  closeContextMenu();
  // 等菜单关闭、输入框渲染后再聚焦
  requestAnimationFrame(() => {
    document.querySelector<HTMLInputElement>('.workbuddy-sidebar__rename-input')?.focus();
  });
}

/** 保存重命名（Enter 或失焦触发），空标题则忽略 */
function confirmRename() {
  if (editingId.value) {
    renameSession(editingId.value, editingText.value);
    editingId.value = null;
  }
}

/** 点击会话：切回会话对话视图并激活该会话（可切换不同会话） */
function handleSessionClick(session: SessionItem) {
  closeContextMenu();
  // 切回会话视图 + 智能对话模式，避免停留在"助理/常用模板"面板或智能任务表单
  setView('session');
  setMode('chat');
  setActive(session.id);
}

// 点击页面任意处关闭右键菜单（组件卸载时清理）
function onDocClick() {
  closeContextMenu();
}

/**
 * 全局捕获阶段阻止系统右键菜单：
 * 若目标是会话项及其内部元素，仅 preventDefault（阻止浏览器原生右键菜单），
 * 不要 stopPropagation——否则事件无法继续传播到目标元素，自定义菜单将无法打开。
 * 捕获阶段优先于冒泡阶段执行，因此即便 Vue 绑定层被其它处理覆盖，也能确保不弹系统菜单。
 */
function onDocContextMenu(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.closest('.workbuddy-sidebar__task-item')) {
    e.preventDefault();
  }
}
document.addEventListener('click', onDocClick);
document.addEventListener('contextmenu', onDocContextMenu, true);
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('contextmenu', onDocContextMenu, true);
});
</script>

<template>
  <aside class="workbuddy-sidebar" :class="{ 'is-collapsed': collapsed }">
    <!-- 顶部区域：品牌标识 -->
    <div class="workbuddy-sidebar__header">
      <div class="workbuddy-sidebar__brand">
        <span class="brand-name">WorkAi</span>
        <span v-if="!collapsed" class="brand-version">v5.3.8</span>
      </div>
    </div>

    <!-- 导航菜单 -->
    <nav class="workbuddy-sidebar__nav">
      <div
        v-for="item in SIDEBAR_NAV_ITEMS"
        :key="item.key"
        class="workbuddy-sidebar__nav-item"
        :class="{
          'is-active': activeView === item.key,
          'is-primary': item.key === 'session'
        }"
        role="button"
        tabindex="0"
        @click="handleNavClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <div class="nav-left">
          <span class="nav-icon">
            <Icon :icon="item.icon" aria-hidden="true" />
          </span>
          <span class="nav-label">{{ item.label }}</span>
        </div>
        <span v-if="item.extra" class="nav-extra">{{ item.extra }}</span>
      </div>
    </nav>

    <!-- 会话分组标题 -->
    <div class="workbuddy-sidebar__section">
      <span class="section-caret">
        <Icon icon="ion:chevron-down-outline" aria-hidden="true" />
      </span>
      <span class="section-label">会话</span>
      <span class="section-count">({{ sessions.length }})</span>
    </div>

    <!-- 会话列表（右键可置顶/删除/重命名） -->
    <div class="workbuddy-sidebar__task-list">
      <div
        v-for="session in sessions"
        :key="session.id"
        class="workbuddy-sidebar__task-item"
        :class="{
          'is-active': activeId === session.id,
          'is-pinned': session.pinned,
          'is-editing': editingId === session.id
        }"
        role="button"
        tabindex="0"
        @click="handleSessionClick(session)"
        @contextmenu.prevent.stop="openContextMenu($event, session)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <!-- 重命名内联编辑态：显示输入框，Enter/失焦保存 -->
        <input
          v-if="editingId === session.id"
          v-model="editingText"
          class="workbuddy-sidebar__rename-input"
          @click.stop
          @keydown.enter="confirmRename"
          @blur="confirmRename"
        />
        <template v-else>
          <span class="task-title">{{ session.title }}</span>
          <span v-if="session.time" class="task-time">{{ session.time }}</span>
        </template>
      </div>
    </div>

    <!-- 会话右键菜单（置顶 → 删除 → 重命名） -->
    <Teleport to="body">
      <div
        v-if="contextMenu"
        class="workbuddy-contextmenu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        @click.stop
        @contextmenu.prevent.stop
      >
        <div
          class="workbuddy-contextmenu__item"
          role="button"
          tabindex="0"
          @click="handleContextPin"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
        >
          <Icon icon="ion:pin-outline" aria-hidden="true" />
          <span>{{ contextMenu.session.pinned ? '取消置顶' : '置顶' }}</span>
        </div>
        <div
          class="workbuddy-contextmenu__item is-danger"
          role="button"
          tabindex="0"
          @click="handleContextRemove"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
        >
          <Icon icon="ion:trash-outline" aria-hidden="true" />
          <span>删除</span>
        </div>
        <div
          class="workbuddy-contextmenu__item"
          role="button"
          tabindex="0"
          @click="handleContextRename"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
        >
          <Icon icon="ion:create-outline" aria-hidden="true" />
          <span>重命名</span>
        </div>
      </div>
    </Teleport>

    <!-- 底部区域：用户信息 + 收起/展开按钮 -->
    <div class="workbuddy-sidebar__bottom">
      <!-- 底部：用户信息 -->
      <div class="workbuddy-sidebar__footer">
        <div class="user-info">
          <div class="user-avatar">
            <img v-if="isAvatarImage" :src="userAvatar" :alt="userName" class="user-avatar__img" />
            <span v-else>{{ userAvatar }}</span>
          </div>
          <span class="user-name">{{ userName }}</span>
        </div>
      </div>

      <!-- 侧边栏收起/展开按钮：展开时位于 footer 右侧，收起时位于 footer 上方（样式控制位置） -->
      <span
        class="workbuddy-sidebar__collapse-btn"
        :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
        role="button"
        tabindex="0"
        @click.stop="collapsed = !collapsed"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <Icon :icon="collapsed ? 'ion:chevron-forward-outline' : 'ion:chevron-back-outline'" aria-hidden="true" />
      </span>
    </div>
  </aside>
</template>
