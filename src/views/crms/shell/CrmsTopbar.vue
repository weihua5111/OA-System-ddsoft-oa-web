<script setup lang="ts">
/**
 * 20261123-chenweihua：/crms 独立子系统顶栏（面包屑 + 数据来源标识 + 主题 / 明暗 / 返回 OA）。
 *
 * 与页内标题的分工：页内 CrmPageShell 已经有 h2 标题，所以顶栏只出面包屑，
 * 不重复渲染同一句标题（/crm 上一轮踩过「标题出现两次」的坑）。
 *
 * 只上抛事件，不在顶栏里做路由跳转或改全局状态。
 */
import { computed } from 'vue';
import { NButton, NTag, NTooltip } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';

const props = defineProps<{
  /** 面包屑：板块 → 页面；找不到时只给板块 */
  trail: string[];
  /** 当前页标题（深链页没挂菜单时由外壳用 route.meta 兜底） */
  pageTitle: string;
}>();

const emit = defineEmits<{
  (e: 'openTheme'): void;
  (e: 'back'): void;
}>();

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

      <NButton quaternary size="small" @click="emit('openTheme')">
        <template #icon>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3a9 9 0 0 0 0 18 4.5 4.5 0 0 1 0-9 4.5 4.5 0 0 1 0-9z" />
          </svg>
        </template>
        主题
      </NButton>

      <NButton
        quaternary
        size="small"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
        @click="themeStore.toggleThemeScheme()"
      >
        <template #icon>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8">
            <path
              v-if="themeStore.darkMode"
              d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
            />
            <path v-else d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
          </svg>
        </template>
        {{ themeStore.darkMode ? '浅色' : '深色' }}
      </NButton>

      <NButton quaternary size="small" @click="emit('back')">
        <template #icon>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </template>
        返回 OA
      </NButton>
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

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
</style>
