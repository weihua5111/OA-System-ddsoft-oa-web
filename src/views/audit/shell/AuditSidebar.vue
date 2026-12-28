<script setup lang="ts">
// 20261225-chenweihua：内控审计子系统左侧导航（品牌区 + 导航）。
// 20261227-W5（AUDIT-AI-NATIVE 4.0 §7.2）：主侧栏收敛为 ≤6 个主入口
// （智能工作台 / 我的任务 / 对象中心 / 报告与成果 / 监督与治理 / 系统配置视角），
// 7 大类 24 分组 283 项全部收纳进「全部 AI 页面」目录抽屉（AllToolsDrawer）
// 与 Ctrl+K 命令面板；nav.ts 旧导出与 check-audit-nav 门禁数据保持不变。
import { computed, nextTick, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NSelect } from 'naive-ui';
import { AUDIT_ICONS, AUDIT_NAV_ALL, AUDIT_PRIMARY_ENTRIES, type AuditPrimaryEntry } from '../nav';
import { useAuditI18n, useAuditRole } from '../locales';
import { openCommandPalette } from '../workspace/command-bus';
import { openAllTools } from '../workspace/tools-bus';
import { isTraditionalPath, traditionalPathForAiPath } from '../traditional/fallback';
import { auditSideCollapsed } from './sidebar-bus';

const route = useRoute();
const router = useRouter();

const { messages } = useAuditI18n();
const { role, roleOptions } = useAuditRole();

/** 对象中心二级展开（默认展开，桌面端可收起） */
const objectOpen = ref(true);

const primaryEntries = computed(() => AUDIT_PRIMARY_ENTRIES);

function pathnameOf(target: string): string {
  return target.split('?')[0];
}

function queryOf(target: string): URLSearchParams | null {
  const idx = target.indexOf('?');
  return idx >= 0 ? new URLSearchParams(target.slice(idx + 1)) : null;
}

// 20261228-R4：6 主入口共用 /audit/workspace 路由，激活态与对象二级选中均按 query.view/type 判定
const WORKSPACE_PATH = '/audit/workspace';
const PRIMARY_VIEWS = ['workspace', 'tasks', 'objects', 'reports', 'governance', 'config'] as const;

function currentView(): string {
  const view = String(route.query.view ?? 'workspace');
  return (PRIMARY_VIEWS as readonly string[]).includes(view) ? view : 'workspace';
}

function isEntryActive(entry: AuditPrimaryEntry): boolean {
  if (route.path !== pathnameOf(entry.path)) return false;
  // 智能工作台主入口仅在无 view（或 view=workspace）时高亮，避免与其余 5 个受控视图同时高亮
  if (entry.key === 'workspace') return currentView() === 'workspace';
  const expectedQuery = queryOf(entry.path);
  if (!expectedQuery) return true;
  // 带 query 的入口（view=tasks/objects/...）要求关键 query 一致
  for (const [key, value] of expectedQuery.entries()) {
    if (String(route.query[key] ?? '') !== value) return false;
  }
  return true;
}

function isChildActive(childPath: string): boolean {
  if (route.path !== WORKSPACE_PATH || currentView() !== 'objects') return false;
  const expectedQuery = queryOf(childPath);
  if (!expectedQuery) return false;
  const type = expectedQuery.get('type');
  // 未带 type 时按对象中心默认 tab（risk）处理
  return String(route.query.type ?? 'risk') === (type ?? 'risk');
}

function goEntry(entry: AuditPrimaryEntry): void {
  if (entry.key === 'objects') {
    // 进入对象中心时展开二级；具体 type 由主行 query 决定（默认 risk 视图）
    objectOpen.value = true;
  }
  if (route.fullPath === entry.path) return;
  router.push(entry.path).catch(() => undefined);
}

function goChild(path: string): void {
  if (route.fullPath === path) return;
  router.push(path).catch(() => undefined);
}

/**
 * A-NAV-007：主入口每个仅一个 Tab 停点；对象中心子菜单用方向键可达，
 * 不再在 button 内嵌 role=button/tabindex 的 caret。
 */
function focusFirstChild(parentBtn: HTMLElement): void {
  const sub = parentBtn.nextElementSibling as HTMLElement | null;
  sub?.querySelector<HTMLButtonElement>('button.ws-nav-sub-item')?.focus();
}

function onPrimaryKeydown(event: KeyboardEvent, entry: AuditPrimaryEntry): void {
  if (!entry.children?.length) return;
  const btn = event.currentTarget as HTMLButtonElement;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    event.preventDefault();
    objectOpen.value = true;
    nextTick(() => focusFirstChild(btn));
  } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowUp') && objectOpen.value) {
    event.preventDefault();
    objectOpen.value = false;
  }
}

function onChildKeydown(event: KeyboardEvent): void {
  const item = event.currentTarget as HTMLButtonElement;
  const list = item.parentElement;
  if (!list) return;
  const items = Array.from(list.querySelectorAll<HTMLButtonElement>('button.ws-nav-sub-item'));
  const current = items.indexOf(item);
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    items[(current + 1) % items.length]?.focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    items[(current - 1 + items.length) % items.length]?.focus();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    objectOpen.value = false;
    (list.previousElementSibling as HTMLButtonElement | null)?.focus();
  }
}

