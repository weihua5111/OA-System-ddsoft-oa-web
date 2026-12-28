<script setup lang="ts">
// 20261114-chenweihua：伙伴管理外壳顶栏（面包屑 + 全局搜索 + 主题设置 / 明暗切换 + 演示数据开关 + DEV 标识 + 用户头像）。
// 20261226-chenweihua：增加 AI 语义入口按钮，只上抛 openAi 事件，由外壳统一控制抽屉显隐；顶栏不承载业务规则。
// 依赖：theme store（明暗切换）、主系统 UserAvatar（登录用户头像与菜单）。被依赖：partner-shell.vue。
// 约束：搜索跳转与演示数据开关只上抛事件，由外壳统一做路由跳转与数据源切换，顶栏不直接改全局数据。
import { ref } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
// 20261226-chenweihua：AI 语义入口改用全站统一的极光漩涡图标（与右下角悬浮 AI 按钮同源）
import AiTechIcon from '@/components/AiTechIcon/index.vue';
// 20261115-chenweihua：右上角原为写死的「陈」字头像，与登录账号脱节；改用主系统全局头部的
// UserAvatar，头像/昵称取自 auth store，下拉菜单（个人中心/语言/主题/退出）与主系统保持一致。
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

defineProps<{ title: string; demoMode: boolean }>();
const emit = defineEmits<{
  search: [keyword: string];
  toggleDemo: [on: boolean];
  openTheme: [];
  openAi: [];
}>();

/** 20261228-chenweihua：与 PvPartnerSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('partner');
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
  <header class="pv-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="生态伙伴平台导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">生态伙伴平台</span>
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
          aria-label="搜索伙伴名称或信用代码"
          placeholder="搜索伙伴名称 / 信用代码…"
          @keyup.enter="emit('search', keyword)"
        />
      </div>
      <!-- 20261226-chenweihua：AI 语义入口换成「极光漩涡图标 + 旋转能量环」，和右下角 AI 悬浮按钮同一套视觉语言 -->
      <button class="icon-btn ai-btn" title="AI 语义入口" aria-label="AI 语义入口" @click="emit('openAi')">
        <span class="ai-btn__ring" aria-hidden="true" />
        <AiTechIcon class="ai-btn__icon" :size="18" />
      </button>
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
      <div class="demo-switch">
        <span class="ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="emit('toggleDemo', $event)" />
      </div>
      <UserAvatar />
    </div>
  </header>
</template>

<style scoped>
.pv-top {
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
/*
  20261116-chenweihua：右上角控件一律不收缩（图标按钮/开关/环境标识/头像），
  只允许搜索框让位。原来标签没有 nowrap，窄屏下「演示数据」「DEV 演示」被压成两行，
  顶栏高度被撑破；搜索框也改成弹性宽度，不再固定 200px。
*/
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
/*
  20261226-chenweihua：AI 语义入口专属外观——蓝色内核圆 + 外圈旋转的极光能量环，
  与右下角全局 AI 悬浮按钮同款，一眼可辨是 AI 入口，不与主题/明暗这类普通图标按钮混淆。
*/
.ai-btn {
  position: relative;
  color: #eaf9ff;
  background: radial-gradient(circle at 34% 28%, #0085ff 0%, #33a1ff 70%, #3f85ff 100%);
  border: 0;
  border-radius: 50%;
  box-shadow: 0 0 10px rgba(64, 168, 255, 0.35);
}
.ai-btn:hover {
  color: #eaf9ff;
  background: radial-gradient(circle at 34% 28%, #0085ff 0%, #33a1ff 70%, #3f85ff 100%);
  border-color: transparent;
  box-shadow: 0 0 14px rgba(64, 168, 255, 0.55);
}
.ai-btn__ring {
  position: absolute;
  inset: -3px;
  pointer-events: none;
  border-radius: 50%;
  background: conic-gradient(
    from 0deg,
    rgba(0, 229, 255, 0),
    #00e5ff 16%,
    #7b6bff 40%,
    #00f0ff 64%,
    #6d5efc 82%,
    rgba(0, 229, 255, 0)
  );
  /* 径向遮罩挖空中心，只保留外圈发光弧段（与悬浮按钮 .floating-btn__ring 同款） */
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px));
  filter: drop-shadow(0 0 6px rgba(0, 229, 255, 0.68));
  animation: ai-btn-ring-spin 3.6s linear infinite;
}
.ai-btn__icon {
  position: relative;
  z-index: 1;
}
@keyframes ai-btn-ring-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ai-btn__ring {
    animation: none;
  }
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
/* 宽度收紧时按「先文字、后控件」的顺序让位，保证顶栏永远单行 */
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
    padding: 4px 8px;
  }
}
@media (max-width: 980px) {
  .search {
    flex-basis: 150px;
    min-width: 110px;
  }
}
</style>
