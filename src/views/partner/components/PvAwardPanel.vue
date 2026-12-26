<script setup lang="ts">
// 20261114-chenweihua：定标决策面板（授标对象 + 多源份额分配 + 定标理由）。
// 依赖：naive-ui、demo/sourcing（口径函数）、demo/store（伙伴主档）。被依赖：寻源比价页。
// 约束：份额合计必须为 100%，校验在数据层 awardRfq 再做一次，这里只做即时提示；
//       金额随份额联动（报价总价 × 份额），避免手填金额与份额打架。
import { computed, h, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NInput, NInputNumber, NSelect } from 'naive-ui';
import type { Rfq, RfqQuote } from '../demo/sourcing';
import { quoteStatusLabel, quoteTotalAmount } from '../demo/sourcing';
import { db } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

interface AwardRow {
  quoteId: string;
  partnerId: string;
  partnerName: string;
  /** 份额（0-1），界面按百分比录入 */
  share: number;
  /** 定标理由 */
  reason: string;
  /** 该报价未税总价（万元），用于展示授标金额 */
  total: number;
}

const props = defineProps<{
  rfq: Rfq;
  quotes: RfqQuote[];
}>();

const emit = defineEmits<{
  (e: 'award', rows: { partnerId: string; share: number; reason: string }[]): void;
  (e: 'cancel'): void;
}>();

/** 目标价总额（万元）：与授标总额对比才能看出这次定标有没有省下钱 */
const targetTotal = computed(() => {
  const sum = props.rfq.items.reduce((s, item) => s + item.targetPrice * item.qty, 0);
  return Number((sum / 10000).toFixed(2));
});

/** 只允许已入围的报价参与定标；未入围要先在比价矩阵里入围 */
const candidates = computed(() =>
  props.quotes
    .filter(q => q.status === 'shortlisted' || q.status === 'awarded')
    .map(q => ({
      quoteId: q.id,
      partnerId: q.partnerId,
      partnerName: db.partners.find(p => p.id === q.partnerId)?.shortName ?? q.partnerId,
      total: quoteTotalAmount(q),
      quoteStatus: q.status
    }))
);

/** 录入中的份额行，默认空；用户勾选后逐行录入 */
const rows = ref<AwardRow[]>([]);

/** 已选授标对象 */
const selectedIds = ref<string[]>([]);

const partnerOptions = computed(() =>
  candidates.value.map(c => ({ label: `${c.partnerName}（${quoteStatusLabel[c.quoteStatus]}）`, value: c.quoteId }))
);

/** 同步选中项到录入行：新增补空行，取消选中清掉该行 */
watch(selectedIds, val => {
  rows.value = val.map(id => {
    const exist = rows.value.find(r => r.quoteId === id);
    if (exist) return exist;
    const c = candidates.value.find(x => x.quoteId === id);
    return {
      quoteId: id,
      partnerId: c?.partnerId ?? '',
      partnerName: c?.partnerName ?? '',
      share: 0,
      reason: '',
      total: c?.total ?? 0
    };
  });
});

const shareTotal = computed(() => Number(rows.value.reduce((s, r) => s + (r.share || 0), 0).toFixed(4)));

const amountTotal = computed(() => Number(rows.value.reduce((s, r) => s + r.total * (r.share || 0), 0).toFixed(2)));

const valid = computed(() => rows.value.length > 0 && Math.abs(shareTotal.value - 1) < 0.0001);

function setShare(row: AwardRow, value: number | null): void {
  row.share = (value ?? 0) / 100;
}

function setReason(row: AwardRow, value: string): void {
  row.reason = value;
}