function openPalette(): void {
  openCommandPalette();
}

function openTools(): void {
  openAllTools();
}

// 20261228-AUDIT-FALLBACK：显式传统视图（兜底）入口，上下文感知目标，不读写视图偏好
const isTraditionalRoute = computed(() => isTraditionalPath(route.path));

function goTraditionalFallback(): void {
  // 20261228-chenweihua：固定进入传统菜单第一个菜单项（内控工作台），不再落到目录页或停留当前页
  const target = traditionalPathForAiPath(`/audit/${AUDIT_NAV_ALL[0].path}`);
  if (route.path === target) return;
  router.push(target).catch(() => undefined);
}
</script>

<template>
  <aside class="audit-side" :class="{ 'is-collapsed': auditSideCollapsed }" data-testid="audit-side">
    <div class="brand">
      <div class="brand-mark">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>{{ messages.brand.title }}</strong>
        <span>{{ messages.brand.sub }}</span>
      </div>
    </div>

    <!-- 20261227-W5：命令入口（打开全局命令面板）+ 角色视角切换（共享 role 单例） -->
    <div class="nav-tools">
      <button
        type="button"
        class="nav-command"
        data-testid="side-command-trigger"
        :aria-label="messages.sidebar.commandTriggerAria"
        @click="openPalette"
      >
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
        <span class="nav-command__text">{{ messages.sidebar.commandTrigger }}</span>
        <kbd class="nav-command__kbd">Ctrl K</kbd>
      </button>
      <NSelect
        v-model:value="role"
        class="role-select"
        size="small"
        :consistent="true"
        :options="roleOptions"
        :aria-label="messages.nav.roleAria"
      />
    </div>

    <nav class="nav" :aria-label="messages.sidebar.primaryLabel">
      <div class="nav-list">
        <!-- 每个主入口与其二级菜单成组渲染，避免二级菜单漂移到最后一个主入口下方 -->
        <template v-for="entry in primaryEntries" :key="entry.key">
          <a
            :href="entry.path"
            class="nav-item ws-nav-primary"
            :class="{ active: isEntryActive(entry) }"
            data-testid="side-primary"
            :data-key="entry.key"
            :title="messages.sidebar[entry.titleKey]"
            :aria-current="isEntryActive(entry) ? 'page' : undefined"
            :aria-haspopup="entry.children ? 'true' : undefined"
            :aria-expanded="entry.children ? objectOpen : undefined"
            @click.prevent="goEntry(entry)"
            @keydown="onPrimaryKeydown($event, entry)"
          >
            <svg
              class="nav-ico"
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="AUDIT_ICONS[entry.icon] || AUDIT_ICONS.dashboard" />
            </svg>
            <span class="nav-label">{{ messages.sidebar[entry.titleKey] }}</span>
            <!-- A-NAV-007：caret 仅作视觉指示（鼠标仍可点按展开），不再是独立交互/Tab 停点 -->
            <span
              v-if="entry.children"
              class="ws-nav-caret"
              :class="{ open: objectOpen }"
              aria-hidden="true"
              data-testid="side-object-toggle"
              @click.stop="objectOpen = !objectOpen"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </span>
          </a>

          <!-- 对象中心二级切换：紧跟对象中心主入口下方，避免漂移到最后一个主入口下 -->
          <div v-if="entry.key === 'objects' && objectOpen" class="ws-nav-sub" data-testid="side-object-submenu">
            <button
              v-for="child in entry.children ?? []"
              :key="child.key"
              type="button"
              class="nav-item ws-nav-sub-item"
              :class="{ active: isChildActive(child.path) }"
              data-testid="side-object-child"
              :data-key="child.key"
              @click="goChild(child.path)"
              @keydown="onChildKeydown"
            >
              <svg
                class="nav-ico"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path :d="AUDIT_ICONS[child.icon] || AUDIT_ICONS.dashboard" />
              </svg>
              <span class="nav-label">
                {{ messages.sidebar.objectChildren[child.labelKey as keyof typeof messages.sidebar.objectChildren] }}
              </span>
            </button>
          </div>
        </template>

        <!-- 全部 AI 页面：打开 283 项 AI 页面 + 44 条旧地址 AI 原生入口抽屉 -->
        <button
          type="button"
          class="nav-item ws-all-tools"
          data-testid="side-all-tools"
          :title="messages.sidebar.allTools"
          @click="openTools"
        >
          <svg
            class="nav-ico"
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path :d="AUDIT_ICONS.ops" />
          </svg>
          <span class="nav-label">{{ messages.sidebar.allTools }}</span>
        </button>
      </div>

      <!-- 20261228-chenweihua：传统视图（兜底）入口固定在侧栏底部，不随导航列表滚动 -->
      <div class="ws-traditional-fallback">
        <button
          type="button"
          class="ws-traditional-fallback__btn"
          data-testid="side-traditional-fallback"
          data-key="traditional-fallback"
          :data-active="isTraditionalRoute ? 'true' : undefined"
          :aria-label="messages.sidebar.traditionalFallback"
          :title="messages.sidebar.traditionalFallback"
          :aria-current="isTraditionalRoute ? 'page' : undefined"
          @click="goTraditionalFallback"
        >
          <svg
            class="nav-ico"
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path :d="AUDIT_ICONS.tree" />
          </svg>
          <span class="nav-label">传统菜单页面</span>
        </button>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.audit-side {
  position: relative;
  width: 216px;
  flex: 0 0 216px;
  display: flex;
  flex-direction: column;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
  min-height: 0;
}
/* 20261228-chenweihua：收起后侧栏整体隐藏、不占列；展开按钮移入顶栏面包屑左侧 */
.audit-side.is-collapsed {
  display: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: var(--pv-radius);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  flex: 0 0 auto;
}
.brand-text {
  min-width: 0;
}
.brand-text strong {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
  white-space: nowrap;
}
.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  letter-spacing: 0.02em;
  white-space: nowrap;
}
/* 20261227-W5：命令入口 + 角色选择纵向排列 */
.nav-tools {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 10px 8px;
}
.nav-command {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-bg);
  color: var(--pv-muted);
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}
.nav-command:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.nav-command__text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.nav-command__kbd {
  flex: 0 0 auto;
  padding: 1px 5px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 5px;
  font-size: 10px;
  color: var(--pv-muted);
  background: var(--pv-surface);
}
.role-select {
  min-width: 0;
  width: 100%;
}
.role-select :deep(.n-base-selection) {
  --n-height: 28px;
  --n-font-size: 12px;
  --n-border-radius: var(--pv-radius-sm);
  --n-color: var(--pv-bg);
  --n-color-active: var(--pv-bg);
  --n-text-color: var(--pv-text);
  --n-caret-color: var(--pv-primary);
  box-sizing: border-box;
  border: 1px solid var(--pv-border-soft);
  transition: border-color 0.15s ease;
}
.role-select :deep(.n-base-selection--focus),
.role-select :deep(.n-base-selection--active) {
  border-color: var(--pv-primary);
}
.role-select :deep(.n-base-selection-label) {
  padding: 0;
}
.role-select :deep(.n-base-selection-input) {
  padding: 0 20px 0 6px;
}
.role-select :deep(.n-base-suffix) {
  right: 6px;
}
.role-select :deep(.n-base-selection__border),
.role-select :deep(.n-base-selection__state-border) {
  border: 0 !important;
  box-shadow: none !important;
}
.nav {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 8px;
}
.nav-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 13px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.nav-item:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.nav-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.nav-ico {
  flex: 0 0 auto;
  opacity: 0.85;
}
.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ws-nav-caret {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  color: var(--pv-muted);
  cursor: pointer;
}
.ws-nav-caret:hover {
  background: var(--pv-fill);
}
.ws-nav-caret.open svg {
  transform: rotate(180deg);
}
.ws-nav-sub {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin: 1px 0 3px 20px;
  padding-left: 8px;
  border-left: 1px solid var(--pv-border-soft);
}
.ws-nav-sub-item {
  height: 30px;
  font-size: 12.5px;
  padding: 0 10px;
}
.ws-all-tools {
  margin-top: 6px;
  border-top: 1px dashed var(--pv-border-soft);
  border-radius: 0 0 var(--pv-radius-sm) var(--pv-radius-sm);
  padding-top: 4px;
  color: var(--pv-text-2);
}
/* 20261228-AUDIT-FALLBACK：传统视图兜底入口——独立细线分隔 + 低权重样式，
   不使用 .ws-nav-primary / .active 的 primary 软底强高亮，不占主入口名额 */
