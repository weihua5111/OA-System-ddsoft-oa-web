<script setup lang="ts">
// 20261227：工作台 Hub —— 收敛内控驾驶舱、GRC 一体化驾驶舱、内控看板、内控待办与内控运营工作台 5 个重复入口。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  { key: 'dashboard', label: '内控驾驶舱', component: defineAsyncComponent(() => import('./dashboard.vue')) },
  { key: 'grc', label: 'GRC 一体化驾驶舱', component: defineAsyncComponent(() => import('./grc-cockpit.vue')) },
  { key: 'control', label: '内控看板', component: defineAsyncComponent(() => import('./control/dashboard.vue')) },
  { key: 'workbench', label: '我的内控待办', component: defineAsyncComponent(() => import('./grc/workbench.vue')) },
  { key: 'ics', label: '内控运营工作台', component: defineAsyncComponent(() => import('./ics/workbench.vue')) }
];
</script>

<template>
  <AuditHubTabs :tabs="tabs" default-tab="dashboard" />
</template>
