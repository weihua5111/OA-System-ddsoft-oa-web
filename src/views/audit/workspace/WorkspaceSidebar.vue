<script setup lang="ts">
/**
 * 20261227-W5：工作台左栏（规范 §7.2/§7.3）。
 * 新建任务 / 最近会话（内存 UI 态，v1.1 B.1 不写非白名单 localStorage）/ 视角下拉（共享 useAuditRole）。
 * 桌面固定 260px，平板与手机为抽屉（父级控制 .open）。
 */
import { computed } from 'vue';
import { NSelect } from 'naive-ui';
import { useAuditI18n, useAuditRole } from '../locales';
import { wsSidebarCollapsed } from '../shell/sidebar-bus';
import type { WorkspaceSessionSummary } from './sessions';
import WsIcon from './WsIcon.vue';

defineProps<{
  sessions: WorkspaceSessionSummary[];
  activeSessionId?: string;
  mobileOpen?: boolean;
}>();

const emit = defineEmits<{
  (e: 'new-task'): void;
  (e: 'select-session', id: string): void;
  (e: 'close-drawer'): void;
}>();

const { messages, locale } = useAuditI18n();
const { role, roleOptions } = useAuditRole();

/** 20261228-chenweihua：桌面端左栏收起状态改由 shell/sidebar-bus 共享（按钮位于中栏 header 的 h1 左侧） */
const sidebarAriaLabel = computed(() => (locale.value === 'en-US' ? 'Workspace tasks' : '工作台任务栏'));

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const zh = locale.value === 'zh-CN';
  const diff = Date.now() - date.getTime();
  // 20261228-chenweihua：相对时间按当前语言输出，中文不再出现 just now / 30m 这类英文
  if (diff < 60_000) return zh ? '刚刚' : 'just now';
  if (diff < 3_600_000) {
    const n = Math.floor(diff / 60_000);
    return zh ? `${n} 分钟前` : `${n}m`;
  }
  if (diff < 86_400_000) {
    const n = Math.floor(diff / 3_600_000);
    return zh ? `${n} 小时前` : `${n}h`;
  }
  return `${date.getMonth() + 1}/${date.getDate()}`;
}
</script>

<template>
  <aside
    class="ws-sidebar"
    :class="{ 'ws-sidebar--open': mobileOpen, 'is-collapsed': wsSidebarCollapsed }"
    data-testid="workspace-sidebar"
    :aria-label="sidebarAriaLabel"
  >
    <!-- 20261228-chenweihua：顶栏同一行放置“新建任务”按钮与角色视角下拉；移除独立 label 与说明文案 -->
    <div class="ws-sidebar__head">
      <button type="button" class="ws-new-task" data-testid="workspace-new-task" @click="emit('new-task')">
        <WsIcon name="plus" :size="15" />
        <span>{{ messages.workspace.newTask }}</span>
      </button>
      <!-- 20261228-chenweihua：视角切换沿用 Naive UI 下拉；aria-label 保留可访问性说明（label 节点已删除） -->
      <!-- 20261228-chenweihua：关闭菜单与触发器同宽，让下拉选项按内容自适应宽度，避免选项文字被裁切 -->
      <NSelect
        id="ws-role-select"
        v-model:value="role"
        class="ws-role-select"
        size="small"
        :consistent="true"
        :consistent-menu-width="false"
        :options="roleOptions"
        :aria-label="messages.sidebar.roleLabel"
      />
      <button
        type="button"
        class="ws-sidebar__close"
        data-testid="workspace-sidebar-close"
        :aria-label="messages.sidebar.close"
        @click="emit('close-drawer')"
      >
        ×
      </button>
    </div>

    <div class="ws-sessions">
      <h3 class="ws-sessions__title">{{ messages.workspace.recentSessions }}</h3>
      <p v-if="sessions.length === 0" class="ws-sessions__empty">{{ messages.workspace.noSessions }}</p>
      <ul v-else class="ws-sessions__list">
        <li v-for="session in sessions" :key="session.id">
          <button
            type="button"
            class="ws-session-item"
            :class="{ 'ws-session-item--active': session.id === activeSessionId }"
            data-testid="workspace-session-item"
            :data-session-id="session.id"
            :title="session.prompt"
            @click="emit('select-session', session.id)"
          >
            <span class="ws-session-item__title">{{ session.title || messages.workspace.sessionUntitled }}</span>
            <span class="ws-session-item__meta">
              <span v-if="session.status" class="ws-session-item__status" :data-status="session.status">{{ session.status }}</span>
              <time>{{ formatTime(session.updatedAt || session.createdAt) }}</time>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </aside>
