<script setup lang="ts">
// 20261226-chenweihua：联合商机子页——生态认证与权益（从原单页拆出，挂侧栏「联合商机」子菜单）。
// 支持从商机总览带 query 直达筛选：?status=expired（过期认证巡检定位） / ?special=expiring（临期认证巡检定位）。
import { onMounted, ref, watch } from 'vue';
import { type LocationQuery, useRoute } from 'vue-router';
import PvEcoCertPanel from './components/PvEcoCertPanel.vue';
import PvPage from './components/PvPage.vue';

const route = useRoute();
const panelRef = ref<InstanceType<typeof PvEcoCertPanel> | null>(null);

function applyQuery(q: LocationQuery): void {
  if (q.status === 'expired') panelRef.value?.showExpired();
  else if (q.special === 'expiring') panelRef.value?.showExpiring();
}
onMounted(() => applyQuery(route.query));
watch(() => route.query, applyQuery);
</script>

<template>
  <PvPage title="生态认证与权益">
    <PvEcoCertPanel ref="panelRef" />
  </PvPage>
</template>
