<script setup lang="ts">
// 20261227：审计信息架构 v2 通用 Hub 页签容器。
// 一对象一入口：把原先分散在多个菜单里的重复页面收进同一对象下，按页签切换；旧路由由外壳重定向到对应页签。
import type { Component } from 'vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTab, NTabs } from 'naive-ui';

export interface AuditHubTab {
  key: string;
  label: string;
  component: Component;
}

const props = defineProps<{
  tabs: AuditHubTab[];
  defaultTab?: string;
}>();

const route = useRoute();
const router = useRouter();

const activeKey = computed(() => {
  const queryTab = String(route.query.tab || '');
  if (props.tabs.some(tab => tab.key === queryTab)) return queryTab;
  if (props.defaultTab && props.tabs.some(tab => tab.key === props.defaultTab)) return props.defaultTab;
  return props.tabs[0]?.key || '';
});

const activeComponent = computed(() => props.tabs.find(tab => tab.key === activeKey.value)?.component);

function handleTab(key: string): void {
  if (key === activeKey.value) return;
  router.replace({ path: route.path, query: { ...route.query, tab: key } });
}
</script>

<template>
  <div class="audit-hub">
    <div class="audit-hub-tabs">
      <NTabs type="segment" size="small" :value="activeKey" @update:value="handleTab">
        <NTab v-for="tab in tabs" :key="tab.key" :name="tab.key" :tab="tab.label" />
      </NTabs>
    </div>
    <div class="audit-hub-body">
      <component :is="activeComponent" v-if="activeComponent" :key="activeKey" />
    </div>
  </div>
</template>

<style scoped>
.audit-hub {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding-right: 12px;
}
.audit-hub-tabs {
  max-width: 100%;
  overflow-x: auto;
  padding-bottom: 2px;
}
/* 20261227-chenweihua：页签胶囊样式统一在 audit-shell.vue 全局规则中维护，避免多处重复 */
.audit-hub-body {
  min-width: 0;
}
</style>
