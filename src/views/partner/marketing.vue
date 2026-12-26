<script setup lang="ts">
// 20261114-chenweihua：联合营销与免登录报备（TCMA / MDF 联合基金 + 免登录报备归因）。
// 依赖：demo/incentive(idb)、Pv* 壳组件。被依赖：路由 /partner/marketing。
// 约束：活动效果要能回收（线索/转化率可见），报备归因比例合计不得超过 100%（校验在 PvOffPortalDeals 内）。
import { computed, ref } from 'vue';
import type { PvStatItem } from './demo/theme';
import { idb } from './demo/incentive';
import PvPage from './components/PvPage.vue';
import PvCampaignEffect from './components/PvCampaignEffect.vue';
import PvCampaignPanel from './components/PvCampaignPanel.vue';
import PvOffPortalDeals from './components/PvOffPortalDeals.vue';
import PvStatCard from './components/PvStatCard.vue';

// 文件名由路由约定固定为 marketing.vue（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerMarketing' });

const onlySubmitted = ref(false);

const budgetSum = computed(() => idb.campaigns.reduce((s, c) => s + c.budget, 0));
const usedSum = computed(() => idb.campaigns.reduce((s, c) => s + c.usedAmount, 0));
const leadsSum = computed(() => idb.campaigns.reduce((s, c) => s + c.leads, 0));
const pendingDeals = computed(() => idb.deals.filter(d => d.status === 'submitted').length);
const sourcedCount = computed(() => idb.deals.filter(d => d.attributionType === 'sourced').length);

const statCards = computed<PvStatItem[]>(() => [
  { label: '在办活动', value: idb.campaigns.length, icon: 'mdi:bullhorn-outline', tone: 'primary' },
  { label: '活动预算(万)', value: budgetSum.value.toFixed(1), icon: 'mdi:wallet-outline', tone: 'info' },
  { label: '已用金额(万)', value: usedSum.value.toFixed(1), icon: 'mdi:cash-remove', tone: 'warning' },
  {
    label: '预算使用率',
    value: budgetSum.value > 0 ? `${((usedSum.value / budgetSum.value) * 100).toFixed(0)}%` : '—',
    icon: 'mdi:percent-outline',
    tone: 'danger'
  },
  { label: '累计线索', value: leadsSum.value, icon: 'mdi:account-multiple-outline', tone: 'success' },
  { key: 'deals', label: '待受理报备', value: pendingDeals.value, icon: 'mdi:file-sign', tone: 'warning' }
]);

function onStatClick(key?: string | null): void {
  if (key === 'deals') onlySubmitted.value = !onlySubmitted.value;
}

// 20261226-chenweihua：页脚整块归因口径说明并入页头问号（PvPage desc），不再占用版面
const pageDesc = computed(
  () =>
    'TCMA 联合营销 / MDF 联合基金的活动预算与效果回收 · 免登录报备的归因口径（sourced / influenced + 归因比例）。' +
    ` 免登录报备共 ${idb.deals.length} 条，其中伙伴带来（sourced）${sourcedCount.value} 条、伙伴协助（influenced）${
      idb.deals.length - sourcedCount.value
    } 条；同一报备机会的归因比例合计不得超过 100%。`
);
</script>

<template>
  <!-- 20261226-chenweihua：页脚归因说明并入页头 desc 问号，不再用整块文字占用版面 -->
  <PvPage title="联合营销与免登录报备" :desc="pageDesc">
    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          :clickable="c.key === 'deals'"
          :active="c.key === 'deals' && onlySubmitted"
          @click="onStatClick(c.key)"
        />
      </NGi>
    </NGrid>

    <PvCampaignPanel />
    <PvCampaignEffect />
    <PvOffPortalDeals :only-submitted="onlySubmitted" @clear-filter="onlySubmitted = false" />
  </PvPage>
</template>
