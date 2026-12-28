<script setup lang="ts">
// 20261115-chenweihua：考试外壳顶栏（页面标题 + 演示开关 + 角色切换 + 主题入口 + 登录用户）。
// 依赖：demo/mode、demo/store、types/api/exam、auth store。被依赖：exam-shell。
// 约束：开关与角色只上抛事件，由外壳统一发起数据切换；明暗/主题走主系统 app store。
import { computed } from 'vue';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useAuthStore } from '@/store/modules/auth';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import defaultMaleAvatar from '@/assets/imgs/im-avatar-male.svg';
import { EXAM_ROLE_LABEL, type ExamRole } from '@/types/api/exam';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

const props = defineProps<{ title: string; demoMode: boolean; role: ExamRole }>();
const emit = defineEmits<{ toggleDemo: [on: boolean]; changeRole: [role: ExamRole] }>();

/** 20261228-chenweihua：与 ExSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('exam');

const appStore = useAppStore();
const themeStore = useThemeStore();
const authStore = useAuthStore();
const roleOptions = computed(() =>
  (Object.keys(EXAM_ROLE_LABEL) as ExamRole[]).map(r => ({ label: EXAM_ROLE_LABEL[r], value: r }))
);
const dark = computed(() => themeStore.darkMode);
// 20261116-chenweihua：顶栏右侧展示当前登录用户（头像 + 昵称），未登录时昵称留空
const userName = computed(() => authStore.userInfo.user?.nickName || '');
const userAvatar = computed(() => (authStore.userInfo.user?.avatar as string) || defaultMaleAvatar);

function toggleDark(): void {
  themeStore.toggleThemeScheme();
}
</script>

<template>
  <header class="ex-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="考试管理导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">{{ title }}</div>
    <div class="top-right">
      <label class="demo-switch">
        <NSwitch :value="demoMode" size="small" @update:value="(v: boolean) => emit('toggleDemo', v)" />
        <span class="demo-text">演示数据</span>
      </label>
      <NSelect
        :value="props.role"
        :options="roleOptions"
        size="small"
        class="role-select"
        @update:value="(v: ExamRole) => emit('changeRole', v)"
      />
      <NButton size="small" quaternary @click="toggleDark">
        <template #icon>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <path
              v-if="dark"
              d="M12 3v1M12 20v1M4.2 4.2l.7.7M19.1 19.1l.7.7M3 12h1M20 12h1M4.2 19.8l.7-.7M19.1 4.9l.7-.7M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z"
            />
            <path v-else d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </template>
      </NButton>
      <NButton size="small" quaternary @click="appStore.themeDrawerVisible = true">
        <template #icon>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path
              d="M12 2a10 10 0 0 1 10 10c0 1.1-.9 2-2 2h-2a2 2 0 0 0-2 2v2c0 1.1-.9 2-2 2a10 10 0 0 1-10-10A10 10 0 0 1 12 2z"
            />
          </svg>
        </template>
      </NButton>
      <!-- 20261116-chenweihua：登录用户信息（头像 + 昵称），与主项目顶栏同款排版 -->
      <div class="user-chip">
        <NAvatar :size="30" round :src="userAvatar" />
        <span class="user-name">{{ userName }}</span>
      </div>
    </div>
  </header>
</template>

<style scoped>
.ex-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
}
.crumb {
  flex: 0 0 auto;
  /* 20261228-chenweihua：顶栏新增左侧收起按钮后，面包屑用 auto 间距把右侧操作区推到最右 */
  margin-right: auto;
  font-size: 14px;
  font-weight: 600;
  color: var(--ex-text);
  white-space: nowrap;
}
.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.demo-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.demo-text {
  font-size: 12px;
  color: var(--ex-text-2);
  white-space: nowrap;
}
.role-select {
  width: 120px;
}
/* 20261116-chenweihua：顶栏右侧用户信息（头像 + 昵称），昵称超长省略 */
.user-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.user-name {
  max-width: 120px;
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  color: var(--ex-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
