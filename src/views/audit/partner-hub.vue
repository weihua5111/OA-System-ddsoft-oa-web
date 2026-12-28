<script setup lang="ts">
// 20261227：合作伙伴 Hub —— 收敛合作伙伴信用与供应商十问画像。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  { key: 'credit', label: '合作伙伴信用', component: defineAsyncComponent(() => import('./partner-credit.vue')) },
  { key: 'profile', label: '供应商十问画像', component: defineAsyncComponent(() => import('./partner2/profile.vue')) }
];
</script>

<template>
  <AuditHubTabs :tabs="tabs" default-tab="credit" />
</template>
