<script setup lang="ts">
// 20261229-chenweihua：费控子系统顶栏（面包屑 + 全局检索 + AI 入口 + 主题/明暗 + 演示开关 + 用户头像）。
// 约束：检索/开关只上抛事件，由外壳统一路由与切换；顶栏不承载业务规则。
import { ref } from 'vue';
import { NSwitch } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import AiTechIcon from '@/components/AiTechIcon/index.vue';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

defineProps<{ title: string; demoMode: boolean }>();
const emit = defineEmits<{
  search: [keyword: string];
  toggleDemo: [on: boolean];
  openTheme: [];
  openAi: [];
}>();

const sideCollapsed = useSidebarCollapsed('expense-control');
const themeStore = useThemeStore();
const keyword = ref('');

const icons: Record<string, string> = {
  palette:
    'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42'
};
</script>

<template>
  <header class="ec-top no-print">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="费控管理导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="ec-crumb">
      <span class="ec-crumb-root">费控管理</span>
      <span class="ec-crumb-sep">/</span>
      <span class="ec-crumb-cur">{{ title }}</span>
    </div>
    <div class="ec-top-right">
      <div class="ec-search">
        <svg
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          v-model="keyword"
          aria-label="搜索费用使用单号、申请人、事由"
          placeholder="搜索使用单号 / 申请人 / 事由…"
          @keyup.enter="emit('search', keyword)"
        />
      </div>
      <button class="ec-icon-btn ec-ai-btn" title="AI 智能工作台" aria-label="AI 智能工作台" @click="emit('openAi')">
        <span class="ec-ai-ring" aria-hidden="true" />
        <AiTechIcon :size="18" />
      </button>
      <button class="ec-icon-btn" title="主题设置（与主系统共用）" aria-label="主题设置" @click="emit('openTheme')">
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
          <path :d="icons.palette" />
        </svg>
      </button>
      <button
        class="ec-icon-btn"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
        :aria-label="themeStore.darkMode ? '切换浅色' : '切换深色'"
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
          <path :d="themeStore.darkMode ? icons.sun : icons.moon" />
        </svg>
      </button>
      <div class="ec-demo-switch">
        <span class="ec-ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="emit('toggleDemo', $event)" />
      </div>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
.ec-top {
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  flex: 0 0 52px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 52px;
  padding: 0 16px 0 20px;
  border-bottom: 1px solid var(--ec-border-soft);
  background: var(--ec-surface);
}
.ec-crumb {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin-right: auto;
  overflow: hidden;
  color: var(--ec-muted);
  font-size: 13px;
  white-space: nowrap;
}
.ec-crumb-root,
.ec-crumb-sep {
  flex: 0 0 auto;
}
.ec-crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--ec-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
.ec-top-right {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}
.ec-top-right > * {
  flex: 0 0 auto;
}
.ec-search {
  display: flex;
  flex: 0 1 240px;
  align-items: center;
  gap: 6px;
  min-width: 130px;
  padding: 6px 12px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius);
  background: var(--ec-fill);
  color: var(--ec-muted);
}
.ec-search:focus-within {
  border-color: var(--ec-primary);
}
.ec-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ec-text);
  font-size: 12px;
}
.ec-search input::placeholder {
  color: var(--ec-faint);
}
.ec-icon-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: var(--ec-radius);
  background: transparent;
  color: var(--ec-text-2);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}
.ec-icon-btn:hover {
  background: var(--ec-fill);
  color: var(--ec-text);
}
.ec-icon-btn:focus-visible {
  outline: 2px solid var(--ec-primary);
  outline-offset: 1px;
}
/* 2026-12-29 chenweihua：AI 按钮整体略缩小，与顶栏其他图标按钮更协调 */
.ec-ai-btn {
  width: 28px;
  height: 28px;
  color: var(--ec-primary);
}
.ec-ai-btn svg {
  width: 16px;
  height: 16px;
}
/* 2026-12-29 chenweihua：AI 按钮外圈改为与悬浮助手同款的极光发光旋转弧 */
.ec-ai-ring {
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  pointer-events: none;
  background: conic-gradient(
    from 0deg,
    rgba(0, 229, 255, 0),
    #00e5ff 16%,
    #7b6bff 40%,
    #00f0ff 64%,
    #6d5efc 82%,
    rgba(0, 229, 255, 0)
  );
  /* 径向遮罩挖空中心，只保留外圈发光弧段 */
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  filter: drop-shadow(0 0 6px rgba(0, 229, 255, 0.68));
  animation: ec-ai-spin 3.6s linear infinite;
}
.ec-ai-btn:hover .ec-ai-ring {
  animation-duration: 1.6s;
}
@keyframes ec-ai-spin {
  to {
    transform: rotate(360deg);
  }
}
.ec-demo-switch {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ec-ds-label {
  color: var(--ec-muted);
  font-size: 12px;
  white-space: nowrap;
}
</style>
