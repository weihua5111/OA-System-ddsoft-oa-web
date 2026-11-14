<script setup lang="ts">
// 20261114-chenweihua：POS 动销趋势（汇总/单伙伴）。同比环比走数据层同口径比较，缺数伙伴不混入。
import { computed, ref } from 'vue';
import { NGrid, NGridItem, NSelect, NStatistic } from 'naive-ui';
import {
  TREND_MONTHS,
  cdb,
  currentMonth,
  momRatio,
  partnerName,
  posTrend,
  returnRate,
  sellThroughRate,
  yoyRatio
} from '../demo/channel';
import PvChart from './PvChart.vue';

const partnerId = ref('');

const selectOptions = computed(() => {
  const ids = [...new Set(cdb.pos.map(p => p.partnerId))];
  return [{ label: '全部伙伴（汇总）', value: '' }, ...ids.map(id => ({ label: partnerName(id), value: id }))];
});

const trendData = computed(() =>
  posTrend(partnerId.value || null).map(p => ({ label: `${p.month.slice(5)}月`, value: p.total.sellOut }))
);

const cur = computed(() => currentMonth());
const sellOutNow = computed(
  () => posTrend(partnerId.value || null).find(p => p.month === cur.value)?.total.sellOut ?? 0
);
const mom = computed(() => momRatio(partnerId.value || null));
const yoy = computed(() => yoyRatio(partnerId.value || null));
const through = computed(() => sellThroughRate(cur.value, partnerId.value || null));
const ret = computed(() => returnRate(cur.value, partnerId.value || null));

function fmtRatio(v: number | null) {
  if (v === null) return '—';
  return `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
}
function fmtPct(v: number | null) {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`;
}

// 页面指标卡 / Alert 联动：回到汇总视图或聚焦单伙伴
function resetToAll() {
  partnerId.value = '';
}
function focusPartner(pid: string) {
  partnerId.value = pid;
}
defineExpose({ resetToAll, focusPartner });
</script>

<template>
  <section class="panel">
    <div class="head">
      <div>
        <h3 class="p-title">POS 动销趋势</h3>
        <p class="p-desc">
          近 {{ TREND_MONTHS.length }} 个月
          sell-out（万元）；同比/环比按「两期都有数据的伙伴」同口径比较，缺数伙伴不混入
        </p>
      </div>
      <NSelect
        :value="partnerId"
        :options="selectOptions"
        filterable
        class="trend-select"
        @update:value="(v: string) => (partnerId = v)"
      />
    </div>
    <NGrid :cols="5" :x-gap="12" responsive="screen" item-responsive class="trend-stats">
      <NGridItem span="5 m:1">
        <NStatistic label="本月动销（万）" :value="sellOutNow" />
      </NGridItem>
      <NGridItem span="5 m:1">
        <NStatistic label="环比（同口径）" :value="fmtRatio(mom)" />
      </NGridItem>
      <NGridItem span="5 m:1">
        <NStatistic label="同比（同口径）" :value="fmtRatio(yoy)" />
      </NGridItem>
      <NGridItem span="5 m:1">
        <NStatistic label="动销率（动销/进货）" :value="fmtPct(through)" />
      </NGridItem>
      <NGridItem span="5 m:1">
        <NStatistic label="退货率（退货/动销）" :value="fmtPct(ret)" />
      </NGridItem>
    </NGrid>
    <PvChart type="line" :data="trendData" :height="220" unit="万" />
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.p-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.trend-select {
  flex: 0 0 auto;
  width: 220px;
}
.trend-stats {
  margin: 12px 0;
}
</style>
