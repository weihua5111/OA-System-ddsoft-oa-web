<script setup lang="ts">
// 会议中心外壳顶栏（面包屑 + 全局搜索 + 明暗切换 + 演示开关/环境标识 + 用户头像）。
// 依赖：theme store、主系统 UserAvatar。被依赖：meeting-center-shell.vue。
// 约束：搜索与演示开关只上抛事件，路由跳转与数据源切换由外壳统一发起；主题走系统 store。
import { ref } from 'vue';
import { NInput } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

defineProps<{ title: string; demoMode: boolean }>();
const emit = defineEmits<{
  search: [keyword: string];
  toggleDemo: [on: boolean];
}>();
/** 20261228-chenweihua：与 McSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('meeting-center');
const themeStore = useThemeStore();
const keyword = ref('');

const moon = 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79';
const sun =
  'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42';

/**
 * 顶栏明暗按钮：按当前实际外观直接切到反色，不走 store 的 light→dark→auto 三态循环
 * （auto 且系统为浅色时点一次会落到 light，视觉无变化，看起来像要点两次）。
 */
function toggleDark(): void {
  themeStore.setThemeScheme(themeStore.darkMode ? 'light' : 'dark');
}
</script>

<template>
  <header class="mc-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="会议中心导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">会议中心</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>
    <div class="top-right">
      <div class="search">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="搜索会议标题 / 编号…"
          clearable
          @keyup.enter="emit('search', keyword)"
        >
          <template #prefix>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </template>
        </NInput>
      </div>
      <button class="icon-btn" :title="themeStore.darkMode ? '切换浅色' : '切换深色'" @click="toggleDark">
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
          <path :d="themeStore.darkMode ? sun : moon" />
        </svg>
      </button>
      <div class="demo-switch">
        <span class="ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="emit('toggleDemo', $event)" />
      </div>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
.mc-top {
  height: 52px;
  flex: 0 0 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px 0 20px;
  background: var(--mc-surface);
  border: 1px solid var(--mc-border-soft);
  border-radius: var(--mc-radius);
  position: sticky;
  top: 0;
  z-index: 4;
}
.crumb {
  display: flex;
  flex: 0 1 auto;
  /* 20261228-chenweihua：顶栏左侧新增收起按钮后，面包屑用 auto 间距把右侧操作区推到最右 */
  margin-right: auto;
  gap: 6px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--mc-muted);
  white-space: nowrap;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--mc-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.crumb-sep {
  color: var(--mc-faint);
}
.top-right {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}
.top-right > * {
  flex: 0 0 auto;
}
.search {
  display: flex;
  flex: 0 1 240px;
  min-width: 0;
}
.search :deep(.n-input__prefix) {
  color: var(--mc-faint);
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--mc-border);
  border-radius: 6px;
  background: transparent;
  color: var(--mc-muted);
  cursor: pointer;
}
.icon-btn:hover {
  color: var(--mc-primary);
  border-color: var(--mc-primary);
}
.demo-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border: 1px solid var(--mc-border);
  border-radius: 6px;
  background: transparent;
}
.ds-label {
  font-size: 12px;
  color: var(--mc-muted);
  white-space: nowrap;
}
/* 窄屏先压搜索框，再隐文字与标识，保证顶栏永远单行 */
@media (max-width: 1200px) {
  .search {
    flex-basis: 180px;
  }
}
@media (max-width: 1100px) {
  .ds-label {
    display: none;
  }
  .demo-switch {
    padding: 4px 6px;
  }
}
@media (max-width: 980px) {
  .search {
    flex-basis: 150px;
    min-width: 110px;
  }
}
</style>
