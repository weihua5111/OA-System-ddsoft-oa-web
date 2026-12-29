<script setup lang="ts">
/**
 * 20261228-AUDIT-100：全部 AI 页面目录抽屉（283 条 AI 路由页 + 44 条旧地址 AI 原生入口）。
 * - 数据源完全来自 nav.ts 旧导出 AUDIT_NAV_ALL（283 项，仅带 group/path/title，无 category）
 *   与 AUDIT_LEGACY_REDIRECTS（44 条旧链接），不改动旧数据；
 * - 按旧 7 大类 / 分组折叠展示，支持搜索；点击跳转并关闭；
 * - role=dialog / aria-modal / Esc 关闭 / 遮罩点击关闭；
 * - 挂载于 audit-shell，主侧栏与工作台侧栏共用 tools-bus 开关。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AUDIT_CATEGORIES, AUDIT_LEGACY_REDIRECTS, AUDIT_NAV_ALL, type AuditNavItem } from '../nav';
import { useAuditI18n } from '../locales';
import { allToolsOpen, closeAllTools } from '../workspace/tools-bus';
import { rememberTraditionalRoute } from '../workspace/sessions';
import { traditionalTargetForCurrentRoute } from '../traditional/fallback';
import WsIcon from '../workspace/WsIcon.vue';

const router = useRouter();
const route = useRoute();
const { messages, locale, tNav, tGroup, tCategory } = useAuditI18n();

function externalSuffix(): string {
  return locale.value === 'en-US' ? ' (external)' : '（外部）';
}

const keyword = ref('');
const searchInput = ref<HTMLInputElement | null>(null);

type FlatTool = AuditNavItem;

interface ToolGroup {
  group: string;
  items: FlatTool[];
}

interface ToolCategory {
  key: string;
  title: string;
  groups: ToolGroup[];
}

function toolKey(item: AuditNavItem): string {
  return `${item.group}/${item.path}`;
}

const allTools = computed<FlatTool[]>(() => AUDIT_NAV_ALL);

const filteredTools = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return allTools.value;
  return allTools.value.filter(item => {
    // tNav 签名为单参 AuditNavItem（zh 分支返回 item.title），禁止传 (path, title)
    const title = (tNav(item) ?? item.title ?? '').toLowerCase();
    const group = (tGroup(item.group) ?? item.group ?? '').toLowerCase();
    const path = (item.path ?? '').toLowerCase();
    return title.includes(kw) || path.includes(kw) || group.includes(kw);
  });
});

/**
 * 按 7 大类 → 24 高频分组聚合（AUDIT_CATEGORIES 结构为 { key,title,groups[] }，
 * 导航项只带 group 不带 category，因此以 cat.groups 归属）；
 * 未被 24 分组覆盖的低频工具归入末尾“更多低频工具”，保证 283 项全部可达。
 */
const groupedTools = computed<ToolCategory[]>(() => {
  const result: ToolCategory[] = [];
  const usedKeys = new Set<string>();
  const visible = filteredTools.value;

  for (const cat of AUDIT_CATEGORIES) {
    const groups: ToolGroup[] = [];
    for (const groupName of cat.groups) {
      const items = visible.filter(item => item.group === groupName);
      if (items.length > 0) {
        groups.push({ group: groupName, items });
        items.forEach(item => usedKeys.add(toolKey(item)));
      }
    }
    if (groups.length > 0) result.push({ key: cat.key, title: cat.title, groups });
  }

  const leftover = visible.filter(item => !usedKeys.has(toolKey(item)));
  if (leftover.length > 0) {
    const groupMap = new Map<string, FlatTool[]>();
    for (const item of leftover) {
      const list = groupMap.get(item.group) ?? [];
      list.push(item);
      groupMap.set(item.group, list);
    }
    result.push({
      key: '__more_low_frequency__',
      title: messages.value.sidebar.allToolsMore,
      groups: Array.from(groupMap.entries()).map(([group, items]) => ({ group, items }))
    });
  }
  return result;
});

const filteredRedirects = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  const entries = Object.entries(AUDIT_LEGACY_REDIRECTS);
  if (!kw) return entries;
  // AUDIT_LEGACY_REDIRECTS 值为 AuditLegacyRedirect 对象 { to, tab?, external? }，不是字符串
  return entries.filter(([from, legacy]) => {
    const fromText = (from ?? '').toLowerCase();
    const target = (legacy?.to ?? '').toLowerCase();
    const tab = (legacy?.tab ?? '').toLowerCase();
    return fromText.includes(kw) || target.includes(kw) || tab.includes(kw);
  });
});

