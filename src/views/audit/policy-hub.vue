<script setup lang="ts">
// 20261227：制度 Hub —— 收敛制度库与制度管理两个重复入口。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  { key: 'policy', label: '制度库', component: defineAsyncComponent(() => import('./control/policy.vue')) },
  { key: 'grc', label: '制度管理', component: defineAsyncComponent(() => import('./grc/policy.vue')) }
];
</script>

<template>
  <AuditHubTabs :tabs="tabs" default-tab="policy" />
</template>
