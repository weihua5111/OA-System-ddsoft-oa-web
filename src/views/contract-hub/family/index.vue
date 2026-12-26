<script setup lang="ts">
/**
 * 合同族谱 —— 主协议 → 补充协议 → 附件的版本血缘与变更累计
 *
 * 依赖：仓储引擎数据、族谱引擎、ContractPage
 * 被依赖：合同中心路由
 * 约束：树结构由 buildFamilyTree 产出，变更累计由 cumulativeDelta 产出；
 *       每次补充协议都应触发义务重新抽取（治理口径，页面给出提示）。
 */
import { computed, ref } from 'vue';
import { NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import { formatAmount } from '../model/metrics';
import { RELATION_LABEL } from '../model/engines/family-engine';
import type { FamilyNode } from '../model/engines/family-engine';

defineOptions({ name: 'ContractHubFamily' });

const data = ref<EngineData | null>(null);
contractRepository.loadEngineData().then(d => {
  data.value = d;
});

const deltaText = computed(() => {
  const d = data.value?.family.delta ?? 0;
  const f = formatAmount(Math.abs(d));
  return `${d >= 0 ? '+' : '−'}${f.value} ${f.unit}`;
});

function flatten(nodes: FamilyNode[], depth = 0): { node: FamilyNode; depth: number }[] {
  return nodes.flatMap(n => [{ node: n, depth }, ...flatten(n.children, depth + 1)]);
}
</script>

<template>
  <ContractPage
    title="合同族谱"
    desc="主协议、补充协议、工作说明书与附件用 parentId 串成版本血缘，按版本号排序。变更累计金额自动汇总；每次补充协议都是重新抽取义务与复核日期的触发点，避免台账与正文脱节。"
  >
    <div class="fm-summary ch-panel">
      <div class="fm-summary-item">
        <span class="fm-label">族谱成员</span>
        <strong class="fm-value ch-num">{{ data?.family.members.length ?? 0 }}</strong>
      </div>
      <div class="fm-summary-item">
        <span class="fm-label">版本链</span>
        <strong class="fm-value">V1 → V{{ data?.family.members.length ?? 0 }}</strong>
      </div>
      <div class="fm-summary-item">
        <span class="fm-label">变更累计</span>
        <strong class="fm-value ch-num fm-delta">{{ deltaText }}</strong>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">版本血缘</h3>
        <span class="ch-panel-extra">缩进表示层级 · 按版本排序</span>
      </div>
      <div class="fm-tree">
        <div
          v-for="row in flatten(data?.family.tree ?? [])"
          :key="row.node.id"
          class="fm-node"
          :style="{ marginLeft: `${row.depth * 28}px` }"
        >
          <div class="fm-node-line">
            <span class="fm-rel">
              <NTag
                size="small"
                :type="row.node.relation === 'master' ? 'info' : row.node.relation === 'annex' ? 'default' : 'warning'"
                :bordered="false"
              >
                {{ RELATION_LABEL[row.node.relation] }}
              </NTag>
            </span>
            <span class="fm-version ch-num">V{{ row.node.version }}</span>
            <span class="fm-name">{{ row.node.name }}</span>
            <span class="fm-no">{{ row.node.contractNo }}</span>
            <span class="fm-date">{{ row.node.effectiveDate }}</span>
            <span class="fm-amount ch-num" :class="row.node.amountDelta < 0 ? 'fm-minus' : ''">
              {{ row.node.amountDelta >= 0 ? '+' : '−' }}{{ formatAmount(Math.abs(row.node.amountDelta)).value
              }}{{ formatAmount(Math.abs(row.node.amountDelta)).unit }}
            </span>
          </div>
        </div>
        <div v-if="data && data.family.tree.length === 0" class="fm-empty">当前无履行中合同可构建族谱</div>
      </div>
    </div>

    <div class="ch-panel fm-note">
      <span class="fm-note-dot"></span>
      <span>治理提示：补充协议生效后，应重新抽取义务基线并复核到期日与通知期，否则续签预警会基于旧版本计算。</span>
    </div>
  </ContractPage>
</template>

<style scoped>
.fm-summary {
  display: flex;
  gap: 40px;
  padding: 16px 20px;
}
.fm-summary-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fm-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.fm-value {
  color: var(--ch-text);
  font-size: 20px;
  font-weight: 600;
}
.fm-delta {
  color: var(--ch-primary);
}
.fm-tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px 0;
}
.fm-node {
  border-left: 2px solid var(--ch-border-soft);
  padding-left: 12px;
}
.fm-node-line {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}
.fm-rel {
  flex: 0 0 auto;
}
.fm-version {
  flex: 0 0 36px;
  color: var(--ch-muted);
  font-size: 12px;
}
.fm-name {
  flex: 1 1 auto;
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
.fm-no {
  flex: 0 0 130px;
  color: var(--ch-faint);
  font-size: 11px;
}
.fm-date {
  flex: 0 0 100px;
  color: var(--ch-muted);
  font-size: 12px;
}
.fm-amount {
  flex: 0 0 100px;
  color: var(--ch-text-2);
  font-size: 12px;
  text-align: right;
}
.fm-minus {
  color: var(--ch-warning);
}
.fm-empty {
  padding: 12px;
  color: var(--ch-faint);
  font-size: 12px;
}
.fm-note {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  color: var(--ch-muted);
  font-size: 12px;
}
.fm-note-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ch-warning);
}
</style>