.ws-traditional-fallback {
  flex: 0 0 auto;
  margin-top: 6px;
  padding: 6px 0 10px;
  border-top: 1px dashed var(--pv-border-soft);
}
.ws-traditional-fallback__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-muted);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.ws-traditional-fallback__btn:hover {
  background: var(--pv-fill);
  color: var(--pv-text-2);
}
/* 激活态刻意克制：仅中性弱底 + 文字加深，不使用 primary 软底/主色 */
.ws-traditional-fallback__btn[data-active='true'] {
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-weight: 500;
}
/* 规范 §2.4：≤900px 侧栏收成 64px 图标列（title 提示保留）；对象二级与工具文字隐藏 */
@media (max-width: 900px) {
  .audit-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand {
    justify-content: center;
    padding: 16px 0;
  }
  .brand-text,
  .nav-tools,
  .nav-label,
  .ws-nav-caret,
  .ws-nav-sub {
    display: none;
  }
  .nav {
    padding: 0 8px 16px;
  }
  .nav-item {
    justify-content: center;
    padding: 0;
  }
  .ws-all-tools {
    border-top: none;
  }
  /* 与 all-tools 一致：64px 图标列仅保留可点图标，隐藏文字与分隔线 */
  .ws-traditional-fallback {
    margin-top: 4px;
    padding: 4px 0 6px;
    border-top: none;
  }
  .ws-traditional-fallback__btn {
    justify-content: center;
    padding: 0;
  }
}
</style>
