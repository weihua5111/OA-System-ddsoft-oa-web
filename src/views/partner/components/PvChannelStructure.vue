<script setup lang="ts">
// 20261114-chenweihua：渠道结构三视图——伙伴动销份额 / 区域订单金额 / 门店类型分布。
// 口径全部取数据层 structureBy*，本组件只做展示，不另行汇总。
import { computed } from 'vue';
import { structureByPartner, structureByRegion, structureByStoreType } from '../demo/channel';
import PvChart from './PvChart.vue';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const byPartner = computed(() => structureByPartner());
const byRegion = computed(() => structureByRegion());
const byType = computed(() => structureByStoreType());
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：三张图的口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">渠道结构</h3>
      <PvHelpTip>
        伙伴份额看「谁在动销」（本月 sell-out，万元）；区域分布看「货卖到哪」（有效订单金额，万元，已剔除退货单）；
        门店类型看「终端长什么样」（门店数）。三张图口径不同，别混着比。
      </PvHelpTip>
    </div>
    <NGrid cols="1 m:3" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
      <NGridItem>
        <div class="chart-title">伙伴动销份额（本月）</div>
        <PvChart type="bars" :data="byPartner" :height="230" unit="万" />
      </NGridItem>
      <NGridItem>
        <div class="chart-title">区域订单金额</div>
        <PvChart type="donut" :data="byRegion" :height="230" unit="万" />
      </NGridItem>
      <NGridItem>
        <div class="chart-title">门店类型分布</div>
        <PvChart type="donut" :data="byType" :height="230" unit="家" />
      </NGridItem>
    </NGrid>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.chart-title {
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text-2);
}
</style>
