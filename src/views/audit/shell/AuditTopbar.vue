<script setup lang="ts">
// 20261225-chenweihua：内控审计子系统顶栏（面包屑 + 演示数据一键开关 + 主题/明暗图标钮 + 用户头像）。
// 结构对齐 CrmTopbar；只上抛事件，不在顶栏内直接改数据源，保证「一键切换」只走外壳一个入口。
// 20261226-chenweihua：移除数据源徽标（演示模式/后台接口已连接），数据源状态由左下方告警条与演示开关体现。
import { computed } from 'vue';
import { useRoute } from 'vue-router';
// 20261228-chenweihua：演示数据开关隐藏期间暂不引入，恢复时放开
// import { NSwitch, NTooltip } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import { useAuditI18n } from '../locales';
import { isTraditionalPath } from '../traditional/fallback';
import { useTraditionalView } from '../workspace/useTraditionalView';
import SidebarCollapseToggle from '../workspace/AuditCollapseToggle.vue';
import { auditSideCollapsed, toggleAuditSidebar } from './sidebar-bus';

defineProps<{
  title: string;
  demoMode: boolean;
  /** 20261228-chenweihua：传统目录页不显示「传统页面目录」按钮 */
  showTraditionalDirectory?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggleDemo', on: boolean): void;
  (e: 'openTheme'): void;
  // 20261228-chenweihua：传统视图返回 AI 原生 / 打开传统页面目录
  (e: 'backAi'): void;
  (e: 'openTraditionalDirectory'): void;
}>();

const themeStore = useThemeStore();
const route = useRoute();
const { messages, locale, toggleLocale } = useAuditI18n();
// 20261228-AUDIT-FALLBACK：传统路径使用独立传统菜单侧栏，AI 侧栏收起钮与 AI 工作台切换入口均不展示
const isTraditionalRoute = computed(() => isTraditionalPath(route.path));
// 20261228-chenweihua：侧栏收起/展开按钮（内嵌于顶栏，位于面包屑左侧，不单独占列）
const collapseLabel = computed(() => (locale.value === 'en-US' ? 'Internal audit navigation' : '内控审计导航'));
// 20261228-AUDIT-100：顶栏「智能工作台 ↔ 全部 AI 页面 / 返回工作台」文字链接（不使用 .icon-btn，避免 nth(1) 暗色切换定位回归）
const { isWorkspaceRoute, goTraditional, goWorkspace } = useTraditionalView();
const viewSwitchLabel = computed(() =>
  isWorkspaceRoute() ? messages.value.topbar.viewTraditional : messages.value.topbar.viewWorkspace
);
function onToggleView() {
  if (isWorkspaceRoute()) goTraditional();
  else goWorkspace();
}
</script>

<template>
  <header class="audit-top">
    <!-- 20261228-chenweihua：侧栏收起/展开按钮置于面包屑左侧，与顶栏内容同一行，不单独占列 -->
    <SidebarCollapseToggle
      v-if="!isTraditionalRoute"
      inline
      :collapsed="auditSideCollapsed"
      :label="collapseLabel"
      @toggle="toggleAuditSidebar"
    />
    <div class="crumb">
      <span class="crumb-root">{{ messages.topbar.crumbRoot }}</span>
      <span class="crumb-sep" aria-hidden="true">/</span>
      <span class="crumb-cur" aria-current="page">{{ title }}</span>
    </div>

    <!-- 20261228-AUDIT-FALLBACK：传统视图轻量提示条（顶部常显「当前为传统视图（兜底）」+ 返回 AI 原生 + 目录入口） -->
    <span
      v-if="isTraditionalRoute"
      class="traditional-actions"
      data-testid="traditional-fallback-banner"
      role="status"
    >
      <span class="traditional-fallback-label" data-testid="traditional-fallback-label">
        {{ messages.workspace.traditional.fallbackCurrentTitle }}
      </span>
      <button
        type="button"
        class="tfb-btn tfb-btn--primary"
        data-testid="traditional-back-ai"
        @click="emit('backAi')"
      >
        {{ messages.workspace.traditional.backAi }}
      </button>
      <button
        v-if="showTraditionalDirectory"
        type="button"
        class="tfb-btn"
        data-testid="traditional-directory-link"
        @click="emit('openTraditionalDirectory')"
      >
        {{ messages.workspace.traditional.directoryLink }}
      </button>
    </span>

    <div class="actions">
      <!-- 20261228-chenweihua：演示数据开关暂时不显示，保留结构以便后续恢复
      <NTooltip trigger="hover" placement="bottom">
        <template #trigger>
          <div class="switch-wrap">
            <span class="switch-label">{{ messages.topbar.demoLabel }}</span>
            <NSwitch :value="demoMode" size="small" @update:value="(v: boolean) => emit('toggleDemo', v)" />
          </div>
        </template>
        {{ messages.topbar.demoTip }}
      </NTooltip>
      -->

      <!--
 注意：前两个 .icon-btn 的顺序被 docs/ai-native/evidence/AUDIT-DEPTH/tools/verify-page.mjs
           以 nth(1) 依赖（暗色切换），新增控件不得使用 .icon-btn class 或插到它们之前。 
