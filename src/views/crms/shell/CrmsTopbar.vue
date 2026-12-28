<script setup lang="ts">
/**
 * 20261123-chenweihua：/crms 独立子系统顶栏（面包屑 + 数据来源标识 + 主题 / 明暗 / 用户头像）。
 *
 * 与页内标题的分工：页内 CrmPageShell 已经有 h2 标题，所以顶栏只出面包屑，
 * 不重复渲染同一句标题（/crm 上一轮踩过「标题出现两次」的坑）。
 *
 * 右上角与 /partner、主系统一致：直接复用 global-header 的 UserAvatar
 * （头像/昵称取自 auth store，下拉里是个人中心/语言/主题/退出），
 * 不再单独放「返回 OA」按钮——头像下拉本身就能回主系统，多一个按钮反而与其它子系统不一致。
 * 只上抛「打开主题抽屉」，不在顶栏里做路由跳转或改全局状态。
 */
import { computed } from 'vue';
import { NTag, NTooltip } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

const props = defineProps<{
  /** 面包屑：板块 → 页面；找不到时只给板块 */
  trail: string[];
  /** 当前页标题（深链页没挂菜单时由外壳用 route.meta 兜底） */
  pageTitle: string;
}>();

const emit = defineEmits<{
  (e: 'openTheme'): void;
}>();

/** 20261228-chenweihua：与 CrmsSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('crms');

const themeStore = useThemeStore();

const crumbs = computed(() => {
  const list = props.trail.length ? props.trail : [props.pageTitle];
  // 面包屑末位与页标题相同时不再重复一次（如「工作台 / 工作台」）
  if (list[list.length - 1] !== props.pageTitle && props.pageTitle) return [...list, props.pageTitle];
  return list;
});
</script>

<template>
  <header class="crms-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="客户中台导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">客户中台</span>
      <template v-for="(item, index) in crumbs" :key="item + index">
        <span class="crumb-sep">/</span>
        <span class="crumb-node" :class="{ cur: index === crumbs.length - 1 }">{{ item }}</span>
      </template>
    </div>

    <div class="actions">
      <NTooltip trigger="hover" placement="bottom">
        <template #trigger>
          <NTag type="info" size="small" :bordered="false" round>对接后台 · /crm/**</NTag>
        </template>
        所有页面直接读后端 /crm/** 接口，不提供演示数据兜底；接口报错会原样暴露，便于联调定位。
      </NTooltip>

      <!--
        20261123-chenweihua：主题/明暗两个带字按钮改为纯图标按钮，
        样式与交互对齐 /info/portal 顶栏（InfoTopbar 的 icon-btn），
        行为不变：主题上抛 openTheme、明暗走 themeStore.toggleThemeScheme。
      -->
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
          <path
            d="M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
          />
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
          <path
            v-if="themeStore.darkMode"
            d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
          />
          <path v-else d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
        </svg>
      </button>

      <div class="avatar">
        <UserAvatar />
      </div>
    </div>
  </header>
</template>

<style scoped>
.crms-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 52px;
  padding: 0 16px 0 20px;
  background: var(--crm-surface);
  border-bottom: 0.5px solid var(--crm-hairline);
}

.crumb {
  display: flex;
  flex: 0 1 auto;
  /* 20261228-chenweihua：顶栏新增左侧收起按钮后，面包屑用 auto 间距把右侧操作区推到最右 */
  margin-right: auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--crm-text-tertiary);
  white-space: nowrap;
}

.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}

.crumb-node {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.crumb-node.cur {
  color: var(--crm-text);
  font-weight: 600;
}

.avatar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  margin-left: 2px;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

/* 20261123-chenweihua：图标按钮对齐 InfoTopbar 的 icon-btn（32px 方钮 + hover 主色描边），
   配色换用 CRM 令牌；CRM 无 primary 令牌，hover 主色用全局 --primary / --primary-soft。 */
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--crm-radius-control);
  border: 1px solid var(--crm-hairline);
  background: var(--crm-surface-muted);
  color: var(--crm-text-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
}

.icon-btn:hover {
  color: var(--primary);
  border-color: var(--primary);
  background: var(--primary-soft);
}
</style>
