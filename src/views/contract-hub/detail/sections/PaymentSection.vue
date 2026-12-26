<script setup lang="ts">
/**
 * 详情分区：收付款、发票与结算
 *
 * 依赖：ContractDetail（paymentPlans/payments/invoices/settlements）
 * 被依赖：详情编排页
 * 约束：计划 vs 实际逐期对照；发票核销状态明确；金额统一 tabular-nums；不写假环比。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { formatAmount } from '../../model/metrics';
import type { ContractDetail, PaymentPlan } from '../../model/types';

const props = defineProps<{ detail: ContractDetail }>();

const planStatusMeta = {
  pending: { label: '待收付', type: 'default' as const },
  partial: { label: '部分完成', type: 'warning' as const },
  done: { label: '已完成', type: 'success' as const },
  overdue: { label: '已逾期', type: 'error' as const }
};
const verifyMeta = {
  verified: { label: '已认证', type: 'success' as const },
  pending: { label: '待认证', type: 'warning' as const },
  invalid: { label: '已作废', type: 'error' as const }
};
const settleMeta = {
  draft: { label: '草稿', type: 'default' as const },
  confirming: { label: '确认中', type: 'warning' as const },
  done: { label: '已结算', type: 'success' as const }
};

function fmt(amount: number): string {
  const a = formatAmount(amount);
  return `${a.value}${a.unit}`;
}

function settled(plan: PaymentPlan): number {
  return plan.direction === 'receive' ? plan.receivedAmount : plan.paidAmount;
}

const planTotal = computed(() => props.detail.paymentPlans.reduce((s, p) => s + p.amount, 0));
const doneTotal = computed(() => props.detail.paymentPlans.reduce((s, p) => s + settled(p), 0));
const rate = computed(() => (planTotal.value ? Math.round((doneTotal.value / planTotal.value) * 100) : 0));
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">收付款计划</h3>
        <span class="ch-panel-extra">计划 {{ fmt(planTotal) }} · 已完成 {{ fmt(doneTotal) }} · 完成率 {{ rate }}%</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" :style="{ width: `${rate}%` }" />
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>期次</th>
            <th>款项</th>
            <th>方向</th>
            <th>比例</th>
            <th>计划金额</th>
            <th>已完成</th>
            <th>到期日</th>
            <th>触发条件</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="plan in detail.paymentPlans" :key="plan.id">
            <td class="ch-num">{{ plan.seq }}</td>
            <td>{{ plan.name }}</td>
            <td>{{ plan.direction === 'receive' ? '收款' : '付款' }}</td>
            <td class="ch-num">{{ Math.round(plan.ratio * 100) }}%</td>
            <td class="ch-num">{{ fmt(plan.amount) }}</td>
            <td class="ch-num">{{ fmt(settled(plan)) }}</td>
            <td class="ch-num">{{ plan.dueDate }}</td>
            <td class="muted">{{ plan.condition }}</td>
            <td>
              <NTag :type="planStatusMeta[plan.status].type" size="small" :bordered="false">
                {{ planStatusMeta[plan.status].label }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="panel-pair">
      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">收付款流水</h3>
          <span class="ch-panel-extra">{{ detail.payments.length }} 笔</span>
        </div>
        <div v-if="!detail.payments.length" class="ch-empty">尚未发生收付款</div>
        <div v-else class="ch-list">
          <div v-for="rec in detail.payments" :key="rec.id" class="ch-list-item static">
            <span class="ch-list-main">
              <span class="ch-list-title">
                {{ rec.direction === 'receive' ? '收款' : '付款' }} {{ fmt(rec.amount) }}
              </span>
              <span class="ch-list-sub">{{ rec.date }} · {{ rec.method }} · {{ rec.reference }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">发票登记</h3>
          <span class="ch-panel-extra">{{ detail.invoices.length }} 张</span>
        </div>
        <div v-if="!detail.invoices.length" class="ch-empty">尚未登记发票</div>
        <div v-else class="ch-list">
          <div v-for="inv in detail.invoices" :key="inv.id" class="ch-list-item static">
            <span class="ch-list-main">
              <span class="ch-list-title ch-num">{{ inv.code }} / {{ inv.no }}</span>
              <span class="ch-list-sub">
                {{ inv.type }} · {{ fmt(inv.amount) }} · 税率 {{ inv.taxRate }}% · {{ inv.date }}
              </span>
            </span>
            <NTag :type="verifyMeta[inv.verifyStatus].type" size="small" :bordered="false">
              {{ verifyMeta[inv.verifyStatus].label }}
            </NTag>
          </div>
        </div>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">结算单</h3>
        <span class="ch-panel-extra">与主合同金额联动</span>
      </div>
      <div v-if="!detail.settlements.length" class="ch-empty">未达到结算条件，暂无结算单</div>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>结算单号</th>
            <th>结算金额</th>
            <th>结算日期</th>
            <th>说明</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in detail.settlements" :key="s.id">
            <td class="ch-num">{{ s.no }}</td>
            <td class="ch-num">{{ fmt(s.amount) }}</td>
            <td class="ch-num">{{ s.date }}</td>
            <td class="muted">{{ s.note }}</td>
            <td>
              <NTag :type="settleMeta[s.status].type" size="small" :bordered="false">
                {{ settleMeta[s.status].label }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.panel-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.progress-track {
  height: 6px;
  margin-bottom: 14px;
  border-radius: 3px;
  background: var(--ch-fill);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 3px;
  background: var(--ch-primary);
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
.ch-list-item.static {
  cursor: default;
}
@media (max-width: 1100px) {
  .panel-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
