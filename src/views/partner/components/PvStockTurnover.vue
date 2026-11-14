<script setup lang="ts">
// 20261114-chenweihua：渠道压货与周转分析（进货额 / 动销额 / 动销率 / 库存金额 / 周转月数）。
// 依赖：demo/incentive(idb.txns、idb.stocks)、demo/store(db.partners)。被依赖：channel-stock.vue。
// 约束：周转月数 = 库存金额 ÷ 动销额 × 3；伙伴无动销数据时一律显示「无动销数据」，
//       禁止用进货额兜底算动销率 —— 兜底会把压货伪装成正常周转。
import { computed, h } from 'vue';
import { type DataTableColumns, NTag, NTooltip } from 'naive-ui';
import { idb } from '../demo/incentive';
import { db } from '../demo/store';

/** 库存金额达到该量级（万元）且动销率偏低才提示压货，避免小额伙伴误报 */
const STOCK_WARN_AMOUNT = 30;
/** 动销率低于该值视为动销偏低 */
const SELL_RATE_WARN = 0.6;

interface TurnoverRow {
  partnerId: string;
  partnerName: string;
  sellIn: number;
  sellOut: number;
  /** 动销率；无进货额时为 null（分母为 0，不可算） */
  sellRate: number | null;
  stockValue: number;
  /** 周转月数；无动销额时为 null */
  turnoverMonths: number | null;
  warning: string;
}

const rows = computed<TurnoverRow[]>(() => {
  const map = new Map<string, TurnoverRow>();
  const ensure = (pid: string): TurnoverRow => {
    const cur = map.get(pid);
    if (cur) return cur;
    const created: TurnoverRow = {
      partnerId: pid,
      partnerName: db.partners.find(p => p.id === pid)?.name ?? pid,
      sellIn: 0,
      sellOut: 0,
      sellRate: null,
      stockValue: 0,
      turnoverMonths: null,
      warning: ''
    };
    map.set(pid, created);
    return created;
  };
  idb.txns.forEach(t => {
    const row = ensure(t.partnerId);
    if (t.txnType === 'sell_in') row.sellIn += t.amount;
    if (t.txnType === 'sell_out') row.sellOut += t.amount;
  });
  idb.stocks.forEach(s => {
    ensure(s.partnerId).stockValue += s.value;
  });
  const list = Array.from(map.values());
  list.forEach(r => {
    r.sellRate = r.sellIn > 0 ? r.sellOut / r.sellIn : null;
    r.turnoverMonths = r.sellOut > 0 ? (r.stockValue / r.sellOut) * 3 : null;
    if (r.stockValue <= 0) r.warning = '';
    else if (r.sellOut <= 0) r.warning = '未导入动销数据，库存无法周转';
    else if (r.sellRate !== null && r.sellRate < SELL_RATE_WARN && r.stockValue >= STOCK_WARN_AMOUNT)
      r.warning = '动销率偏低且库存高，存在渠道压货风险';
  });
  return list.sort((a, b) => b.stockValue - a.stockValue);
});

function pct(v: number | null): string {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`;
}

/** 动销率缺数据与偏低要分开看：缺数据是「没导入」，偏低才是「压货」 */
function rateClass(r: TurnoverRow): string {
  if (r.sellRate === null) return 'num is-missing';
  return r.sellRate < SELL_RATE_WARN ? 'num is-danger' : 'num';
}

function turnoverClass(r: TurnoverRow): string {
  if (r.turnoverMonths === null) return 'num is-missing';
  return r.turnoverMonths > 6 ? 'num is-danger' : 'num';
}

const columns: DataTableColumns<TurnoverRow> = [
  { title: '伙伴', key: 'partnerName', minWidth: 190 },
  {
    title: '进货额(万)',
    key: 'sellIn',
    width: 110,
    sorter: (a, b) => a.sellIn - b.sellIn,
    render: r => h('span', { class: 'num' }, r.sellIn.toFixed(1))
  },
  {
    title: '动销额(万)',
    key: 'sellOut',
    width: 110,
    sorter: (a, b) => a.sellOut - b.sellOut,
    render: r => h('span', { class: r.sellOut > 0 ? 'num' : 'num is-missing' }, r.sellOut.toFixed(1))
  },
  {
    title: '动销率',
    key: 'sellRate',
    width: 100,
    sorter: (a, b) => (a.sellRate ?? -1) - (b.sellRate ?? -1),
    render: r => h('span', { class: rateClass(r) }, pct(r.sellRate))
  },
  {
    title: '库存金额(万)',
    key: 'stockValue',
    width: 120,
    sorter: (a, b) => a.stockValue - b.stockValue,
    render: r => h('span', { class: 'num' }, r.stockValue.toFixed(1))
  },
  {
    title: '周转月数',
    key: 'turnoverMonths',
    width: 110,
    sorter: (a, b) => (a.turnoverMonths ?? -1) - (b.turnoverMonths ?? -1),
    render: r => h('span', { class: turnoverClass(r) }, r.turnoverMonths === null ? '—' : r.turnoverMonths.toFixed(1))
  },
  {
    title: '预警',
    key: 'warning',
    minWidth: 200,
    render: r => {
      if (!r.warning) return h('span', { class: 'num is-muted' }, '正常');
      return h(
        NTooltip,
        { placement: 'top' },
        {
          trigger: () => h(NTag, { size: 'small', type: 'error', bordered: false }, () => '压货预警'),
          default: () => r.warning
        }
      );
    }
  }
];
</script>

<template>
  <div class="turnover">
    <div class="p-head">压货与周转分析（按合作伙伴）</div>
    <p class="rule-note">
      返利按 sell-through 计提可防压货；
      <strong>未导入动销数据不计提，不得回退 sell-in</strong>
      。周转月数 = 库存金额 ÷ 动销额 × 3，库存高且动销率低即视为压货嫌疑。
    </p>
    <NDataTable
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="rows"
      :row-key="(r: TurnoverRow) => r.partnerId"
      :pagination="false"
      :max-height="420"
    />
  </div>
</template>

<style scoped>
.turnover {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.rule-note {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
  background: var(--pv-primary-softer);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.rule-note strong {
  color: var(--pv-warning);
}
:deep(.num) {
  font-size: 13px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.num.is-danger) {
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.num.is-missing) {
  color: var(--pv-faint);
}
:deep(.num.is-muted) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