-->
      <button
        type="button"
        class="icon-btn"
        :title="messages.topbar.themeSettings"
        :aria-label="messages.topbar.themeSettings"
        @click="emit('openTheme')"
      >
        <svg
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
          <path
            d="M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
          />
        </svg>
      </button>
      <button
        type="button"
        class="icon-btn"
        :title="themeStore.darkMode ? messages.topbar.themeLight : messages.topbar.themeDark"
        :aria-label="themeStore.darkMode ? messages.topbar.themeLight : messages.topbar.themeDark"
        @click="themeStore.toggleThemeScheme()"
      >
        <svg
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
          <path
            v-if="themeStore.darkMode"
            d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
          />
          <path v-else d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
        </svg>
      </button>

      <!-- 语言切换：置于既有两个图标按钮之后，使用独立 .lang-btn 类，不影响 .icon-btn nth 语义 -->
      <button
        type="button"
        class="lang-btn"
        :title="messages.topbar.langAria"
        :aria-label="messages.topbar.langAria"
        @click="toggleLocale"
      >
        <span class="lang-text">{{ messages.topbar.langSwitch }}</span>
      </button>

      <!-- 20261228-AUDIT-100：工作台 ↔ 全部 AI 页面 / 返回工作台文字链接（放最后，禁用 .icon-btn 类） -->
      <!-- A-NAV-005：≤767px 收敛为图标按钮但保持可达，不再整体 display:none -->
      <button
        v-if="!isTraditionalRoute"
        type="button"
        class="top-link"
        data-testid="top-view-switch"
        :title="viewSwitchLabel"
        :aria-label="viewSwitchLabel"
        @click="onToggleView"
      >
        <svg
          v-if="isWorkspaceRoute()"
          class="top-link__ico"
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
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
        <svg
          v-else
          class="top-link__ico"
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
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </svg>
        <span class="top-link__text">{{ viewSwitchLabel }}</span>
      </button>

      <div class="avatar">
        <UserAvatar />
      </div>
    </div>
  </header>
</template>

<style scoped>
.audit-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 52px;
  padding: 0 16px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
}
/* 收起按钮与面包屑间距收紧：顶栏 gap 16px 抵消 6px，视觉上贴近面包屑左侧 */
.audit-top > :deep(.side-collapse-toggle) {
  margin-right: -6px;
}
.crumb {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  white-space: nowrap;
}
/* 20261228-AUDIT-FALLBACK：传统视图顶部轻量提示条，位于顶栏操作区左侧 */
.traditional-actions {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  height: 28px;
  padding: 0 8px 0 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 6px;
  background: var(--pv-primary-softer);
  white-space: nowrap;
}
.traditional-fallback-label {
  color: var(--pv-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}
.tfb-btn {
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease;
}
.tfb-btn:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.tfb-btn--primary {
  border-color: color-mix(in srgb, var(--pv-primary) 45%, var(--pv-border));
  background: var(--pv-primary-softer);
  color: var(--pv-primary);
}
.tfb-btn--primary:hover {
  background: var(--pv-primary-soft);
}
.switch-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  padding: 0 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.switch-label {
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}
.icon-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
/* 语言切换：文字型小按钮，视觉与 .icon-btn 对齐但不使用其 class，避免影响验收脚本 nth(1) 选择器 */
.lang-btn {
  flex: 0 0 auto;
  height: 32px;
  min-width: 38px;
  padding: 0 10px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}
.lang-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
/* 20261228-AUDIT-100：工作台 ↔ 全部 AI 页面文字链接（非 .icon-btn，不影响既有 nth(1) 定位） */
/* 20261228-chenweihua：补齐 inline-flex 使图标与文字垂直居中同排，且文字强制单行不换行 */
.top-link {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  flex-wrap: nowrap;
  cursor: pointer;
  transition:
    filter 0.15s ease,
    background-color 0.15s ease;
}
.top-link__ico {
  flex: 0 0 auto;
}
.top-link__text {
  white-space: nowrap;
}
.top-link:hover {
  filter: brightness(0.97);
}
.avatar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  margin-left: 4px;
}
/* 规范 §2.4：≤1100 顶栏隐藏「演示数据」文字标签（保留开关） */
@media (max-width: 1100px) {
  .switch-label {
    display: none;
  }
  .switch-wrap {
    padding: 0 6px;
  }
  .top-link {
    padding: 0 8px;
    font-size: 11.5px;
  }
}
@media (max-width: 767px) {
  /* A-NAV-005：返回智能工作台入口在窄屏保留为 30×30 图标钮，禁止隐藏 */
  .top-link {
    width: 30px;
    height: 30px;
    padding: 0;
    justify-content: center;
    gap: 0;
  }
  .top-link__text {
    display: none;
  }
}
@media (max-width: 480px) {
  /* 极窄屏隐藏头像，避免顶栏操作区溢出裁切（用户菜单仍可由其他入口到达） */
  .audit-top .avatar {
    display: none;
  }
}
</style>
