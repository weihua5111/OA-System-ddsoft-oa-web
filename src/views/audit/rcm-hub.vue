<script setup lang="ts">
// 20261227：RCM Hub —— 收敛 RCM 控制矩阵、RCM 操作矩阵与控制整合三个重复入口。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  { key: 'list', label: 'RCM 控制矩阵', component: defineAsyncComponent(() => import('./rcm-list.vue')) },
  { key: 'matrix', label: 'RCM 操作矩阵', component: defineAsyncComponent(() => import('./rcm/matrix.vue')) },
  { key: 'merge', label: '控制整合', component: defineAsyncComponent(() => import('./grc/control-merge.vue')) }
];
</script>

<template>
  <AuditHubTabs :tabs="tabs" default-tab="list" />
</template>
