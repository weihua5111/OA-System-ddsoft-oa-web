<script setup lang="ts">
// 20261119-chenweihua：人事单页工作台（左导航+右内容，用户拍板「全部功能一个页面」形态）。
// 8 域树形导航（域按 view 码门控），右侧懒加载嵌入现有 55 页组件（零改动，经 extendedViews 单一 import 真源）；
// 选中态同步 URL query.page（刷新/分享保持），现有 /hr/* 路由保留作深链。参照 /partner/dashboard 单页入口思路。
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { extendedViews } from '@/store/modules/route/extended-views';
import { hrCan } from './core/perms';
import HrDemoSwitch from './components/hr-demo-switch.vue';
import { HR_NAV_DOMAINS, HR_WORKSPACE_DEFAULT_KEY, findPageByKey, findPageByPath } from './workspace/nav';

defineOptions({ name: 'HrWorkspace' });

const route = useRoute();
const router = useRouter();

/** 域可见性按 view 码门控（hrCan），无权域整组隐藏 */
const domains = computed(() => HR_NAV_DOMAINS.filter(d => hrCan(d.viewCode)));

const menuOptions = computed(() =>
  domains.value.map(d => ({
    key: d.key,
    label: d.label,
    type: 'group' as const,
    children: d.pages.map(p => ({ key: p.key, label: p.label }))
  }))
);

/** 选中页须在可见域内，否则回落默认（防越权深链） */
function resolveKey(raw: unknown): string {
  const path = typeof raw === 'string' ? raw : '';
  const page = findPageByPath(path);
  if (page && domains.value.some(d => d.pages.some(p => p.key === page.key))) return page.key;
  const fallback = findPageByKey(HR_WORKSPACE_DEFAULT_KEY);
  return fallback && domains.value.some(d => d.pages.some(p => p.key === fallback.key))
    ? HR_WORKSPACE_DEFAULT_KEY
    : (domains.value[0]?.pages[0]?.key ?? HR_WORKSPACE_DEFAULT_KEY);
}

const activeKey = ref<string>(resolveKey(route.query.page));

/** 组件缓存：defineAsyncComponent 每键稳定一份，避免切换重渲染抖动 */
const componentCache = new Map<string, any>();
const activeComponent = computed(() => {
  const key = activeKey.value;
  if (!componentCache.has(key)) {
    const loader = extendedViews[key];
    componentCache.set(key, typeof loader === 'function' ? defineAsyncComponent(loader as any) : loader);
  }
  return componentCache.get(key);
});

function select(key: string): void {
  const page = findPageByKey(key);
  if (!page) return;
  activeKey.value = key;
  router.replace({ query: { ...route.query, page: page.path } });
}

/** 浏览器前进/后退或外部改 query 时同步选中态 */
watch(
  () => route.query.page,
  q => {
    const next = resolveKey(q);
    if (next !== activeKey.value) activeKey.value = next;
  }
);

defineExpose({ select, activeKey });
</script>

<template>
  <div class="hr-workspace">
    <aside class="hr-workspace__nav">
      <div class="hr-workspace__brand">
        <span class="hr-workspace__title">人事管理</span>
        <HrDemoSwitch />
      </div>
      <div class="hr-workspace__menu">
        <NMenu :options="menuOptions" :value="activeKey" :indent="18" @update:value="select" />
      </div>
    </aside>
    <main class="hr-workspace__content">
      <component :is="activeComponent" v-if="activeComponent" :key="activeKey" />
      <NEmpty v-else description="无可用页面" />
    </main>
  </div>
</template>

<style scoped>
.hr-workspace {
  display: flex;
  flex-direction: row;
  flex: 1 1 0;
  min-height: 0;
  gap: 12px;
}
.hr-workspace__nav {
  flex: 0 0 220px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--n-border-color, #efeff5);
  padding-right: 8px;
}
.hr-workspace__brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px 12px;
}
.hr-workspace__title {
  font-size: 16px;
  font-weight: 600;
}
.hr-workspace__menu {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
}
.hr-workspace__content {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
}
@media (max-width: 820px) {
  .hr-workspace {
    flex-direction: column;
  }
  .hr-workspace__nav {
    flex: 0 0 auto;
    border-right: none;
    border-bottom: 1px solid var(--n-border-color, #efeff5);
    padding-right: 0;
    padding-bottom: 8px;
  }
  .hr-workspace__menu {
    max-height: 200px;
  }
}
</style>
