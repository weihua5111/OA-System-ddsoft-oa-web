<script setup lang="ts">
// 20261226-chenweihua：联合商机子页——推进里程碑（从原单页拆出，挂侧栏「联合商机」子菜单）。
// 支持从商机总览带 query 直达筛选：?status=overdue（逾期里程碑卡 / 巡检定位）。
import { onMounted, ref, watch } from 'vue';
import { type LocationQuery, useRoute } from 'vue-router';
import PvMilestonePanel from './components/PvMilestonePanel.vue';
import PvPage from './components/PvPage.vue';

const route = useRoute();
const panelRef = ref<InstanceType<typeof PvMilestonePanel> | null>(null);

function applyQuery(q: LocationQuery): void {
  if (q.status === 'overdue') panelRef.value?.showOverdue();
}
onMounted(() => applyQuery(route.query));
watch(() => route.query, applyQuery);
</script>

<template>
  <PvPage title="推进里程碑">
    <PvMilestonePanel ref="panelRef" />
  </PvPage>
</template>