/** 表格里的份额与理由要能就地编辑，列定义走 render 拿行引用 */
const awardColumns: DataTableColumns<AwardRow> = [
  { title: '供应商', key: 'partnerName', width: 130 },
  {
    title: '报价总价(万元)',
    key: 'total',
    width: 130,
    render: r => h('span', { class: 'ap-num-sm' }, r.total.toLocaleString())
  },
  {
    title: '授标份额(%)',
    key: 'share',
    width: 150,
    render: r =>
      h(NInputNumber, {
        size: 'tiny',
        value: Number((r.share * 100).toFixed(2)),
        min: 0,
        max: 100,
        step: 5,
        placeholder: '0',
        'onUpdate:value': (v: number | null) => setShare(r, v)
      })
  },
  {
    title: '授标金额(万元)',
    key: 'amount',
    width: 140,
    render: r => h('span', { class: 'ap-num-sm' }, (r.total * (r.share || 0)).toFixed(2))
  },
  {
    title: '定标理由',
    key: 'reason',
    width: 260,
    render: r =>
      h(NInput, {
        size: 'tiny',
        value: r.reason,
        placeholder: '必填：说明授标依据',
        'onUpdate:value': (v: string) => setReason(r, v)
      })
  }
];

function submit(): void {
  emit(
    'award',
    rows.value.map(r => ({ partnerId: r.partnerId, share: r.share, reason: r.reason.trim() }))
  );
}
</script>

<template>
  <div class="ap-wrap">
    <div class="ap-picker">
      <!-- 20261226-chenweihua：多源定标口径由整块 NAlert 收成首行标题旁的问号悬停提示，不再占版面 -->
      <div class="ap-picker-label">
        <span>授标对象（仅可选已入围报价）</span>
        <PvHelpTip>
          多源供应要一次定完，份额合计必须等于 100%：双源 /
          多源策略下，系统会在定标时一次性锁定各供应商份额；未入围的报价在定标后自动淘汰。
        </PvHelpTip>
      </div>
      <NSelect
        :value="selectedIds"
        multiple
        :options="partnerOptions"
        placeholder="选择要授标的供应商"
        :max-tag-count="4"
        :disabled="!partnerOptions.length"
        @update:value="(v: string[]) => (selectedIds = v)"
      />
      <div v-if="!partnerOptions.length" class="ap-empty">
        当前询价单还没有入围报价，请先在比价矩阵里把候选供应商置为「入围」。
      </div>
    </div>

    <NDataTable
      v-if="rows.length"
      :columns="awardColumns"
      :data="rows"
      :row-key="(r: AwardRow) => r.quoteId"
      size="small"
      :bordered="false"
      :pagination="false"
      :scroll-x="760"
    />

    <div class="ap-foot">
      <div class="ap-sum">
        <span>目标价总额</span>
        <strong class="ap-num">{{ targetTotal.toLocaleString() }} 万元</strong>
        <span class="ap-sep">·</span>
        <span>份额合计</span>
        <strong :class="Math.abs(shareTotal - 1) < 0.0001 ? 'ap-ok' : 'ap-bad'">
          {{ (shareTotal * 100).toFixed(1) }}%
        </strong>
        <span class="ap-sep">·</span>
        <span>授标总额</span>
        <strong class="ap-num">{{ amountTotal.toLocaleString() }} 万元</strong>
      </div>
      <div class="ap-btns">
        <NButton @click="emit('cancel')">取消</NButton>
        <NButton type="primary" :disabled="!valid" @click="submit">确认定标</NButton>
      </div>
    </div>
    <p v-if="rows.length && !valid" class="ap-warn">
      份额合计不等于 100%，无法定标；差额 {{ ((1 - shareTotal) * 100).toFixed(1) }}%。
    </p>
  </div>
</template>

<style scoped>
.ap-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ap-picker {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* 20261226-chenweihua：首行标题 + 问号悬停说明同行对齐 */
.ap-picker-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.ap-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.ap-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}
.ap-sum {
  display: flex;
  gap: 6px;
  align-items: baseline;
  font-size: 13px;
  color: var(--pv-muted);
}
.ap-ok {
  font-size: 16px;
  color: var(--pv-success);
}
.ap-bad {
  font-size: 16px;
  color: var(--pv-error);
}
.ap-num {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.ap-sep {
  color: var(--pv-faint);
}
.ap-btns {
  display: flex;
  gap: 8px;
}
.ap-warn {
  margin: 0;
  font-size: 12px;
  color: var(--pv-error);
}
</style>