watch(allToolsOpen, async open => {
  if (open) {
    keyword.value = '';
    await nextTick();
    searchInput.value?.focus();
  }
});

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && allToolsOpen.value) {
    event.stopPropagation();
    closeAllTools();
  }
}

function go(path: string) {
  const target = path.startsWith('/audit/') ? path : `/audit/${path}`;
  rememberTraditionalRoute(target);
  closeAllTools();
  router.push(target).catch(() => undefined);
}

function goRedirect(from: string) {
  // 走 /audit/<旧 key>，由 audit-shell 的旧地址 watcher 统一 replace 到内部 AI 原生入口
  go(from);
}

/**
 * 20261228-AUDIT-FALLBACK：抽屉底部独立的传统视图兜底入口。
 * 不混入 283 个 AI 页面列表；先关抽屉再按当前路由上下文跳转显式 /audit/traditional/**。
 */
function goTraditionalFallback() {
  const target = traditionalTargetForCurrentRoute(route.path);
  closeAllTools();
  if (route.path !== target) router.push(target).catch(() => undefined);
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="allToolsOpen"
      class="all-tools-drawer"
      data-testid="all-tools-drawer"
      role="dialog"
      aria-modal="true"
      :aria-label="messages.sidebar.allToolsTitle"
      @keydown="onKeydown"
    >
      <div class="all-tools-drawer__mask" @click="closeAllTools" />
      <section class="all-tools-drawer__panel" tabindex="-1">
        <header class="all-tools-drawer__head">
          <div class="all-tools-drawer__title">
            <WsIcon name="menu" :size="17" />
            <h2>{{ messages.sidebar.allToolsTitle }}</h2>
          </div>
          <button
            type="button"
            class="all-tools-drawer__close"
            data-testid="all-tools-close"
            :aria-label="messages.sidebar.close"
            @click="closeAllTools"
          >
            ×
          </button>
        </header>

        <div class="all-tools-drawer__search">
          <WsIcon name="search" :size="15" />
          <input
            ref="searchInput"
            v-model="keyword"
            type="search"
            class="all-tools-drawer__input"
            :placeholder="messages.sidebar.allToolsSearch"
            :aria-label="messages.sidebar.allToolsSearch"
            data-testid="all-tools-search"
          />
        </div>

        <div class="all-tools-drawer__body">
          <p v-if="groupedTools.length === 0 && filteredRedirects.length === 0" class="all-tools-drawer__empty">
            {{ messages.sidebar.allToolsEmpty }}
          </p>

          <section v-for="cat in groupedTools" :key="cat.key" class="at-cat">
            <h3 class="at-cat__title">{{ tCategory(cat.title) }}</h3>
            <div v-for="g in cat.groups" :key="g.group" class="at-group">
              <!-- 20261228-chenweihua：分组名与所属大类同名（如 工作台/工作台）时不重复渲染标题 -->
              <h4 v-if="g.group !== cat.title" class="at-group__title">{{ tGroup(g.group) }}</h4>
              <ul class="at-group__list">
                <li v-for="item in g.items" :key="`${item.group}/${item.path}`">
                  <button type="button" class="at-item" :data-path="item.path" @click="go(item.path)">
                    <WsIcon :name="item.icon || 'menu'" :size="14" />
                    <span class="at-item__label">{{ tNav(item) || item.title || item.path }}</span>
                    <span class="at-item__path">{{ item.path }}</span>
                  </button>
                </li>
              </ul>
            </div>
          </section>

          <section v-if="filteredRedirects.length" class="at-redirects">
            <h3 class="at-cat__title">{{ messages.sidebar.allToolsLegacy }}</h3>
            <ul class="at-group__list">
              <li v-for="[from, legacy] in filteredRedirects" :key="`redir-${from}`">
                <button type="button" class="at-item at-item--redirect" @click="goRedirect(from)">
                  <WsIcon name="refresh" :size="14" />
                  <span class="at-item__label">{{ from }}</span>
                  <span class="at-item__path">
                    → {{ legacy?.to ?? '' }}{{ legacy?.external ? externalSuffix() : '' }}
                  </span>
                </button>
              </li>
            </ul>
          </section>

          <!-- 20261228-AUDIT-FALLBACK：独立低权重兜底区块，不混入 283 个 AI 页面列表 -->
          <section class="at-fallback" data-testid="all-tools-traditional-block">
            <div class="at-fallback__divider" aria-hidden="true"></div>
            <button
              type="button"
              class="at-fallback__btn"
              data-testid="all-tools-traditional-fallback"
              @click="goTraditionalFallback"
            >
              <WsIcon name="menu" :size="14" />
              <span class="at-fallback__label">{{ messages.sidebar.traditionalFallback }}</span>
            </button>
            <p class="at-fallback__hint">{{ messages.sidebar.traditionalFallbackHint }}</p>
          </section>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.all-tools-drawer {
  position: fixed;
  inset: 0;
  z-index: 1400;
  /* 20261228-chenweihua：抽屉 Teleport 到 body，脱离 .audit-app 的令牌作用域，
     这里自建同源令牌（直接取全局主题变量），暗色主题下面板底色/文字/边框才能随主题切换。 */
  --pv-primary: rgb(var(--primary-color));
  --pv-warning: rgb(var(--warning-color));
  --pv-surface: rgb(var(--container-bg-color));
  --pv-bg: rgb(var(--base-text-color) / 0.045);
  --pv-hover: rgb(var(--base-text-color) / 0.08);
  --pv-text: rgb(var(--base-text-color));
  --pv-text-secondary: rgb(var(--base-text-color) / 0.62);
  --pv-border: rgb(var(--base-text-color) / 0.12);
}
.all-tools-drawer__mask {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.42);
}
.all-tools-drawer__panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(560px, 94vw);
  display: flex;
  flex-direction: column;
  background: var(--pv-surface, #fff);
  border-left: 1px solid var(--pv-border, #e3e8f0);
  box-shadow: -12px 0 32px rgba(15, 23, 42, 0.18);
  animation: at-slide-in 0.18s ease;
}
@keyframes at-slide-in {
  from {
    transform: translateX(24px);
    opacity: 0.4;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}
.all-tools-drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 10px;
}
.all-tools-drawer__title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--pv-text, #1f2937);
}
.all-tools-drawer__title h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}
.all-tools-drawer__close {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--pv-text-secondary, #64748b);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.all-tools-drawer__close:hover {
  background: var(--pv-hover, #f1f5f9);
  color: var(--pv-text, #1f2937);
}
.all-tools-drawer__search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 16px 10px;
  padding: 0 10px;
  height: 36px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 9px;
  background: var(--pv-bg, #f8fafc);
  color: var(--pv-text-secondary, #64748b);
}
.all-tools-drawer__input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--pv-text, #1f2937);
}
.all-tools-drawer__body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 16px 24px;
}
.all-tools-drawer__empty {
  padding: 32px 0;
  text-align: center;
  font-size: 13px;
  color: var(--pv-text-secondary, #94a3b8);
}
.at-cat {
  margin-top: 12px;
}
.at-cat__title {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--pv-primary, #2563eb);
}
.at-group {
  margin-bottom: 8px;
}
.at-group__title {
  margin: 8px 0 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-secondary, #64748b);
}
.at-group__list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.at-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--pv-text, #1f2937);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.at-item:hover {
  background: var(--pv-hover, #f1f5f9);
}
.at-item__label {
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.at-item__path {
  margin-left: auto;
  flex: 0 0 auto;
  max-width: 46%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--pv-text-secondary, #94a3b8);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.at-item--redirect .at-item__path {
  color: var(--pv-warning, #d97706);
}
/* 20261228-AUDIT-FALLBACK：抽屉底部独立低权重兜底区块 */
.at-fallback {
  margin-top: 14px;
  padding-top: 10px;
}
.at-fallback__divider {
  height: 1px;
  margin-bottom: 10px;
  border-top: 1px dashed var(--pv-border, #e3e8f0);
}
.at-fallback__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--pv-text-secondary, #64748b);
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.at-fallback__btn:hover {
  background: var(--pv-hover, #f1f5f9);
  color: var(--pv-text, #1f2937);
}
.at-fallback__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.at-fallback__hint {
  margin: 4px 9px 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--pv-text-secondary, #94a3b8);
}
@media (max-width: 767px) {
  .all-tools-drawer__panel {
    width: 100vw;
  }
}
</style>
