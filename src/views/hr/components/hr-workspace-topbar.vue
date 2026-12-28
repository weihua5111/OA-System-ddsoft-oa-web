<script setup lang="ts">
// 20261119-chenweihua：人事工作台顶栏（镜像 PvPartnerTopbar 样式：面包屑+全局搜索+主题/明暗+演示开关+DEV标识+视角+用户头像）。
// 依赖：theme store（明暗）、app store（主题抽屉开关）、主系统 UserAvatar、demo/mode、demo/source。被依赖：workspace.vue。
// 约束：搜索只上抛事件由工作台做页面跳转；演示开关/视角/明暗在本组件内闭环。主题抽屉由 layout.base 全局挂载
// （standalone 分支已渲染 ThemeDrawer），本顶栏只置 appStore.themeDrawerVisible，不自带抽屉避免重复挂载。
// 嵌入态下 hr-page 自带的开关/角色由 provide(hrEmbedded) 隐藏，避免与本顶栏重复。
import { ref } from 'vue';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';
import { demoMode, demoRole, setDemoMode, setDemoRole } from '../demo/mode';
import { reloadHrData } from '../demo/source';

defineProps<{ title: string }>();

const emit = defineEmits<{ search: [keyword: string] }>();

defineOptions({ name: 'HrWorkspaceTopbar' });
/** 20261228-chenweihua：与 workspace.vue 内置侧栏共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('hr-workspace');
const themeStore = useThemeStore();
const appStore = useAppStore();
const keyword = ref('');

const roleOptions = [
  { label: 'HR 管理员', value: 'hrAdmin' },
  { label: '部门负责人', value: 'deptManager' },
  { label: '普通员工', value: 'employee' }
];

async function onToggleDemo(v: boolean): Promise<void> {
  setDemoMode(v);
  await reloadHrData();
}
function openTheme(): void {
  appStore.themeDrawerVisible = true;
}

const icons: Record<string, string> = {
  palette:
    'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42'
};
</script>

<template>
  <header class="hr-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="人事管理导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">人事管理</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>
    <div class="top-right">
      <div class="search">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          v-model="keyword"
          aria-label="搜索员工姓名或工号"
          placeholder="搜索员工姓名 / 工号…"
          @keyup.enter="emit('search', keyword)"
        />
      </div>
      <button class="icon-btn" title="主题设置（与主系统共用）" @click="openTheme">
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
      <div class="demo-switch">
        <span class="ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="onToggleDemo" />
      </div>
      <div v-if="demoMode" class="role-box" title="演示视角（验收权限矩阵用，后台态以真实登录态为准）">
        <span class="role-label">视角</span>
        <NSelect
          :value="demoRole"
          :options="roleOptions"
          size="small"
          class="role-select"
          @update:value="(v: any) => setDemoRole(v)"
        />
      </div>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
.hr-top {
  height: 52px;
  flex: 0 0 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px 0 20px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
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
  color: var(--pv-muted);
  white-space: nowrap;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.crumb-sep {
  color: var(--pv-muted);
}
.top-right {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}
/* 右上角控件一律不收缩，只允许搜索框让位，保证顶栏永远单行（同 PvPartnerTopbar） */
.top-right > * {
  flex: 0 0 auto;
}
.search {
  display: flex;
  flex: 0 1 240px;
  align-items: center;
  gap: 6px;
  min-width: 140px;
  padding: 6px 12px;
  color: var(--pv-muted);
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.search:focus-within {
  border-color: var(--pv-primary);
  box-shadow: 0 0 0 3px var(--pv-primary-soft);
}
.search input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  font-size: 13px;
  background: transparent;
  color: var(--pv-text);
}
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-border-soft);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
}
.icon-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.demo-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.ds-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.role-box {
  display: flex;
  align-items: center;
  gap: 6px;
}
.role-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.role-select {
  width: 130px;
}
/* 宽度收紧时按「先文字、后控件」的顺序让位，保证顶栏永远单行 */
@media (max-width: 1200px) {
  .search {
    flex-basis: 180px;
  }
}
@media (max-width: 1100px) {
  .ds-label,
  .role-label {
    display: none;
  }
  .demo-switch {
    padding: 4px 8px;
  }
}
@media (max-width: 980px) {
  .role-box {
    display: none;
  }
  .search {
    flex-basis: 150px;
    min-width: 110px;
  }
}
</style>
