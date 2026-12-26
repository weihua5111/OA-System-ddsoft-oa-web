<script setup lang="ts">
/**
 * 详情分区：概览
 *
 * 依赖：ContractDetail、状态机元数据、统一口径
 * 被依赖：详情编排页
 * 约束：状态主线按当前状态高亮阶段；关键字段用描述列表而非大 KPI 卡；
 *       相对方名称由 partyRels + 主数据解析，不展示自由文本甲乙方。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { STATUS_META, STATUS_STAGES } from '../../model/status-machine';
import { formatAmount } from '../../model/metrics';
import type { ContractDetail } from '../../model/types';

const props = defineProps<{ detail: ContractDetail; partyNames: Record<string, string> }>();

const currentStage = computed(() => STATUS_STAGES.find(s => s.statuses.includes(props.detail.status))?.label ?? '');
const amount = computed(() => formatAmount(props.detail.amount));
const received = computed(() => formatAmount(props.detail.receivedAmount));
const paid = computed(() => formatAmount(props.detail.paidAmount));

const facts = computed(() => [
  { label: '合同编号', value: props.detail.contractNo },
  { label: '合同类型', value: props.detail.type },
  { label: '签约主体', value: props.detail.signEntity },
  { label: '负责人', value: props.detail.principalName },
  { label: '归属组织', value: props.detail.orgId },
  { label: '签订日期', value: props.detail.signDate },
  { label: '生效日期', value: props.detail.startDate },
  { label: '到期日期', value: props.detail.endDate },
  { label: '质保期', value: `${props.detail.warrantyMonths} 个月` },
  { label: '数据版本', value: `v${props.detail.version}` }
]);

function partyRole(role: string): string {
  return role;
}
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">状态主线</h3>
        <span class="ch-panel-extra">当前阶段：{{ currentStage }}</span>
      </div>
      <div class="stage-track">
        <div
          v-for="stage in STATUS_STAGES"
          :key="stage.key"
          class="stage-node"
          :class="{
            current: stage.label === currentStage,
            done: stage.statuses.some(s => STATUS_META[s].counted) && stage.label !== currentStage
          }"
        >
          <span class="stage-label">{{ stage.label }}</span>
          <span class="stage-statuses">{{ stage.statuses.map(s => STATUS_META[s].label).join(' · ') }}</span>
          <NTag
            v-if="stage.label === currentStage"
            :type="STATUS_META[detail.status].type"
            size="small"
            :bordered="false"
          >
            {{ STATUS_META[detail.status].label }}
          </NTag>
        </div>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">关键指标</h3>
        <span class="ch-panel-extra">金额与进度来自同一份档案</span>
      </div>
      <div class="metric-row">
        <div>
          <span>合同金额</span>
          <strong class="ch-num">{{ amount.value }}{{ amount.unit }}</strong>
        </div>
        <div>
          <span>已收</span>
          <strong class="ch-num">{{ received.value }}{{ received.unit }}</strong>
        </div>
        <div>
          <span>已付</span>
          <strong class="ch-num">{{ paid.value }}{{ paid.unit }}</strong>
        </div>
        <div>
          <span>履约进度</span>
          <strong class="ch-num">{{ detail.progress }}%</strong>
        </div>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">基本信息</h3>
        <span class="ch-panel-extra">相对方通过 ID 引用集团主数据</span>
      </div>
      <dl class="fact-grid">
        <template v-for="item in facts" :key="item.label">
          <dt>{{ item.label }}</dt>
          <dd>{{ item.value }}</dd>
        </template>
      </dl>
      <div class="party-rels">
        <div v-for="rel in detail.partyRels" :key="rel.partyId + rel.role" class="rel-item">
          <span class="rel-role">{{ partyRole(rel.role) }}</span>
          <span class="rel-name">{{ partyNames[rel.partyId] ?? '本集团' }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.stage-track {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.stage-node {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.stage-node.current {
  border-color: var(--ch-primary);
  background: var(--ch-primary-softer);
}
.stage-label {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 600;
}
.stage-statuses {
  color: var(--ch-muted);
  font-size: 11px;
}
.metric-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.metric-row > div {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.metric-row span {
  color: var(--ch-muted);
  font-size: 12px;
}
.metric-row strong {
  color: var(--ch-text);
  font-size: 20px;
  font-weight: 600;
}
.fact-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 24px;
  margin: 0;
}
.fact-grid dt {
  color: var(--ch-muted);
  font-size: 12px;
}
.fact-grid dd {
  margin: 6px 0 0;
  color: var(--ch-text);
  font-size: 13px;
}
.party-rels {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--ch-border-soft);
}
.rel-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.rel-role {
  color: var(--ch-muted);
  font-size: 11px;
}
.rel-name {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
@media (max-width: 1100px) {
  .stage-track,
  .metric-row,
  .fact-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
