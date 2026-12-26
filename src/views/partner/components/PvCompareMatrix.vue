<script setup lang="ts">
// 20261114-chenweihua：比价矩阵（同一条询价单内所有有效报价的横向对比）。
// 依赖：naive-ui、demo/sourcing（口径函数）、demo/store（伙伴主档）。被依赖：寻源比价页。
// 约束：得分、金额、节约额一律取数据层的派生函数，页面不重算，避免同一口径出现两个版本；
//       含税单价由未税单价与税率推出，同一报价只能有一条有效记录（去重由数据层保证）。
import { computed, h } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NTag } from 'naive-ui';
import type { QuoteStatus, Rfq, RfqQuote } from '../demo/sourcing';
import { SCORE_WEIGHT, quoteSavingAmount, quoteStatusLabel, quoteTotalAmount, termDays } from '../demo/sourcing';
import { db } from '../demo/store';
// 20261226-chenweihua：评分口径说明收进问号，不再整段占弹窗高度
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{
  rfq: Rfq;
  quotes: RfqQuote[];
}>();

const emit = defineEmits<{
  (e: 'shortlist', payload: { quoteId: string; shortlisted: boolean }): void;
}>();

/** 有效报价参与比价；已淘汰与已过期的保留在列表里但灰显，避免误以为漏了供应商 */
const rows = computed(() =>
  props.quotes.map(q => {
    const item = props.rfq.items.find(i => q.lines.some(l => l.itemId === i.id));
    const unitPrice = item ? (q.lines.find(l => l.itemId === item.id)?.price ?? 0) : 0;
    return {
      quote: q,
      partnerName: db.partners.find(p => p.id === q.partnerId)?.shortName ?? q.partnerId,
      unitPrice,
      taxUnitPrice: Number((unitPrice * (1 + q.taxRate)).toFixed(4)),
      total: quoteTotalAmount(q),
      saving: quoteSavingAmount(q),
      term: termDays(q.paymentTerm),
      expired: q.status === 'expired'
    };
  })
);

/** 最低未税总价作为「价格最优」基准，页面只做高亮不改分 */
const bestTotal = computed(() => {
  const valid = rows.value.filter(r => r.quote.status !== 'rejected' && r.quote.status !== 'expired');
  return valid.length ? Math.min(...valid.map(r => r.total)) : 0;
});

/** 行键用报价 id，同一供应商在同单内的多条记录也要各自成行 */
function rowKey(r: { quote: RfqQuote }): string {
  return r.quote.id;
}

/** 报价状态的标签色调拆成函数，避免列定义里出现嵌套三元 */
function quoteTagType(status: QuoteStatus): 'success' | 'default' | 'info' {
  if (status === 'awarded') return 'success';
  if (status === 'expired') return 'default';
  return 'info';
}

const columns = computed<DataTableColumns<(typeof rows.value)[number]>>(() => [
  {
    title: '供应商',
    key: 'partnerName',
    width: 120,
    fixed: 'left',
    render: r => h('span', { class: 'cm-partner' }, r.partnerName)
  },
  {
    title: '未税单价(元)',
    key: 'unitPrice',
    width: 120,
    sorter: (a, b) => a.unitPrice - b.unitPrice,
    render: r => h('span', { class: 'cm-num' }, r.unitPrice.toFixed(4))
  },
  {
    title: '含税单价(元)',
    key: 'taxUnitPrice',
    width: 120,
    sorter: (a, b) => a.taxUnitPrice - b.taxUnitPrice,
    render: r => h('span', { class: 'cm-num' }, r.taxUnitPrice.toFixed(4))
  },
  {
    title: '未税总价(万元)',
    key: 'total',
    width: 130,
    sorter: (a, b) => a.total - b.total,
    render: r =>
      h(
        'span',
        { class: bestTotal.value > 0 && r.total === bestTotal.value ? 'cm-best' : 'cm-num' },
        r.total.toLocaleString()
      )
  },
  {
    title: '较目标价节约(万元)',
    key: 'saving',
    width: 150,
    sorter: (a, b) => a.saving - b.saving,
    render: r => h('span', { class: r.saving >= 0 ? 'cm-save' : 'cm-over' }, r.saving.toLocaleString())
  },
  { title: '交期(天)', key: 'leadDays', width: 90, sorter: (a, b) => a.quote.leadDays - b.quote.leadDays },
  {
    title: '付款条件',
    key: 'paymentTerm',
    width: 100,
    render: r => h('span', { class: 'cm-term' }, `${r.quote.paymentTerm} / ${r.term}天`)
  },
  {
    title: '综合得分',
    key: 'score',
    width: 100,
    sorter: (a, b) => a.quote.score - b.quote.score,
    render: r => h('span', { class: 'cm-score' }, r.quote.score.toFixed(1))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r =>
      h(
        NTag,
        {
          size: 'small',
          type: quoteTagType(r.quote.status),
          bordered: false
        },
        () => quoteStatusLabel[r.quote.status]
      )
  },
  {
    title: '比价操作',
    key: 'ops',
    width: 140,
    fixed: 'right',
    render: r => {
      if (r.quote.status === 'awarded') return h('span', { class: 'cm-tip' }, '已授标');
      return h(
        NButton,
        {
          size: 'tiny',
          tertiary: r.quote.status !== 'shortlisted',
          type: r.quote.status === 'shortlisted' ? 'warning' : 'primary',
          onClick: () => emit('shortlist', { quoteId: r.quote.id, shortlisted: r.quote.status !== 'shortlisted' })
        },
        () => (r.quote.status === 'shortlisted' ? '淘汰' : '入围')
      );
    }
  }
]);
</script>

<template>
  <div class="cm-wrap">
    <div class="cm-head">
      <PvHelpTip>
        综合得分 = 价格 {{ SCORE_WEIGHT.price * 100 }}% + 交期 {{ SCORE_WEIGHT.lead * 100 }}% + 商务条款
        {{ SCORE_WEIGHT.term * 100 }}%（同单内相对最优者为 100 分）；绿色为最低未税总价，红色为高于目标价。
      </PvHelpTip>
    </div>
    <NDataTable
      :columns="columns"
      :data="rows"
      :row-key="rowKey"
      size="small"
      :bordered="false"
      :scroll-x="1300"
      :pagination="false"
    />
  </div>
</template>

<style scoped>
.cm-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 20261226-chenweihua：评分口径问号靠右，单行占位 */
.cm-head {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}
:deep(.cm-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.cm-num) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.cm-best) {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-success);
}
:deep(.cm-save) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-success);
}
:deep(.cm-over) {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-error);
}
:deep(.cm-term) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.cm-score) {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-primary);
}
:deep(.cm-tip) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
