<script setup lang="ts">
// 20261115-chenweihua：伙伴 360 深度分析详情弹窗（RFM 三轴 / 同类对标 / 集中度提示 / 风险要点 / 关系历程时间线）。
// 依赖：demo/analytics（视图与派生数据）。被依赖：analytics.vue。
// 约束：只读展示；判定口径全在数据层，页面不重算。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import {
  type PartnerAnalytics,
  peerBenchmarkOf,
  relationshipTimeline,
  rfmSegmentLabel,
  rfmSegmentTagType,
  strengthLevelLabel,
  strengthLevelTagType
} from '../demo/analytics';

const props = defineProps<{ partner: PartnerAnalytics }>();

const timeline = computed(() => relationshipTimeline(props.partner.partnerId));
const benchmark = computed(() => peerBenchmarkOf(props.partner.partnerId));

/** 时间线事件类型中文 */
const eventKindLabel: Record<string, string> = {
  admission: '准入',
  qualification: '资质',
  order: '订单',
  settlement: '合同结算',
  performance: '绩效',
  governance: '变更',
  risk: '风险'
};
</script>

<template>
  <div class="an">
    <div class="an-head">
      <div class="an-head-tags">
        <NTag size="small" :type="rfmSegmentTagType[partner.segment]" :bordered="false">
          {{ rfmSegmentLabel[partner.segment] }}
        </NTag>
        <NTag size="small" :type="strengthLevelTagType[partner.strengthLevel]" :bordered="false">
          关系强度 {{ partner.strength }} · {{ strengthLevelLabel[partner.strengthLevel] }}
        </NTag>
      </div>
    </div>

    <NGrid cols="2 s:3" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi>
        <div class="an-kv">
          <span>R（最近采购）</span>
          <b>{{ (partner.recency * 100).toFixed(0) }}</b>
        </div>
      </NGi>
      <NGi>
        <div class="an-kv">
          <span>F（采购频次）</span>
          <b>{{ (partner.frequency * 100).toFixed(0) }}</b>
        </div>
      </NGi>
      <NGi>
        <div class="an-kv">
          <span>M（采购额）</span>
          <b>{{ (partner.monetary * 100).toFixed(0) }}</b>
        </div>
      </NGi>
      <NGi>
        <div class="an-kv">
          <span>贡献额</span>
          <b>{{ partner.contribution.toFixed(0) }} 万元</b>
        </div>
      </NGi>
      <NGi>
        <div class="an-kv">
          <span>贡献占比</span>
          <b>{{ (partner.contributionShare * 100).toFixed(1) }}%</b>
        </div>
      </NGi>
      <NGi>
        <div class="an-kv">
          <span>毛利率</span>
          <b>{{ (partner.grossMargin * 100).toFixed(1) }}%</b>
        </div>
      </NGi>
    </NGrid>

    <div v-if="benchmark" class="an-block">
      <h4>同类伙伴对标</h4>
      <p class="an-bench">
        同类 {{ benchmark.peerCount }} 家伙伴，贡献额中位数 {{ benchmark.medianContribution }} 万元，关系强度中位数
        {{ benchmark.medianStrength }} 分，风险分中位数 {{ benchmark.medianRisk }} 分；本伙伴贡献为中位数的
        {{ benchmark.contributionRatio }} 倍 ——
        <b>{{ benchmark.verdict }}</b>
      </p>
    </div>

    <div class="an-block">
      <h4>风险要点</h4>
      <ul class="an-risk">
        <li v-for="(t, i) in partner.riskItems" :key="i">{{ t }}</li>
      </ul>
    </div>

    <div class="an-block">
      <h4>关系历程时间线</h4>
      <ul class="an-timeline">
        <li v-for="(e, i) in timeline" :key="i">
          <span class="tl-time">{{ e.at }}</span>
          <span class="tl-kind">{{ eventKindLabel[e.kind] }}</span>
          <div class="tl-body">
            <b>{{ e.title }}</b>
            <p>{{ e.detail }}</p>
          </div>
        </li>
      </ul>
      <p v-if="!timeline.length" class="an-empty">暂无关系历程记录</p>
    </div>

    <div v-if="partner.concentrationRisk" class="an-block">
      <h4>集中度提示</h4>
      <ul class="an-risk">
        <li>该伙伴在部分角色口径下占比超过预警线，建议引入备选来源</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.an {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.an-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.an-head-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.an-kv {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.an-kv span {
  font-size: 11px;
  color: var(--pv-faint);
}
.an-kv b {
  font-size: 15px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.an h4 {
  margin: 0 0 6px;
  font-size: 13px;
  color: var(--pv-primary);
}
.an-block {
  display: flex;
  flex-direction: column;
}
.an-bench {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
.an-bench b {
  color: var(--pv-primary);
}
.an-risk {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.8;
}
.an-timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.an-timeline li {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tl-time {
  width: 88px;
  flex: none;
  font-size: 12px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.tl-kind {
  width: 48px;
  flex: none;
  font-size: 11px;
  color: var(--pv-primary);
}
.tl-body {
  flex: 1;
}
.tl-body b {
  font-size: 12px;
  color: var(--pv-text);
}
.tl-body p {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.an-empty {
  margin: 0;
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