</template>

<style scoped>
.ws-sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 260px;
  flex: 0 0 260px;
  min-height: 0;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 12px;
}
.ws-sidebar__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  /* 原分隔线挂在已移除的 .ws-sidebar__role 上，合并到顶栏后保持与最近会话区的分隔 */
  border-bottom: 1px solid var(--pv-border, #eef2f7);
}
.ws-new-task {
  flex: 1 1 auto;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  border: none;
  border-radius: 9px;
  background: var(--pv-primary, #2563eb);
  color: #fff;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.ws-new-task:hover {
  filter: brightness(1.06);
}
.ws-sidebar__close {
  display: none;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--pv-text-secondary, #64748b);
  font-size: 20px;
  cursor: pointer;
}
/* 20261228-chenweihua：角色下拉与新建任务同排；宽度 132px 保证「审计作业视角」等 6 字选项完整显示，
   按钮保留约 96px 仍可完整容纳「+ 新建任务」；令牌对齐主题 */
.ws-role-select {
  flex: 0 0 132px;
  width: 132px;
  min-width: 0;
}
.ws-role-select :deep(.n-base-selection) {
  --n-height: 32px;
  --n-font-size: 13px;
  --n-border-radius: 8px;
  --n-color: var(--pv-bg);
  --n-color-active: var(--pv-bg);
  --n-text-color: var(--pv-text);
  --n-caret-color: var(--pv-primary);
  box-sizing: border-box;
  border: 1px solid var(--pv-border, #e3e8f0);
  transition: border-color 0.15s ease;
}
/* 20261228-chenweihua：选中值统一 13px 并单行展示，避免小尺寸默认字号导致文本被裁切 */
.ws-role-select :deep(.n-base-selection-input__content) {
  font-size: 13px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ws-role-select :deep(.n-base-selection--focus),
.ws-role-select :deep(.n-base-selection--active) {
  border-color: var(--pv-primary, #2563eb);
}
.ws-role-select :deep(.n-base-selection-label) {
  padding: 0;
}
.ws-role-select :deep(.n-base-selection-input) {
  padding: 0 22px 0 10px;
}
.ws-role-select :deep(.n-base-suffix) {
  right: 8px;
}
.ws-role-select :deep(.n-base-selection__border),
.ws-role-select :deep(.n-base-selection__state-border) {
  border: 0 !important;
  box-shadow: none !important;
}
.ws-sessions {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 8px;
}
.ws-sessions__title {
  margin: 0 4px 8px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-sessions__empty {
  margin: 0 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-sessions__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ws-session-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--pv-text, #1f2937);
  text-align: left;
  cursor: pointer;
}
.ws-session-item:hover {
  background: var(--pv-hover, #f1f5f9);
}
.ws-session-item--active {
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 10%, var(--pv-surface, #fff));
}
.ws-session-item__title {
  font-size: 12.5px;
  line-height: 1.45;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.ws-session-item__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-session-item__status {
  padding: 0 6px;
  border-radius: 999px;
  background: var(--pv-hover, #f1f5f9);
}
/* 平板/桌面：左栏内联收起（不占列），展开按钮位于中栏顶栏 h1 左侧；
   20261228-chenweihua：抽屉仅用于手机（≤767px），避免平板/窄桌面被强行改为抽屉 */
@media (min-width: 768px) {
  .ws-sidebar.is-collapsed {
    display: none;
  }
}
/* 手机：左栏变抽屉 */
@media (max-width: 767px) {
  .ws-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 1300;
    width: min(280px, 86vw);
    border-radius: 0 12px 12px 0;
    transform: translateX(-105%);
    transition: transform 0.2s ease;
    box-shadow: 12px 0 32px rgba(15, 23, 42, 0.2);
  }
  .ws-sidebar--open {
    transform: translateX(0);
  }
  .ws-sidebar__close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
