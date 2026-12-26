<script setup lang="ts">
// 20261114-chenweihua：商机漏斗与加权管道——阶段概率由数据层单一推导，加权金额=预计金额×阶段概率。
import { computed } from 'vue';
import { funnelData, odb, opportunityMetrics } from '../demo/opportunity';
import PvChart from './PvChart.vue';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const funnel = computed(() => funnelData());
const metrics = computed(() => opportunityMetrics());
const closedCount = computed(() => odb.opps.filter(o => o.stage === 'won' || o.stage === 'lost').length);
const wonAmount = computed(() => odb.opps.filter(o => o.stage === 'won').reduce((t, o) => t + o.expectedAmount, 0));

function fmtPct(v: number | null) {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`;
}
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：阶段概率与赢单率口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">商机漏斗与加权管道</h3>
      <PvHelpTip>
        阶段概率固定为 线索 10% / 已验证 30% / 方案中 50% / 商务中 70%，不允许手填——加权期望金额 = 预计金额 ×
        阶段概率，口径统一才能横向比较。赢单率 = 赢单 / (赢单 + 丢单)，丢单也是复盘的输入。
      </PvHelpTip>
    </div>
    <NGrid cols="1 m:2" :x-gap="16" responsive="screen" item-responsive>
      <NGridItem>
        <PvChart type="funnel" :data="funnel" :height="230" unit="个" />
      </NGridItem>
      <NGridItem>
        <div class="kpi-col">
          <div class="kpi">
            <div class="kpi-value">{{ metrics.pipeline }}</div>
            <div class="kpi-label">加权期望管道（万）</div>
          </div>
          <div class="kpi">
            <div class="kpi-value">{{ fmtPct(metrics.winRate) }}</div>
            <div class="kpi-label">赢单率（{{ closedCount }} 个已关闭）</div>
          </div>
          <div class="kpi">
            <div class="kpi-value">{{ wonAmount }}</div>
            <div class="kpi-label">已赢单金额（万）</div>
          </div>
        </div>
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
.kpi-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 18px;
  height: 100%;
  padding: 8px 12px;
}
.kpi-value {
  font-size: 26px;
  font-weight: 600;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
