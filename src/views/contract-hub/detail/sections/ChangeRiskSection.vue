<script setup lang="ts">
/**
 * 详情分区：变更、风险与纠纷
 *
 * 依赖：ContractDetail（changes/risks/disputes）
 * 被依赖：详情编排页
 * 约束：变更单展示字段级 diff；风险值 = 概率 × 影响，阈值定级；纠纷展示案件阶段。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { formatAmount } from '../../model/metrics';
import type { ContractDetail } from '../../model/types';

const props = defineProps<{ detail: ContractDetail }>();

const changeTypeLabel: Record<string, string> = {
  amount: '金额',
  term: '期限',
  party: '相对方',
  clause: '条款',
  subject: '主体'
};
const changeStatusMeta = {
  draft: { label: '草稿', type: 'default' as const },
  approved: { label: '已生效', type: 'success' as const },
  rejected: { label: '已驳回', type: 'error' as const }
};
const riskLevelMeta = {
  high: { label: '高风险', type: 'error' as const },
  medium: { label: '中风险', type: 'warning' as const },
  low: { label: '低风险', type: 'info' as const }
};
const riskStatusLabel: Record<string, string> = { open: '待处理', tracking: '跟踪中', closed: '已关闭' };
const stageLabel: Record<string, string> = {
  notice: '已发函',
  negotiation: '协商中',
  arbitration: '仲裁中',
  litigation: '诉讼中'
};

function fmt(amount: number): string {
  const a = formatAmount(amount);
  return `${a.value}${a.unit}`;
}

const openRisks = computed(() => props.detail.risks.filter(r => r.status !== 'closed').length);
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">变更单</h3>
        <span class="ch-panel-extra">{{ detail.changes.length }} 份 · 字段级 diff</span>
      </div>
      <div v-if="!detail.changes.length" class="ch-empty">该合同尚无变更记录</div>
      <div v-else class="change-list">
        <div v-for="ch in detail.changes" :key="ch.id" class="change-card">
          <div class="change-head">
            <span class="ch-num">{{ ch.no }}</span>
            <NTag size="small" :bordered="false">{{ changeTypeLabel[ch.changeType] }}</NTag>
            <NTag :type="changeStatusMeta[ch.status].type" size="small" :bordered="false">
              {{ changeStatusMeta[ch.status].label }}
            </NTag>
            <span class="ch-muted change-date">{{ ch.date }}</span>
          </div>
          <div class="diff-row">
            <span class="diff-field">{{ ch.field }}</span>
            <span class="diff-before">{{ ch.before }}</span>
            <span class="diff-arrow">→</span>
            <span class="diff-after">{{ ch.after }}</span>
            <span v-if="ch.amountDelta" class="diff-delta ch-num">{{ fmt(ch.amountDelta) }}</span>
          </div>
          <p class="change-reason">变更原因：{{ ch.reason }}</p>
        </div>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">风险登记</h3>
        <span class="ch-panel-extra">未关闭 {{ openRisks }} 项 · 风险值 = 概率 × 影响</span>
      </div>
      <div v-if="!detail.risks.length" class="ch-empty">暂无风险登记</div>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>风险事项</th>
            <th>类别</th>
            <th>概率</th>
            <th>影响</th>
            <th>风险值</th>
            <th>等级</th>
            <th>责任人</th>
            <th>应对措施</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in detail.risks" :key="r.id">
            <td>{{ r.title }}</td>
            <td>{{ r.category }}</td>
            <td class="ch-num">{{ r.probability }}</td>
            <td class="ch-num">{{ r.impact }}</td>
            <td class="ch-num">{{ r.riskValue }}</td>
            <td>
              <NTag :type="riskLevelMeta[r.level].type" size="small" :bordered="false">
                {{ riskLevelMeta[r.level].label }}
              </NTag>
            </td>
            <td>{{ r.owner }}</td>
            <td class="muted">{{ r.response }}</td>
            <td>{{ riskStatusLabel[r.status] }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">纠纷案件</h3>
        <span class="ch-panel-extra">{{ detail.disputes.length }} 起</span>
      </div>
      <div v-if="!detail.disputes.length" class="ch-empty">该合同无纠纷案件</div>
      <div v-else class="ch-list">
        <div v-for="d in detail.disputes" :key="d.id" class="ch-list-item static">
          <span class="ch-list-main">
            <span class="ch-list-title">{{ d.disputeType }} · {{ fmt(d.amount) }}</span>
            <span class="ch-list-sub">{{ d.caseNo }} · {{ d.opponent }} · {{ d.lawyer }} · 立案 {{ d.openDate }}</span>
          </span>
          <NTag type="warning" size="small" :bordered="false">{{ stageLabel[d.stage] }}</NTag>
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
.change-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.change-card {
  padding: 12px 14px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.change-head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ch-text-2);
  font-size: 12px;
}
.change-date {
  margin-left: auto;
}
.diff-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  font-size: 13px;
}
.diff-field {
  color: var(--ch-muted);
}
.diff-before {
  color: var(--ch-text-2);
  text-decoration: line-through;
}
.diff-arrow {
  color: var(--ch-faint);
}
.diff-after {
  color: var(--ch-text);
  font-weight: 600;
}
.diff-delta {
  color: var(--ch-warning);
  font-weight: 600;
}
.change-reason {
  margin: 8px 0 0;
  color: var(--ch-muted);
  font-size: 12px;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.muted {
  color: var(--ch-muted);
}
</style>
