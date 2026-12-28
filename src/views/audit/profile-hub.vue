<script setup lang="ts">
// 20261227：企业画像 Hub —— 收敛企业全景画像、企业风险画像、健康度阈值与外部情报。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  {
    key: 'enterprise',
    label: '企业全景画像',
    component: defineAsyncComponent(() => import('./profile-enterprise.vue'))
  },
  { key: 'risk', label: '企业风险画像', component: defineAsyncComponent(() => import('./quant/profile.vue')) },
  { key: 'intel', label: '健康度阈值与外部情报', component: defineAsyncComponent(() => import('./profile-intel.vue')) }
];
</script>

<template>
  <AuditHubTabs :tabs="tabs" default-tab="enterprise" />
</template>
