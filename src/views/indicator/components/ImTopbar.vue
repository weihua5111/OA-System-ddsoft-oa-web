<script setup lang="ts">
// 20261119-chenweihua：指标监测外壳通用顶栏（面包屑 + 模块通用工具条 + 主题设置/明暗切换 + 用户头像），
// 样式对齐 PvPartnerTopbar。通用工具条 ImToolbar 由 ImPage 页内上移到此处，全模块只渲染一份、切页不重建。
// 依赖：ImToolbar、theme store（明暗切换）、主系统 UserAvatar。被依赖：indicator-shell.vue。
// 约束：主题设置只上抛事件，由外壳打开主系统 ThemeDrawer；数据源/视角等状态仍归 ImToolbar 与模块 store。
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';
import ImToolbar from './ImToolbar.vue';

defineProps<{ title: string }>();
const emit = defineEmits<{ openTheme: [] }>();

/** 20261228-chenweihua：与 ImSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('indicator');

const themeStore = useThemeStore();

const icons: Record<string, string> = {
  palette:
    'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42'
};
</script>

<template>
  <header class="im-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="指标监测导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">指标监测</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>
    <div class="top-right">
      <ImToolbar />
      <button class="icon-btn" title="主题设置（与主系统共用）" @click="emit('openTheme')">
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="icons.palette" />
        </svg>
      </button>
      <button
        class="icon-btn"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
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
        >
          <path :d="themeStore.darkMode ? icons.sun : icons.moon" />
        </svg>
      </button>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
/* 20261119-chenweihua：工具条控件比 partner 顶栏多（搜索/演示开关/视角/刷新等），
   窄屏允许换行撑高，不硬压单行导致控件溢出 */
.im-top {
  min-height: 52px;
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 8px 16px 8px 20px;
  background: var(--im-surface);
  border-bottom: 1px solid var(--im-border-soft);
  position: sticky;
  top: 0;
  z-index: 4;
}
.crumb {
  display: flex;
  flex: 0 1 auto;
  /* 20261228-chenweihua：顶栏新增左侧收起按钮后，面包屑用 auto 间距把右侧操作区推到最右 */
  margin-right: auto;
  gap: 6px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--im-muted);
  white-space: nowrap;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--im-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.top-right {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--im-radius);
  border: 1px solid var(--im-border-soft);
  background: var(--im-fill);
  color: var(--im-text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
}
.icon-btn:hover {
  color: var(--im-primary);
  border-color: var(--im-primary);
  background: var(--im-primary-soft);
}
</style>
