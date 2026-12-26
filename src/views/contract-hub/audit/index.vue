<script setup lang="ts">
/**
 * 审计轨迹 —— 不可篡改哈希链的可视化与校验状态
 *
 * 依赖：仓储引擎数据、审计引擎、ContractPage
 * 被依赖：合同中心路由
 * 约束：链的 verified/brokenAt 来自 verifyAuditChain，页面不自己判断；
 *       敏感字段变更（field/before/after）单列展示，体现"不可篡改、可核对"。
 */
import { computed, ref } from 'vue';
import { NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';

defineOptions({ name: 'ContractHubAudit' });

const data = ref<EngineData | null>(null);
contractRepository.loadEngineData().then(d => {
  data.value = d;
});

const sensitiveCount = computed(() => data.value?.audit.events.filter(e => Boolean(e.field)).length ?? 0);

function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}…`;
}
</script>

<template>
  <ContractPage
    title="审计轨迹"
    desc="每条操作记录带序号、时间戳、操作人与前序哈希，逐条重算摘要校验。任何字段被改动都会导致链断裂并定位到具体记录。敏感字段变更单独记录变更前后的值，可核对、可追溯。"
  >
    <div class="au-kpis">
      <div class="ch-panel au-kpi">
        <span class="au-label">链完整性</span>
        <strong class="au-value" :class="data?.audit.verified ? 'au-ok' : 'au-danger'">
          {{ data ? (data.audit.verified ? '校验通过' : '链已损坏') : '校验中' }}
        </strong>
        <span class="au-sub">
          {{ data?.audit.brokenAt ? `断于第 ${data.audit.brokenAt} 条` : '逐条重算 SHA-256 一致' }}
        </span>
      </div>
      <div class="ch-panel au-kpi">
        <span class="au-label">审计事件</span>
        <strong class="au-value ch-num">{{ data?.audit.events.length ?? 0 }}</strong>
        <span class="au-sub">按发生时间成链</span>
      </div>
      <div class="ch-panel au-kpi">
        <span class="au-label">敏感字段变更</span>
        <strong class="au-value ch-num">{{ sensitiveCount }}</strong>
        <span class="au-sub">带变更前后值</span>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">哈希链事件</h3>
        <span class="ch-panel-extra">hash = SHA256(seq + 内容 + prevHash)</span>
      </div>
      <div class="au-chain">
        <div v-for="e in data?.audit.events ?? []" :key="e.seq" class="au-event">
          <div class="au-seq ch-num">{{ String(e.seq).padStart(2, '0') }}</div>
          <div class="au-body">
            <div class="au-line">
              <span class="au-action">{{ e.action }}</span>
              <span class="au-actor">{{ e.actor }}</span>
              <span class="au-time">{{ e.timestamp }}</span>
              <NTag v-if="e.field" size="small" type="warning" :bordered="false">敏感变更</NTag>
            </div>
            <div class="au-detail">{{ e.detail }}</div>
            <div v-if="e.field" class="au-diff">
              <span>{{ e.field }}</span>
              <span class="au-before">{{ e.before }}</span>
              <span class="au-arrow">→</span>
              <span class="au-after">{{ e.after }}</span>
            </div>
            <div class="au-hashes ch-num">
              <span>prev {{ shortHash(e.prevHash) }}</span>
              <span>hash {{ shortHash(e.hash) }}</span>
            </div>
          </div>
        </div>
        <div v-if="data && data.audit.events.length === 0" class="au-empty">当前无审计事件</div>
      </div>
    </div>
  </ContractPage>
</template>

<style scoped>
.au-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.au-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
}
.au-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.au-value {
  color: var(--ch-text);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
}
.au-ok {
  color: var(--ch-success);
}
.au-danger {
  color: var(--ch-error);
}
.au-sub {
  color: var(--ch-faint);
  font-size: 11px;
}
.au-chain {
  display: flex;
  flex-direction: column;
  padding: 4px 0;
}
.au-event {
  display: flex;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid var(--ch-border-soft);
}
.au-seq {
  flex: 0 0 28px;
  color: var(--ch-faint);
  font-size: 12px;
}
.au-body {
  flex: 1;
  min-width: 0;
}
.au-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.au-action {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
.au-actor {
  color: var(--ch-muted);
  font-size: 12px;
}
.au-time {
  color: var(--ch-faint);
  font-size: 11px;
}
.au-detail {
  margin-top: 4px;
  color: var(--ch-text-2);
  font-size: 12px;
}
.au-diff {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--ch-fill);
  font-size: 11px;
}
.au-before {
  color: var(--ch-muted);
  text-decoration: line-through;
}
.au-arrow {
  color: var(--ch-faint);
}
.au-after {
  color: var(--ch-primary);
  font-weight: 500;
}
.au-hashes {
  display: flex;
  gap: 16px;
  margin-top: 6px;
  color: var(--ch-faint);
  font-size: 10px;
}
.au-empty {
  padding: 12px;
  color: var(--ch-faint);
  font-size: 12px;
}
</style>
