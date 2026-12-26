<script setup lang="ts">
/**
 * 详情分区：相对方
 *
 * 依赖：ContractDetail.partyRels、外部传入的相对方主数据/资质/信用记录
 * 被依赖：详情编排页
 * 约束：只展示本合同关联的相对方；资质到期与信用降级明确提示；历史合作从合同主表聚合。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { formatAmount } from '../../model/metrics';
import type { ContractDetail, CreditRecord, PartyVM, Qualification } from '../../model/types';

const props = defineProps<{
  detail: ContractDetail;
  parties: PartyVM[];
  qualifications: Qualification[];
  credits: CreditRecord[];
  history: { contractNo: string; name: string; amount: number; status: string }[];
}>();

const levelLabel: Record<string, string> = { strategic: '战略', important: '重要', normal: '普通', watch: '关注' };
const qualMeta = {
  valid: { label: '有效', type: 'success' as const },
  expiring: { label: '即将到期', type: 'warning' as const },
  expired: { label: '已过期', type: 'error' as const }
};

const relatedParties = computed(() => {
  const ids = new Set(props.detail.partyRels.map(r => r.partyId).filter(id => id && id !== 'SELF'));
  return props.parties.filter(p => ids.has(p.id));
});

function fmt(amount: number): string {
  const a = formatAmount(amount);
  return `${a.value}${a.unit}`;
}
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">关联相对方</h3>
        <span class="ch-panel-extra">通过 ID 引用集团主数据，非自由文本</span>
      </div>
      <div v-for="p in relatedParties" :key="p.id" class="party-card">
        <div class="party-head">
          <strong>{{ p.name }}</strong>
          <NTag size="small" :bordered="false">{{ levelLabel[p.level] }}</NTag>
          <NTag size="small" :type="p.blacklisted ? 'error' : 'default'" :bordered="false">
            {{ p.blacklisted ? '黑名单' : '正常准入' }}
          </NTag>
        </div>
        <div class="party-meta">
          <span>类型：{{ p.type === 'supplier' ? '供应商' : p.type === 'customer' ? '客户' : '双向' }}</span>
          <span>信用等级：{{ p.creditLevel }}</span>
          <span>联系人：{{ p.contact || '—' }}</span>
        </div>

        <div class="sub-head">资质证照</div>
        <div v-if="!qualifications.filter(q => q.partyId === p.id).length" class="sub-empty">暂无登记资质</div>
        <div v-else class="sub-list">
          <div v-for="q in qualifications.filter(x => x.partyId === p.id)" :key="q.id" class="sub-item">
            <span>{{ q.name }}</span>
            <span class="ch-num muted">{{ q.no }} · 到期 {{ q.expireDate }}</span>
            <NTag :type="qualMeta[q.status].type" size="small" :bordered="false">{{ qualMeta[q.status].label }}</NTag>
          </div>
        </div>

        <div class="sub-head">信用变动</div>
        <div v-if="!credits.filter(c => c.partyId === p.id).length" class="sub-empty">暂无信用变动记录</div>
        <div v-else class="sub-list">
          <div v-for="c in credits.filter(x => x.partyId === p.id)" :key="c.id" class="sub-item">
            <span class="ch-num">{{ c.from }} → {{ c.to }}</span>
            <span class="muted">{{ c.date }} · {{ c.reason }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">历史合作</h3>
        <span class="ch-panel-extra">从合同主表聚合，不建冗余表</span>
      </div>
      <div v-if="!history.length" class="ch-empty">暂无历史合作合同</div>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>合同编号</th>
            <th>合同名称</th>
            <th>金额</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="h in history" :key="h.contractNo">
            <td class="ch-num">{{ h.contractNo }}</td>
            <td>{{ h.name }}</td>
            <td class="ch-num">{{ fmt(h.amount) }}</td>
            <td>{{ h.status }}</td>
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
.party-card {
  padding: 14px 16px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.party-card + .party-card {
  margin-top: 12px;
}
.party-head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ch-text);
}
.party-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 10px;
  color: var(--ch-muted);
  font-size: 12px;
}
.sub-head {
  margin: 16px 0 8px;
  color: var(--ch-text);
  font-size: 12px;
  font-weight: 600;
}
.sub-empty {
  color: var(--ch-faint);
  font-size: 12px;
}
.sub-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sub-item {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--ch-text-2);
}
.muted {
  color: var(--ch-muted);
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
</style>
