<script setup lang="ts">
// 20261226-chenweihua：联合商机子页——联合方案分成审批（从原单页拆出，挂侧栏「联合商机」子菜单）。
// 支持从商机总览带 query 直达筛选：?status=reviewing（待审方案卡） / ?special=overcap（分成超限巡检定位）。
import { onMounted, ref, watch } from 'vue';
import { type LocationQuery, useRoute } from 'vue-router';
import PvPage from './components/PvPage.vue';
import PvSolutionPanel from './components/PvSolutionPanel.vue';

const route = useRoute();
const panelRef = ref<InstanceType<typeof PvSolutionPanel> | null>(null);

function applyQuery(q: LocationQuery): void {
  if (q.special === 'overcap') panelRef.value?.showOverCap();
  else if (q.status === 'reviewing') panelRef.value?.showReviewing();
}
onMounted(() => applyQuery(route.query));
watch(() => route.query, applyQuery);
</script>

<template>
  <PvPage title="联合方案分成审批">
    <PvSolutionPanel ref="panelRef" />
  </PvPage>
</template>
