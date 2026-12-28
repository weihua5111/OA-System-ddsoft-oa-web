<script setup lang="ts">
// 20261227：授权 Hub —— 收敛授权矩阵、授权体系与授权审批矩阵三个重复入口。
import { defineAsyncComponent } from 'vue';
import AuditHubTabs, { type AuditHubTab } from './components/AuditHubTabs.vue';

const tabs: AuditHubTab[] = [
  { key: 'matrix', label: '授权矩阵', component: defineAsyncComponent(() => import('./sod/authority.vue')) },
  { key: 'system', label: '授权体系', component: defineAsyncComponent(() => import('./grc/authority.vue')) },
  { key: 'approval', label: '审批链试算', component: defineAsyncComponent(() => import('./rulebook/auth-matrix.vue')) }
];
</script>

<template>
  <AuditHubTabs :tabs="tabs" default-tab="matrix" />
</template>
